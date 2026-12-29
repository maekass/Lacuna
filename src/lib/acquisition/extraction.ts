/**
 * Deterministic extraction of clinical and investment assertions. Extractors
 * copy values present in the source and leave missing values absent.
 */

import { z } from "zod";
import { normalizeClinicalTrialsGovStudy } from "@/lib/therapeutics/adapters/clinicalTrialsGov";
import type { Assertion, EvidenceClassification } from "./contracts";
import { parseJsonSafely, sha256 } from "./security";
import type { SourcePolicy } from "./sources";

export const EXTRACTION_VERSION = "1.0.0";

export interface Extraction {
  method: string;
  assertions: Assertion[];
  publicationDate: string | null;
  classification: EvidenceClassification;
}

export type AssertionInput =
  & Pick<Assertion, "domain" | "subject" | "field" | "value" | "quote">
  & Partial<Pick<Assertion, "unit" | "kind" | "material">>;

/** Build an unverified assertion with a stable id. */
export function makeAssertion(input: AssertionInput): Assertion {
  const value = input.value.trim().slice(0, 500);
  const id = `as_${
    sha256(`${input.subject}|${input.field}|${value}`).slice(0, 16)
  }`;
  return {
    id,
    domain: input.domain,
    subject: input.subject.trim().slice(0, 120),
    field: input.field,
    value,
    unit: input.unit ?? null,
    kind: input.kind ?? "observed_fact",
    quote: input.quote.trim().slice(0, 1000),
    material: input.material ?? true,
    status: "unverified",
    conflictsWith: [],
    quarantineReason: null,
  };
}

/** Evidence classification implied by the source's authority. */
export function classifySource(policy: SourcePolicy): EvidenceClassification {
  switch (policy.authority) {
    case "regulator":
      return "regulator_confirmed";
    case "registry":
      return "registry_entry";
    case "government":
      return "government_publication";
    case "filing":
    case "company":
      return "company_reported";
    case "literature":
      return "literature_unclassified";
  }
}

function clinical(
  subject: string,
  field: Assertion["field"],
  value: string,
  unit?: string,
): Assertion {
  return makeAssertion({
    domain: "clinical",
    subject,
    field,
    value,
    unit: unit ?? null,
    quote: value,
  });
}

function investment(
  subject: string,
  field: Assertion["field"],
  value: string,
  quote = value,
  unit?: string,
): Assertion {
  return makeAssertion({
    domain: "investment",
    subject,
    field,
    value,
    unit: unit ?? null,
    quote,
  });
}

const resultsSchema = z.object({
  resultsSection: z.object({
    adverseEventsModule: z.object({
      eventGroups: z.array(z.object({
        title: z.string().optional(),
        seriousNumAffected: z.number().optional(),
        seriousNumAtRisk: z.number().optional(),
      })).optional(),
    }).optional(),
  }).optional(),
});

function extractTrials(data: unknown): Extraction | null {
  const studies = Array.isArray((data as { studies?: unknown })?.studies)
    ? ((data as { studies: unknown[] }).studies)
    : [data];
  const assertions: Assertion[] = [];
  let publicationDate: string | null = null;
  for (const study of studies.slice(0, 10)) {
    const normalized = normalizeClinicalTrialsGovStudy(
      study,
      "clinicaltrials-api",
    );
    if (!normalized.ok) continue;
    const t = normalized.trial;
    const id = t.nctId;
    assertions.push(clinical(id, "trial_id", id));
    if (t.phase) {
      for (const phase of t.phase.split("|")) {
        assertions.push(clinical(id, "trial_phase", phase));
      }
    }
    if (t.enrollment) {
      assertions.push(
        clinical(id, "enrollment", String(t.enrollment.count), "participants"),
      );
    }
    if (t.rawStatus) assertions.push(clinical(id, "trial_status", t.rawStatus));
    for (const e of (t.primaryEndpoints ?? []).slice(0, 5)) {
      assertions.push(clinical(id, "primary_endpoint", e.measure));
    }
    for (const e of (t.secondaryEndpoints ?? []).slice(0, 5)) {
      assertions.push(clinical(id, "secondary_endpoint", e.measure));
    }
    const results = resultsSchema.safeParse(study);
    const groups = results.success
      ? results.data.resultsSection?.adverseEventsModule?.eventGroups ?? []
      : [];
    for (const g of groups.slice(0, 5)) {
      if (
        g.title && g.seriousNumAffected !== undefined &&
        g.seriousNumAtRisk !== undefined
      ) {
        assertions.push(makeAssertion({
          domain: "clinical",
          subject: id,
          field: "safety_finding",
          value:
            `${g.title}: ${g.seriousNumAffected} of ${g.seriousNumAtRisk} with serious adverse events`,
          quote: g.title,
        }));
      }
    }
    const posted = t.resultsFirstPostDate ?? t.studyFirstPostDate;
    if (posted) {
      assertions.push(clinical(id, "publication_date", posted));
      if (studies.length === 1) {
        publicationDate = t.lastUpdatePostDate ?? posted;
      }
    }
  }
  return assertions.length
    ? {
      method: "clinicaltrials-v2",
      assertions,
      publicationDate,
      classification: "registry_entry",
    }
    : null;
}

const fdaSchema = z.object({
  results: z.array(z.object({
    application_number: z.string().optional(),
    k_number: z.string().optional(),
    pma_number: z.string().optional(),
    decision_date: z.string().optional(),
    decision_description: z.string().optional(),
    submissions: z.array(z.object({
      submission_type: z.string().optional(),
      submission_status: z.string().optional(),
      submission_status_date: z.string().optional(),
    })).optional(),
  })),
});

function fdaDate(raw: string | undefined): string | null {
  if (!raw) return null;
  if (/^\d{8}$/.test(raw)) {
    return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6)}`;
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

function extractFda(data: unknown): Extraction | null {
  const parsed = fdaSchema.safeParse(data);
  if (!parsed.success) return null;
  const assertions: Assertion[] = [];
  for (const row of parsed.data.results.slice(0, 10)) {
    const device = row.k_number ?? row.pma_number;
    const decided = fdaDate(row.decision_date);
    if (device && decided) {
      assertions.push(makeAssertion({
        domain: "clinical",
        subject: device,
        field: "regulatory_milestone",
        value: `${row.decision_description ?? "decision"} on ${decided}`,
        quote: device,
      }));
    }
    for (const s of (row.submissions ?? []).slice(0, 5)) {
      const when = fdaDate(s.submission_status_date);
      if (
        row.application_number && when && s.submission_type &&
        s.submission_status
      ) {
        assertions.push(makeAssertion({
          domain: "clinical",
          subject: row.application_number,
          field: "regulatory_milestone",
          value: `${s.submission_type} ${s.submission_status} on ${when}`,
          quote: s.submission_status_date ?? when,
        }));
      }
    }
  }
  return {
    method: "openfda",
    assertions,
    publicationDate: null,
    classification: "regulator_confirmed",
  };
}

const pubmedSchema = z.object({
  result: z.record(z.string(), z.unknown()),
});
const pubmedRow = z.object({
  uid: z.string(),
  sortpubdate: z.string().optional(),
  pubtype: z.array(z.string()).optional(),
});

function extractPubmed(data: unknown): Extraction | null {
  const parsed = pubmedSchema.safeParse(data);
  if (!parsed.success) return null;
  const rows = Object.entries(parsed.data.result)
    .filter(([k]) => k !== "uids")
    .map(([, v]) => pubmedRow.safeParse(v))
    .flatMap((r) => (r.success ? [r.data] : []));
  const assertions: Assertion[] = [];
  let date: string | null = null;
  let allReviewed = rows.length > 0;
  for (const row of rows.slice(0, 20)) {
    const types = row.pubtype ?? [];
    const reviewed = types.includes("Journal Article") &&
      !types.some((t) =>
        /Preprint|Retracted|Retraction|Erratum|Comment|Editorial|Letter/i.test(
          t,
        )
      );
    allReviewed = allReviewed && reviewed;
    const subject = `PMID:${row.uid}`;
    const when = row.sortpubdate?.match(/^(\d{4})\/(\d{2})\/(\d{2})/);
    if (when) {
      const iso = `${when[1]}-${when[2]}-${when[3]}`;
      assertions.push(makeAssertion({
        domain: "clinical",
        subject,
        field: "publication_date",
        value: iso,
        quote: row.sortpubdate ?? iso,
        material: false,
      }));
      if (rows.length === 1) date = iso;
    }
    if (types.some((t) => t === "Observational Study")) {
      assertions.push(
        clinical(subject, "real_world_evidence", "Observational Study"),
      );
    }
    if (types.some((t) => t === "Validation Study")) {
      assertions.push(
        clinical(subject, "diagnostic_performance", "Validation Study"),
      );
    }
  }
  return {
    method: "pubmed-esummary",
    assertions,
    publicationDate: date,
    classification: allReviewed ? "peer_reviewed" : "literature_unclassified",
  };
}

const secSchema = z.object({
  cik: z.union([z.string(), z.number()]),
  name: z.string(),
  filings: z.object({
    recent: z.object({
      accessionNumber: z.array(z.string()),
      form: z.array(z.string()),
      filingDate: z.array(z.string()),
      items: z.array(z.string()).optional(),
    }),
  }),
});

function extractSecSubmissions(data: unknown): Extraction | null {
  const parsed = secSchema.safeParse(data);
  if (!parsed.success) return null;
  const recent = parsed.data.filings.recent;
  const subject = `CIK:${String(parsed.data.cik).padStart(10, "0")}`;
  const assertions: Assertion[] = [];
  recent.accessionNumber.slice(0, 20).forEach((accession, i) => {
    const form = recent.form[i];
    const filed = recent.filingDate[i];
    if (!form || !filed) return;
    const value = `${form} ${accession} filed ${filed}`;
    assertions.push(investment(subject, "public_filing", value, accession));
    if (recent.items?.[i]?.split(",").includes("2.01")) {
      assertions.push(investment(subject, "healthcare_ma", value, accession));
    }
    if (
      /^D(\/A)?$/.test(form) || recent.items?.[i]?.split(",").includes("3.02")
    ) {
      assertions.push(investment(subject, "financing_round", value, accession));
    }
  });
  const first = recent.filingDate[0];
  return {
    method: "sec-submissions",
    assertions,
    publicationDate: first && /^\d{4}-\d{2}-\d{2}$/.test(first) ? first : null,
    classification: "company_reported",
  };
}

const TEXT_CUES: readonly {
  domain: Assertion["domain"];
  field: Assertion["field"];
  cue: RegExp;
}[] = [
  {
    domain: "clinical",
    field: "diagnostic_performance",
    cue:
      /\b(sensitivity|specificity|positive predictive value|negative predictive value)\b/i,
  },
  {
    domain: "clinical",
    field: "biomarker_validation",
    cue: /\bbiomarker\b.*\bvalidat|\bvalidat.*\bbiomarker\b/i,
  },
  {
    domain: "clinical",
    field: "precision_indication",
    cue:
      /\b(companion diagnostic|biomarker-selected|mutation-positive|genomic(ally)? (guided|selected)|positive for an? [A-Z0-9]+ mutation)\b/i,
  },
  {
    domain: "clinical",
    field: "real_world_evidence",
    cue: /\breal[- ]world (evidence|data)\b/i,
  },
  {
    domain: "clinical",
    field: "safety_finding",
    cue: /\b(serious adverse events?|boxed warning|clinical hold|recall)\b/i,
  },
  {
    domain: "clinical",
    field: "regulatory_milestone",
    cue:
      /\b(FDA (approved|cleared|granted|accepted)|marketing authori[sz]ation|510\(k\)|breakthrough therapy designation)\b/i,
  },
  {
    domain: "investment",
    field: "healthcare_ma",
    cue:
      /\b(to acquire|acquisition of|completed the acquisition|definitive agreement to acquire|merger agreement)\b/i,
  },
  {
    domain: "investment",
    field: "financing_round",
    cue:
      /\b(series [A-F] (financing|funding|round)|private placement|public offering)\b/i,
  },
  {
    domain: "investment",
    field: "intellectual_property",
    cue:
      /\b(U\.S\. patent|patent (issued|granted|expiration)|method-of-use patent)\b/i,
  },
  {
    domain: "investment",
    field: "reimbursement_development",
    cue:
      /\b(coverage determination|reimbursement rate|fee schedule|covered benefit)\b/i,
  },
  {
    domain: "investment",
    field: "tariff_exposure",
    cue: /\b(tariffs?|section 232|import dut(y|ies))\b/i,
  },
  {
    domain: "investment",
    field: "commercialization_risk",
    cue:
      /\b(complete response letter|supply disruption|shortage|market withdrawal)\b/i,
  },
];

/**
 * Pull verbatim sentences that mention a supported field. These are locator
 * candidates and remain unverified until reviewed.
 */
export function extractCues(content: string, subject: string): Assertion[] {
  const out: Assertion[] = [];
  const seen = new Set<string>();
  const sentences = content.split(/(?<=[.!?])\s+|\n+/);
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (sentence.length < 20 || sentence.length > 500) continue;
    for (const { domain, field, cue } of TEXT_CUES) {
      if (seen.has(field) || !cue.test(sentence)) continue;
      seen.add(field);
      out.push(
        makeAssertion({
          domain,
          subject,
          field,
          value: sentence,
          quote: sentence,
        }),
      );
    }
  }
  return out;
}

function extractNarrative(
  content: string,
  policy: SourcePolicy,
  url: string,
): Extraction {
  const assertions: Assertion[] = [];
  const nct = url.match(/clinicaltrials\.gov\/study\/(NCT\d{8})/)?.[1];
  for (
    const id of [...new Set(content.match(/\bNCT\d{8}\b/g) ?? [])].slice(0, 10)
  ) {
    assertions.push(clinical(id, "trial_id", id));
  }
  if (nct && content.includes(nct)) {
    const status = content.match(
      /(?:Overall |Recruitment )?Status[\s:*|#-]{0,12}(Not yet recruiting|Recruiting|Enrolling by invitation|Active, not recruiting|Completed|Terminated|Suspended|Withdrawn)\b/i,
    )?.[1];
    const enrollment = content.match(
      /Enrollment[^\n]{0,30}?\n?\s*(\d[\d,]*)\s*(participants)?/i,
    );
    if (status) {
      assertions.push(makeAssertion({
        domain: "clinical",
        subject: nct,
        field: "trial_status",
        value: normalizeStatus(status),
        quote: status,
      }));
    }
    if (enrollment) {
      assertions.push(makeAssertion({
        domain: "clinical",
        subject: nct,
        field: "enrollment",
        value: enrollment[1].replaceAll(",", ""),
        unit: "participants",
        quote: enrollment[0].trim(),
      }));
    }
    const phase = content.match(
      /\bPhase\s*\(?s?\)?[^\n]{0,10}?\n?\s*((?:Early Phase 1|Phase [1-4])(?:[\/,| ]+(?:Phase )?[1-4])*)/i,
    );
    if (phase) {
      for (const n of new Set(phase[1].match(/[1-4]/g) ?? [])) {
        assertions.push(makeAssertion({
          domain: "clinical",
          subject: nct,
          field: "trial_phase",
          value: /early/i.test(phase[1]) ? "EARLY_PHASE1" : `PHASE${n}`,
          quote: phase[0].trim(),
        }));
      }
    }
  }
  const subject = nct ?? `url:${sha256(url).slice(0, 16)}`;
  assertions.push(...extractCues(content, subject));
  return {
    method: nct ? "narrative-trial" : "narrative-cues",
    assertions,
    publicationDate: null,
    classification: classifySource(policy),
  };
}

function normalizeStatus(status: string): string {
  return status.toUpperCase().replace(/,/g, "").replace(/\s+/g, "_");
}

/** Extract supported assertions from acquired content. */
export function extractEvidence(
  content: string,
  policy: SourcePolicy,
  url: string,
): Extraction {
  if (policy.directApi && content.trimStart().startsWith("{")) {
    let data: unknown = null;
    try {
      data = parseJsonSafely(content);
    } catch {
      data = null;
    }
    const found = !data
      ? null
      : policy.id === "clinicaltrials-api"
      ? extractTrials(data)
      : policy.id === "openfda"
      ? extractFda(data)
      : policy.id === "ncbi-api"
      ? extractPubmed(data)
      : policy.id === "sec-api"
      ? extractSecSubmissions(data)
      : null;
    if (found) return { ...found, assertions: dedupe(found.assertions) };
    return {
      method: "official-raw",
      assertions: [],
      publicationDate: null,
      classification: classifySource(policy),
    };
  }
  const text = policy.directApi
    ? content.replace(/<[^<>]*>/g, " ").replace(/\s+/g, " ")
    : content;
  const found = extractNarrative(text, policy, url);
  return { ...found, assertions: dedupe(found.assertions) };
}

function dedupe(assertions: Assertion[]): Assertion[] {
  const seen = new Map<string, Assertion>();
  for (const a of assertions) {
    if (a.value && a.quote && !seen.has(a.id)) seen.set(a.id, a);
  }
  return [...seen.values()].slice(0, 200);
}

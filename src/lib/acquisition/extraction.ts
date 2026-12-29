/**
 * Deterministic extraction of clinical and investment assertions. Extractors
 * copy values present in the source and leave missing values absent.
 */

import { z } from "zod";
import {
  normalizeClinicalTrialsGovStudy,
  trialInterventionNames,
} from "@/lib/therapeutics/adapters/clinicalTrialsGov";
import { normalizeOpenFdaDrugApplication } from "@/lib/therapeutics/adapters/openFdaDrug";
import type { Assertion, EvidenceClassification } from "./contracts";
import { parseJsonSafely, sha256 } from "./security";
import type { SourcePolicy } from "./sources";

export const EXTRACTION_VERSION = "2.1.0";

export interface Extraction {
  method: string;
  assertions: Assertion[];
  publicationDate: string | null;
  classification: EvidenceClassification;
  flags: string[];
}

export type AssertionInput =
  & Pick<Assertion, "domain" | "subject" | "field" | "value" | "quote">
  & Partial<
    Pick<
      Assertion,
      "unit" | "kind" | "material" | "metric" | "context" | "attribution"
    >
  >;

/** Build an unverified assertion with a stable id. */
export function makeAssertion(
  input: AssertionInput,
  origin: Assertion["origin"] = "supplied",
): Assertion {
  const clip = (v: string | null | undefined, n: number) =>
    v ? v.trim().slice(0, n).trim() || null : null;
  const subject = input.subject.trim().slice(0, 120).trim();
  const value = input.value.trim().slice(0, 500).trim();
  const quote = input.quote.trim().slice(0, 1000).trim();
  const unit = clip(input.unit, 40);
  const metric = clip(input.metric, 120);
  const kind = input.kind ?? "observed_fact";
  const id = `as_${
    sha256(
      JSON.stringify([subject, input.field, metric, value, unit, kind, quote]),
    ).slice(0, 16)
  }`;
  return {
    id,
    domain: input.domain,
    subject,
    field: input.field,
    metric,
    value,
    unit,
    kind,
    origin,
    quote,
    context: clip(input.context, 600),
    attribution: input.attribution ?? null,
    material: kind === "locator" ? false : input.material ?? true,
    status: "unverified",
    corroboratedBy: [],
    conflictsWith: [],
    support: null,
    verifiedBy: null,
    quarantineReason: null,
  };
}

/** Evidence classification implied by the source and the retrieved path. */
export function classifySource(
  policy: SourcePolicy,
  url = "",
): EvidenceClassification {
  switch (policy.authority) {
    case "regulator": {
      const path = url ? new URL(url).pathname : "";
      if (policy.id === "openfda") {
        if (/\/event\.json$/.test(path)) return "spontaneous_report";
        if (
          /^\/(drug\/drugsfda|device\/(510k|pma))\.json$/.test(path)
        ) return "regulator_confirmed";
      }
      return "regulatory_document";
    }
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

type Extra = Partial<AssertionInput>;

function clinical(
  subject: string,
  field: Assertion["field"],
  value: string,
  extra: Extra = {},
): Assertion {
  return makeAssertion(
    { domain: "clinical", subject, field, value, quote: value, ...extra },
    "structured",
  );
}

function investment(
  subject: string,
  field: Assertion["field"],
  value: string,
  extra: Extra = {},
): Assertion {
  return makeAssertion(
    { domain: "investment", subject, field, value, quote: value, ...extra },
    "structured",
  );
}

/** True when a partial ISO date names a real calendar date. */
export function isCalendarDate(value: string): boolean {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value);
  if (!m || Number(m[1]) < 1900) return false;
  const month = Number(m[2] ?? 1);
  const day = Number(m[3] ?? 1);
  const d = new Date(Date.UTC(Number(m[1]), month - 1, day));
  return d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

const dateOrNull = (value: string | null | undefined) => {
  const iso = value?.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
  return iso && isCalendarDate(iso) ? iso : null;
};

const join = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join("; ");

const str = z.string().optional();
const resultsSchema = z.object({
  protocolSection: z.object({
    statusModule: z.object({
      primaryCompletionDateStruct: z.object({ date: str, type: str })
        .optional(),
    }).optional(),
    eligibilityModule: z.object({ eligibilityCriteria: str }).optional(),
  }).optional(),
  resultsSection: z.object({
    outcomeMeasuresModule: z.object({
      outcomeMeasures: z.array(z.object({
        type: str,
        title: str,
        paramType: str,
        unitOfMeasure: str,
        timeFrame: str,
        populationDescription: str,
        groups: z.array(z.object({ id: z.string(), title: str })).optional(),
        classes: z.array(z.object({
          title: str,
          categories: z.array(z.object({
            title: str,
            measurements: z.array(z.object({
              groupId: z.string(),
              value: str,
              lowerLimit: str,
              upperLimit: str,
              spread: str,
            })).optional(),
          })).optional(),
        })).optional(),
        analyses: z.array(z.object({
          groupIds: z.array(z.string()).optional(),
          paramType: str,
          paramValue: str,
          ciLowerLimit: str,
          ciUpperLimit: str,
          ciPctValue: str,
          pValue: str,
        })).optional(),
      })).optional(),
    }).optional(),
    adverseEventsModule: z.object({
      timeFrame: str,
      eventGroups: z.array(z.object({
        title: str,
        seriousNumAffected: z.number().optional(),
        seriousNumAtRisk: z.number().optional(),
        deathsNumAffected: z.number().optional(),
        deathsNumAtRisk: z.number().optional(),
      })).optional(),
    }).optional(),
  }).optional(),
});

class Collector {
  readonly assertions: Assertion[] = [];
  truncated = false;
  take<T>(rows: readonly T[] | null | undefined, n: number): T[] {
    const all = rows ?? [];
    if (all.length > n) this.truncated = true;
    return all.slice(0, n);
  }
  add(a: Assertion) {
    this.assertions.push(a);
  }
  done(
    method: string,
    publicationDate: string | null,
    classification: EvidenceClassification,
    flags: string[] = [],
  ): Extraction {
    const seen = new Map<string, Assertion>();
    for (const a of this.assertions) {
      if (a.value.length && a.quote.length && a.subject.length >= 2) {
        if (!seen.has(a.id)) seen.set(a.id, a);
      }
    }
    if (seen.size > 200) this.truncated = true;
    return {
      method,
      assertions: [...seen.values()].slice(0, 200),
      publicationDate: dateOrNull(publicationDate),
      classification,
      flags: this.truncated ? [...flags, "extraction_truncated"] : flags,
    };
  }
}

/** Readable, repeatable metric name for one result in a trial. */
function resultMetric(
  used: Set<string>,
  head: string,
  title: string,
  detail: string,
): string {
  const label = title.length > 70
    ? `${title.slice(0, 34).trim()} … ${title.slice(-33).trim()}`
    : title;
  const base = [head.slice(0, 30), label, detail.slice(0, 10)].filter(Boolean)
    .join(": ").slice(0, 116);
  let metric = base;
  for (let i = 2; used.has(metric); i++) metric = `${base} ${i}`;
  used.add(metric);
  return metric;
}

const registryUnit = (unit: string | undefined) =>
  unit && /^percent(age)? of\b/i.test(unit) ? "percent" : unit ?? null;

function extractTrials(data: unknown): Extraction | null {
  const studies = Array.isArray((data as { studies?: unknown })?.studies)
    ? ((data as { studies: unknown[] }).studies)
    : [data];
  const c = new Collector();
  let publicationDate: string | null = null;
  for (const study of c.take(studies, 5)) {
    const normalized = normalizeClinicalTrialsGovStudy(
      study,
      "clinicaltrials-api",
    );
    if (!normalized.ok) continue;
    const t = normalized.trial;
    const id = t.nctId;
    const extra = resultsSchema.safeParse(study);
    const raw = extra.success ? extra.data : {};
    const path = (p: string) => `${id} ${p}`;
    c.add(clinical(id, "trial_id", id, { material: false, context: t.title }));
    for (const phase of t.phase?.split("|") ?? []) {
      c.add(clinical(id, "trial_phase", phase, {
        material: phase !== "NA",
        context: path("designModule.phases"),
      }));
    }
    if (t.enrollment) {
      const actual = t.enrollment.type === "ACTUAL";
      c.add(clinical(id, "enrollment", String(t.enrollment.count), {
        unit: "participants",
        kind: actual ? "observed_fact" : "estimate",
        context: path(`enrollmentInfo type ${t.enrollment.type ?? "unstated"}`),
        attribution: actual ? null : {
          author: "registry sponsor",
          basis: "Registry enrollment that is not marked actual",
        },
      }));
    }
    if (t.rawStatus) {
      c.add(clinical(id, "trial_status", t.rawStatus, {
        context: path("statusModule.overallStatus"),
      }));
    }
    if (t.hasResults !== null) {
      c.add(clinical(id, "results_posted", String(t.hasResults), {
        context: path("hasResults"),
      }));
    }
    if (t.sponsorName) {
      c.add(clinical(id, "sponsor", t.sponsorName, { material: false }));
    }
    for (const cond of c.take(t.conditions, 5)) {
      c.add(clinical(id, "population", cond, { metric: "condition" }));
    }
    if (t.eligibility?.sex) {
      const e = t.eligibility;
      c.add(clinical(id, "population", e.sex ?? "", {
        metric: "eligibility_sex",
        material: false,
        context: join(
          e.minimumAge && `minimum age ${e.minimumAge}`,
          e.maximumAge && `maximum age ${e.maximumAge}`,
        ) || null,
      }));
    }
    for (const name of c.take(trialInterventionNames(t), 8)) {
      const type = t.interventions?.find((i) => i.name === name)?.type;
      c.add(clinical(id, "intervention", name, { context: type ?? null }));
    }
    for (const label of c.take(t.comparatorLabels, 4)) {
      c.add(clinical(id, "comparator", label));
    }
    for (
      const [field, rows, n] of [
        ["primary_endpoint", t.primaryEndpoints, 10],
        ["secondary_endpoint", t.secondaryEndpoints, 20],
      ] as const
    ) {
      for (const e of c.take(rows, n)) {
        c.add(clinical(id, field, e.measure, {
          metric: e.timeFrame ?? null,
          context: e.description ?? null,
        }));
      }
    }
    const outcomes = raw.resultsSection?.outcomeMeasuresModule?.outcomeMeasures
      ?.filter((o) => o.type === "PRIMARY");
    const used = new Set<string>();
    for (const o of c.take(outcomes, 4)) {
      const title = o.title ?? "Primary outcome";
      const arm = (g: string) => o.groups?.find((x) => x.id === g)?.title ?? g;
      const ctx = join(
        title,
        o.timeFrame,
        o.paramType,
        o.unitOfMeasure,
        o.populationDescription,
      );
      for (const cl of c.take(o.classes, 2)) {
        for (const cat of c.take(cl.categories, 2)) {
          for (const m of c.take(cat.measurements, 4)) {
            if (!m.value) continue;
            c.add(clinical(id, "efficacy_result", m.value, {
              metric: resultMetric(
                used,
                arm(m.groupId),
                title,
                join(cl.title, cat.title),
              ),
              unit: registryUnit(o.unitOfMeasure),
              material: true,
              context: join(
                `Sponsor-reported result for ${arm(m.groupId)}`,
                ctx,
                cl.title,
                cat.title,
                m.lowerLimit && `lower ${m.lowerLimit}`,
                m.upperLimit && `upper ${m.upperLimit}`,
                m.spread && `spread ${m.spread}`,
              ),
            }));
          }
        }
      }
      for (const an of c.take(o.analyses, 2)) {
        const value = an.paramValue ?? an.pValue;
        if (!value) continue;
        c.add(clinical(id, "efficacy_result", value, {
          metric: resultMetric(used, "analysis", title, ""),
          unit: (an.paramValue ? an.paramType : "p_value") ?? null,
          context: join(
            "Sponsor-reported analysis",
            title,
            o.timeFrame,
            an.groupIds?.map(arm).join(" vs "),
            an.ciLowerLimit &&
              `${
                an.ciPctValue ?? ""
              }% CI ${an.ciLowerLimit} to ${an.ciUpperLimit}`,
            an.pValue && `p ${an.pValue}`,
          ),
        }));
      }
    }
    const ae = raw.resultsSection?.adverseEventsModule;
    for (const g of c.take(ae?.eventGroups, 8)) {
      if (!g.title) continue;
      const pairs = [
        ["serious_adverse_events", g.seriousNumAffected, g.seriousNumAtRisk],
        ["all_cause_mortality", g.deathsNumAffected, g.deathsNumAtRisk],
      ] as const;
      for (const [metric, hit, risk] of pairs) {
        if (hit === undefined || risk === undefined) continue;
        for (
          const [part, n] of [["affected", hit], ["at_risk", risk]] as const
        ) {
          c.add(clinical(id, "safety_finding", String(n), {
            metric: `${metric} ${part}: ${g.title}`,
            unit: "participants",
            material: part === "affected",
            context: join(
              path(`adverseEventsModule arm ${g.title}`),
              `${hit} affected of ${risk} at risk`,
              ae?.timeFrame,
            ),
          }));
        }
      }
    }
    const done = raw.protocolSection?.statusModule?.primaryCompletionDateStruct;
    if (done?.date && done.type === "ESTIMATED" && isCalendarDate(done.date)) {
      c.add(investment(id, "clinical_catalyst", done.date, {
        metric: "primary_completion_date",
        kind: "estimate",
        attribution: {
          author: "registry sponsor",
          basis: "Sponsor-estimated primary completion date",
        },
      }));
    }
    const first = t.studyFirstPostDate ?? t.resultsFirstPostDate;
    if (first) {
      c.add(clinical(id, "publication_date", first, {
        metric: t.studyFirstPostDate ? "first_posted" : "results_first_posted",
        material: false,
        context: join(
          t.resultsFirstPostDate &&
            `results first posted ${t.resultsFirstPostDate}`,
          t.lastUpdatePostDate && `last update posted ${t.lastUpdatePostDate}`,
        ) || null,
      }));
      if (studies.length === 1) publicationDate = first;
    }
  }
  return c.assertions.length
    ? c.done("clinicaltrials-v2", publicationDate, "registry_entry")
    : null;
}

const fdaRow = z.object({
  application_number: str,
  k_number: str,
  pma_number: str,
  supplement_number: str,
  decision_date: str,
  decision_code: str,
  decision_description: str,
  sponsor_name: str,
  applicant: str,
  effective_time: str,
  indications_and_usage: z.array(z.string()).optional(),
  boxed_warning: z.array(z.string()).optional(),
  id: str,
});
const fdaSchema = z.object({ results: z.array(z.unknown()) });

function extractFda(data: unknown, url: string): Extraction | null {
  const parsed = fdaSchema.safeParse(data);
  if (!parsed.success) return null;
  const path = new URL(url).pathname;
  const c = new Collector();
  for (const row of c.take(parsed.data.results, 10)) {
    const r = fdaRow.safeParse(row);
    if (!r.success) continue;
    const f = r.data;
    if (path === "/drug/drugsfda.json" && f.application_number) {
      const app = f.application_number;
      const res = normalizeOpenFdaDrugApplication({
        record: row,
        sourceId: "openfda",
        retrievedAt: "1900-01-01",
        assetId: app,
        reviewedApplicationNumber: app,
      });
      if (!res.ok) continue;
      const events = [...res.events].sort((a, b) =>
        String(b.decisionDate?.value).localeCompare(
          String(a.decisionDate?.value),
        )
      );
      const orig = events.filter((e) => e.applicationType?.value === "ORIG");
      const picked = [
        ...orig,
        ...c.take(events.filter((e) => e.applicationType?.value !== "ORIG"), 9),
      ];
      for (const e of picked) {
        const when = dateOrNull(String(e.decisionDate?.value ?? ""));
        if (!when) continue;
        const [, , type, number, status] = e.id.split("-");
        c.add(clinical(app, "regulatory_milestone", when, {
          metric: `${type} ${number} ${status}`,
          quote: when.replaceAll("-", ""),
          context: join(`${type} ${number} status ${status}`, f.sponsor_name),
        }));
      }
    } else if (path === "/device/510k.json" || path === "/device/pma.json") {
      const device = f.k_number ?? f.pma_number;
      const when = dateOrNull(f.decision_date);
      const code = f.decision_code ?? f.decision_description;
      if (!device || !when || !code) continue;
      const metric = join(device, f.supplement_number, code).replaceAll(
        "; ",
        " ",
      );
      c.add(clinical(device, "regulatory_milestone", when, {
        metric,
        context: join(code, f.decision_description, f.applicant),
      }));
    } else if (path === "/drug/label.json" && f.id) {
      const pairs = [
        ["population", "label_indications", f.indications_and_usage?.[0]],
        ["safety_finding", "boxed_warning", f.boxed_warning?.[0]],
      ] as const;
      for (const [field, metric, text] of pairs) {
        if (!text) continue;
        const clipped = text.trim().slice(0, 500).trim();
        c.add(clinical(`FDA-LABEL:${f.id}`, field, clipped, {
          metric,
          kind: "locator",
          context: join(`label ${f.effective_time ?? ""}`, clipped),
        }));
      }
    }
  }
  const decisions = c.assertions
    .filter((a) => a.field === "regulatory_milestone").map((a) => a.value);
  const decided = parsed.data.results.length === 1
    ? decisions.sort()[0] ?? null
    : null;
  return c.done(
    "openfda",
    decided,
    c.assertions.some((a) => a.field === "regulatory_milestone")
      ? "regulator_confirmed"
      : classifySource(
        { authority: "regulator", id: "openfda" } as SourcePolicy,
        url,
      ),
  );
}

const MONTHS = "janfebmaraprmayjunjulaugsepoctnovdec";
function pubmedDate(raw: string | undefined): string | null {
  const m = /^(\d{4})(?: ([A-Za-z]{3})(?: (\d{1,2}))?)?$/.exec(
    raw?.trim() ?? "",
  );
  if (!m) return null;
  if (!m[2]) return dateOrNull(m[1]);
  const at = MONTHS.indexOf(m[2].toLowerCase());
  if (at < 0 || at % 3) return dateOrNull(m[1]);
  const month = `${m[1]}-${String(at / 3 + 1).padStart(2, "0")}`;
  return dateOrNull(m[3] ? `${month}-${m[3].padStart(2, "0")}` : month);
}

const PEER_TYPES =
  /^(Randomized Controlled Trial|Clinical Trial(, Phase I+|I*|V)?.*|Multicenter Study|Meta-Analysis|Systematic Review|Observational Study|Comparative Study|Controlled Clinical Trial|Evaluation Study|Validation Study)$/;
const DOUBTFUL_TYPES =
  /Preprint|Retract|Erratum|Comment|Editorial|Letter|News|Concern|Duplicate|Expression|Published Erratum|Video|Webcast|Biography|Congress/i;
const DOUBTFUL_REFS =
  /Retraction in|Expression of concern in|Duplicate publication in/i;

const pubmedSchema = z.object({ result: z.record(z.string(), z.unknown()) });
const pubmedRow = z.object({
  uid: z.string(),
  pubdate: str,
  epubdate: str,
  title: str,
  fulljournalname: str,
  recordstatus: str,
  pubtype: z.array(z.string()).optional(),
  references: z.array(z.object({ reftype: str })).optional(),
});

function literature(
  c: Collector,
  subject: string,
  title: string | undefined,
  types: readonly string[],
  refs: readonly string[],
  when: string | null,
  journal?: string,
): { reviewed: boolean; doubtful: string | null } {
  const doubtful = [
    ...types.filter((t) => /Retract|Concern|Duplicate/i.test(t)),
    ...refs.filter((r) => DOUBTFUL_REFS.test(r)),
  ][0] ?? null;
  if (when) {
    c.add(clinical(subject, "publication_date", when, {
      material: false,
      quote: when.slice(0, 4),
      context: join(journal, types.join(", "), title) || null,
    }));
  }
  const reviewed = !doubtful && types.includes("Journal Article") &&
    types.some((t) => PEER_TYPES.test(t)) &&
    !types.some((t) => DOUBTFUL_TYPES.test(t));
  return { reviewed, doubtful };
}

function extractPubmed(data: unknown): Extraction | null {
  const parsed = pubmedSchema.safeParse(data);
  if (!parsed.success) return null;
  const rows = Object.entries(parsed.data.result)
    .filter(([k]) => k !== "uids")
    .map(([, v]) => pubmedRow.safeParse(v))
    .flatMap((r) => (r.success ? [r.data] : []));
  if (!rows.length) return null;
  const c = new Collector();
  let reviewed = true;
  const flags = new Set<string>();
  let date: string | null = null;
  for (const row of c.take(rows, 20)) {
    const when = pubmedDate(row.epubdate) ?? pubmedDate(row.pubdate);
    const out = literature(
      c,
      `PMID:${row.uid}`,
      row.title,
      row.pubtype ?? [],
      (row.references ?? []).map((r) => r.reftype ?? ""),
      when,
      row.fulljournalname,
    );
    reviewed = reviewed && out.reviewed &&
      /MEDLINE/i.test(row.recordstatus ?? "");
    if (out.doubtful) flags.add("literature_integrity_notice");
    if (rows.length === 1) date = when;
  }
  return c.done(
    "pubmed-esummary",
    date,
    reviewed ? "peer_reviewed" : "literature_unclassified",
    [...flags],
  );
}

const europeSchema = z.object({
  resultList: z.object({
    result: z.array(z.object({
      id: z.string(),
      source: z.string(),
      pmid: str,
      title: str,
      pubType: str,
      pubTypeList: z.object({ pubType: z.array(z.string()) }).optional(),
      firstPublicationDate: str,
      journalTitle: str,
      abstractText: str,
      commentCorrectionList: z.object({
        commentCorrection: z.array(z.object({ type: str })),
      }).optional(),
    })),
  }),
});

function extractEurope(data: unknown): Extraction | null {
  const parsed = europeSchema.safeParse(data);
  if (!parsed.success) return null;
  const c = new Collector();
  const rows = parsed.data.resultList.result;
  let reviewed = rows.length > 0;
  const flags = new Set<string>();
  let date: string | null = null;
  for (const row of c.take(rows, 20)) {
    const subject = row.pmid ? `PMID:${row.pmid}` : `${row.source}:${row.id}`;
    const types = [
      ...(row.pubTypeList?.pubType ?? row.pubType?.split(";") ?? []).map((t) =>
        t.trim()
      ),
      ...(row.source === "PPR" ? ["Preprint"] : []),
    ].map((t) => t === "journal article" ? "Journal Article" : t);
    const proper = (t: string) => t.replace(/\b[a-z]/g, (x) => x.toUpperCase());
    const when = dateOrNull(row.firstPublicationDate);
    const out = literature(
      c,
      subject,
      row.title,
      types.map(proper),
      (row.commentCorrectionList?.commentCorrection ?? []).map((r) =>
        r.type ?? ""
      ),
      when,
      row.journalTitle,
    );
    reviewed = reviewed && out.reviewed && row.source === "MED";
    if (out.doubtful) flags.add("literature_integrity_notice");
    for (const nct of new Set(row.abstractText?.match(/\bNCT\d{8}\b/g) ?? [])) {
      c.add(clinical(subject, "trial_id", nct, { material: false }));
    }
    if (row.abstractText) {
      for (const cue of extractCues(row.abstractText, subject)) c.add(cue);
    }
    if (rows.length === 1) date = when;
  }
  return rows.length
    ? c.done(
      "europepmc",
      date,
      reviewed ? "peer_reviewed" : "literature_unclassified",
      [...flags],
    )
    : null;
}

const secSchema = z.object({
  cik: z.union([z.string(), z.number()]),
  name: z.string(),
  sic: str,
  sicDescription: str,
  filings: z.object({
    recent: z.object({
      accessionNumber: z.array(z.string()),
      form: z.array(z.string()),
      filingDate: z.array(z.string()),
      items: z.array(z.string()).optional(),
    }),
  }),
});

const HEALTH_SIC = /^(283[3-6]|384[1-5]|3851|3826|6324|80\d\d|8731)$/;
const MATERIAL_FORM =
  /^(10-K|10-Q|20-F|6-K|8-K|8-K\/A|S-1|S-3|S-4|D|D\/A|DEFM14A|SC TO-T|SC 14D9|25-NSE|15-12[BG])$/;

function extractSecSubmissions(data: unknown): Extraction | null {
  const parsed = secSchema.safeParse(data);
  if (!parsed.success) return null;
  const { name, sic, sicDescription } = parsed.data;
  const recent = parsed.data.filings.recent;
  const subject = `CIK:${String(parsed.data.cik).padStart(10, "0")}`;
  const c = new Collector();
  const health = sic !== undefined && HEALTH_SIC.test(sic);
  const events: Assertion[] = [];
  const filings: Assertion[] = [];
  let latest: string | null = null;
  recent.accessionNumber.forEach((accession, i) => {
    const form = recent.form[i];
    const filed = recent.filingDate[i];
    if (!form || !filed || !MATERIAL_FORM.test(form)) return;
    const items = recent.items?.[i]?.split(",") ?? [];
    const value = `${form} ${accession} filed ${filed}`;
    const base = {
      quote: accession,
      context: join(
        name,
        `filed ${filed}`,
        items.join(",") && `items ${items.join(",")}`,
        sicDescription,
      ),
    };
    if (filings.length < 10) {
      filings.push(investment(subject, "public_filing", value, {
        ...base,
        material: false,
      }));
    }
    latest ??= filed;
    if (!health || events.length >= 15) return;
    if (form.startsWith("8-K") && items.includes("2.01")) {
      events.push(investment(subject, "healthcare_ma", value, {
        ...base,
        metric: `8-K Item 2.01 acquisition or disposition ${accession}`,
      }));
    }
    if (form === "D" || (form.startsWith("8-K") && items.includes("3.02"))) {
      events.push(investment(subject, "financing_round", value, {
        ...base,
        metric: form === "D"
          ? `Form D notice ${accession}`
          : `8-K Item 3.02 unregistered sale ${accession}`,
      }));
    }
  });
  for (const a of [...events, ...filings]) c.add(a);
  return c.done(
    "sec-submissions",
    latest,
    "company_reported",
  );
}

const xbrlPoint = z.object({
  end: z.string(),
  start: str,
  val: z.number(),
  accn: z.string(),
  form: z.string(),
  filed: z.string(),
  fp: z.string().nullish(),
});
const xbrlConcept = z.object({
  cik: z.union([z.string(), z.number()]),
  taxonomy: z.string(),
  tag: z.string(),
  entityName: str,
  label: z.string().nullish(),
  units: z.record(z.string(), z.array(z.unknown())),
});

function extractXbrl(data: unknown): Extraction | null {
  const parsed = xbrlConcept.safeParse(data);
  if (!parsed.success) return null;
  const x = parsed.data;
  const subject = `CIK:${String(x.cik).padStart(10, "0")}`;
  const points = Object.entries(x.units).flatMap(([unit, rows]) =>
    rows.flatMap((r) => {
      const p = xbrlPoint.safeParse(r);
      return p.success ? [{ ...p.data, unit }] : [];
    })
  ).sort((a, b) =>
    b.filed.localeCompare(a.filed) || b.end.localeCompare(a.end)
  );
  const c = new Collector();
  const periods = new Set<string>();
  for (const p of points) {
    const period = `${p.unit}|${p.start}|${p.end}`;
    if (periods.has(period) || periods.size >= 6) continue;
    periods.add(period);
    c.add(investment(subject, "financial_position", String(p.val), {
      metric: `${Object.keys(x.units).length > 1 ? `${p.unit}:` : ""}${x.tag}@${
        p.start ? `${p.start}/` : ""
      }${p.end}`,
      unit: p.unit,
      context: join(
        x.entityName,
        x.label,
        `${x.taxonomy}:${x.tag}`,
        `period ${p.start ? `${p.start} to ` : ""}${p.end}`,
        `${p.form} ${p.accn} filed ${p.filed}`,
      ),
    }));
  }
  return points.length
    ? c.done("sec-xbrl-concept", points[0].filed, "company_reported")
    : null;
}

/** Words a quote must carry before a supplied assertion may use the field. */
export const FIELD_CUES: Readonly<Record<Assertion["field"], RegExp>> = {
  trial_id: /NCT\d{8}/i,
  trial_phase: /\bphase|\bPHASE[1-4]|Not Applicable/i,
  enrollment: /\b(enrol|participant|patient|subject|sample|randomi[sz])/i,
  primary_endpoint: /\b(primary|end ?point|outcome)/i,
  secondary_endpoint: /\bsecondary/i,
  trial_status:
    /(recruit|enrol|complet|terminat|suspend|withdraw|halt|discontinu|initiated|ongoing)/i,
  results_posted: /\b(results?|topline|top-line)/i,
  efficacy_result:
    /(response|survival|PFS|\bOS\b|rate|reduc|improv|change|score|efficacy|end ?point|HR|hazard|outcome|pain|bleed)/i,
  intervention:
    /(mg|dose|treat|drug|therap|antibod|inhibitor|device|receiv|administ|intervention)/i,
  comparator: /(placebo|compar|versus|\bvs\b|control|standard of care)/i,
  population:
    /(patient|women|participant|population|adult|female|condition|disease)/i,
  sponsor: /(sponsor|conducted by|developed by)/i,
  safety_finding:
    /(adverse|safety|toxic|tolerab|warning|discontinu|death|recall|grade|hold|mortality)/i,
  regulatory_milestone:
    /(approv|clear|authori[sz]|designat|accept|NDA|BLA|IND|CRL|decision|submission|grant|CE mark)/i,
  diagnostic_performance:
    /(sensitiv|specific|predictive|accura|AUC|PPV|NPV|concordance)/i,
  biomarker_validation:
    /(biomarker|validat|assay|expression|mutation|variant|signature)/i,
  precision_indication:
    /(mutation|mutant|biomarker|positive|companion|genotyp|express|variant|amplified|amplification|selected|fusion|status)/i,
  real_world_evidence:
    /(real[- ]world|observational|retrospective|claims|registry|cohort)/i,
  publication_date: /\d{4}/,
  healthcare_ma: /(acqui|merge|takeover|buyout|business combination)/i,
  transaction_comparable:
    /(multiple|premium|valuation|revenue|EBITDA|sales|EV\b)/i,
  financing_round:
    /(financ|funding|raised|round|placement|offering|proceeds|facility|note|IPO|royalt)/i,
  public_filing: /\b(8-K|10-K|10-Q|20-F|6-K|S-\d|Form)\b/i,
  valuation_assumption: /\w{8}|\w+ \w+ \w+/,
  clinical_catalyst:
    /(expect|anticipat|readout|topline|PDUFA|complet|plan|target|launch)/i,
  intellectual_property: /(patent|exclusiv|licen[sc]|intellectual)/i,
  reimbursement_development:
    /(reimburs|coverage|covered|payment|fee schedule|payer|payor|Medicare|Medicaid)/i,
  tariff_exposure: /(tariff|dut(y|ies)|import|section 232|customs)/i,
  commercialization_risk:
    /(risk|delay|shortage|withdraw|response letter|disrupt|compet|uncertain|fail|decline)/i,
  probability_adjusted_input:
    /(probab|likelihood|odds|chance|success|approval|transition)/i,
  financial_position:
    /(cash|revenue|sales|loss|income|expense|debt|assets|liabilit|equity|burn|margin)/i,
  deal_terms:
    /(upfront|up-front|milestone|contingent|per share|aggregate|consideration|payment|equity value|enterprise value)/i,
};

const TEXT_CUES: readonly {
  domain: Assertion["domain"];
  field: Assertion["field"];
  cue: RegExp;
}[] = [
  {
    domain: "clinical",
    field: "efficacy_result",
    cue:
      /\b(met (its|the) primary end ?point|did not meet (its|the) primary end ?point|topline|top-line|hazard ratio|progression-free survival|objective response rate)\b/i,
  },
  {
    domain: "clinical",
    field: "diagnostic_performance",
    cue:
      /\b(sensitivity (and|or) specificity|diagnostic (sensitivity|specificity|accuracy|performance)|specificity of|positive predictive value|negative predictive value)\b/i,
  },
  {
    domain: "clinical",
    field: "biomarker_validation",
    cue:
      /\bbiomarker\b[^.]{0,120}\bvalidat|\bvalidat\w*[^.]{0,120}\bbiomarker\b/i,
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
      /\b(agreed to acquire|agrees to acquire|completed (the|its) acquisition|completed an acquisition|will ac(q)uire|definitive agreement to acquire|entered into (a|an) (definitive )?(merger )?agreement[^.]{0,40}(acquire|merger)|merger agreement)\b/i,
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

const ABBREVIATION =
  /(?:\b(?:U\.S|Inc|Corp|Ltd|Co|No|Dr|vs|e\.g|i\.e|approx|Mr|Ms|St)\.)$/i;
const BOILERPLATE =
  /\b(forward-looking statements|safe harbor|risk factors|could cause actual results|we may in the future|in the future we may)\b/i;

function sentences(content: string): string[] {
  const out: string[] = [];
  let pending = "";
  for (const part of content.split(/(?<=[.!?])\s+|\n{2,}/)) {
    pending = pending ? `${pending} ${part}` : part;
    if (ABBREVIATION.test(pending) && pending.length < 400) continue;
    out.push(pending.trim());
    pending = "";
  }
  if (pending.trim()) out.push(pending.trim());
  return out;
}

/**
 * Pull verbatim sentences that mention a supported field. These are locator
 * candidates for a reviewer and never count as facts.
 */
export function extractCues(content: string, subject: string): Assertion[] {
  const out: Assertion[] = [];
  const counts = new Map<string, number>();
  for (const sentence of sentences(content)) {
    if (sentence.length < 20 || sentence.length > 500) continue;
    if (BOILERPLATE.test(sentence)) continue;
    for (const { domain, field, cue } of TEXT_CUES) {
      const n = counts.get(field) ?? 0;
      if (n >= 3 || !cue.test(sentence)) continue;
      counts.set(field, n + 1);
      out.push(makeAssertion({
        domain,
        subject,
        field,
        value: sentence,
        quote: sentence,
        kind: "locator",
      }, "narrative"));
    }
  }
  return out;
}

const STATUS =
  "(Not yet recruiting|Recruiting|Enrolling by invitation|Active, not recruiting|Completed|Terminated|Suspended|Withdrawn|Unknown(?: status)?)";

function narrative(input: AssertionInput): Assertion {
  return makeAssertion(input, "narrative");
}

function extractNarrative(
  content: string,
  policy: SourcePolicy,
  url: string,
): Extraction {
  const c = new Collector();
  const nct = policy.id === "clinicaltrials-web"
    ? url.match(/clinicaltrials\.gov\/study\/(NCT\d{8})/)?.[1]
    : undefined;
  const ids = [...new Set(content.match(/\bNCT\d{8}\b/g) ?? [])];
  for (const id of c.take(ids, 10)) {
    c.add(narrative({
      domain: "clinical",
      subject: id,
      field: "trial_id",
      value: id,
      quote: id,
      material: false,
    }));
  }
  if (nct && content.includes(nct)) {
    // Study pages repeat status for sites below the locations heading.
    const head = content.split(
      /\n#*\s*Contacts and Locations|\n#*\s*Study Plan\b/i,
    );
    const top = head[0];
    const plan = content.split(/\n#*\s*Contacts and Locations/i)[0];
    const sep = "[\\s:*|#_>-]{0,12}";
    const status = top.match(
      new RegExp(
        `(?:^|\\n)[\\s#*_]*(?:Overall |Recruitment )?Status${sep}${STATUS}\\b`,
        "i",
      ),
    ) ??
      top.match(
        new RegExp(`(?:^|\\n)[\\s#*_]*${STATUS}[\\s*_]*$(?=\\n)`, "im"),
      );
    if (status) {
      const s = /^unknown/i.test(status[1])
        ? "UNKNOWN"
        : status[1].toUpperCase().replace(/,/g, "").replace(/\s+/g, "_");
      c.add(
        narrative({
          domain: "clinical",
          subject: nct,
          field: "trial_status",
          value: s,
          quote: status[0],
        }),
      );
    }
    const enrollment = plan.match(
      /(?:^|\n)[\s#*_|]*Enrollment(?:\s*\((Estimated|Actual)\))?[\s:*|#_>-]{0,12}(\d{1,3}(?:,\d{3})+|\d+)(?=[\s*_|]|$)/i,
    );
    if (enrollment) {
      const actual = /actual/i.test(enrollment[1] ?? "");
      c.add(narrative({
        domain: "clinical",
        subject: nct,
        field: "enrollment",
        value: enrollment[2].replaceAll(",", ""),
        unit: "participants",
        kind: actual ? "observed_fact" : "estimate",
        quote: enrollment[0],
        attribution: actual ? null : {
          author: "registry sponsor",
          basis: "Registry enrollment that is not marked actual",
        },
      }));
    }
    const phase = plan.match(
      /(?:^|\n)[\s#*_|]*Phases?[\s:*|#_>-]{0,12}((?:Not Applicable)|(?:(?:Early )?Phase [1-4][\s*_/,|]*(?:and )?)+)/i,
    );
    if (phase) {
      const list = /Not Applicable/i.test(phase[1])
        ? ["NA"]
        : [...phase[1].matchAll(/(Early )?Phase ([1-4])/gi)].map((m) =>
          m[1] ? "EARLY_PHASE1" : `PHASE${m[2]}`
        );
      for (const p of new Set(list)) {
        c.add(narrative({
          domain: "clinical",
          subject: nct,
          field: "trial_phase",
          value: p,
          quote: phase[0],
          material: p !== "NA",
        }));
      }
    }
  }
  const cik = policy.id === "sec-archives"
    ? new URL(url).pathname.split("/")[4]
    : undefined;
  const subject = nct ??
    (cik && /^\d+$/.test(cik)
      ? `CIK:${cik.padStart(10, "0")}`
      : `url:${sha256(url).slice(0, 16)}`);
  for (const cue of extractCues(content, subject)) c.add(cue);
  return c.done(
    nct ? "narrative-trial" : "narrative-cues",
    null,
    classifySource(policy, url),
  );
}

/** Extract supported assertions from acquired content. */
export function extractEvidence(
  content: string,
  policy: SourcePolicy,
  url: string,
): Extraction {
  const head = content.trimStart().charAt(0);
  if (head === "{" || head === "[") {
    let data: unknown = null;
    try {
      data = parseJsonSafely(content);
    } catch {
      data = null;
    }
    if (data !== null && typeof data === "object") {
      const byId: Record<string, () => Extraction | null> = {
        "clinicaltrials-api": () => extractTrials(data),
        openfda: () => extractFda(data, url),
        "ncbi-api": () => extractPubmed(data),
        "europepmc-api": () => extractEurope(data),
        "sec-api": () => extractSecSubmissions(data) ?? extractXbrl(data),
      };
      let found: Extraction | null = null;
      try {
        found = byId[policy.id]?.() ?? null;
      } catch {
        found = null;
      }
      return found ??
        new Collector().done("official-raw", null, classifySource(policy, url));
    }
  }
  return extractNarrative(content, policy, url);
}

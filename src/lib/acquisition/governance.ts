/** Grounding, reconciliation, quarantine and promotion of evidence. */

import {
  type Assertion,
  assertionSchema,
  CLINICAL_FIELDS,
  type EvidenceRecord,
  evidenceRecordSchema,
  INVESTMENT_FIELDS,
} from "./contracts";
import { AcquisitionError } from "./errors";
import {
  type AssertionInput,
  FIELD_CUES,
  isCalendarDate,
  makeAssertion,
} from "./extraction";
import { detectPromptInjection, readableContent, sha256 } from "./security";
import {
  organizationOf,
  originFamily,
  type ResolvedSource,
  resolveSource,
} from "./sources";

/** Fields that hold one value for a subject. */
export const SINGLE_VALUED = new Set<Assertion["field"]>([
  "enrollment",
  "trial_status",
  "results_posted",
  "publication_date",
]);
/** Fields that can only ever be estimates or scenarios. */
export const ESTIMATE_FIELDS = new Set<Assertion["field"]>([
  "valuation_assumption",
  "probability_adjusted_input",
]);
/** Fields whose numeric values need a named quantity and basis. */
const METRIC_FIELDS = new Set<Assertion["field"]>([
  "efficacy_result",
  "safety_finding",
  "diagnostic_performance",
  "biomarker_validation",
  "real_world_evidence",
  "transaction_comparable",
  "financing_round",
  "deal_terms",
  "financial_position",
  "valuation_assumption",
  "probability_adjusted_input",
  "clinical_catalyst",
]);
const OFFICIAL_PRIMARY = new Set<EvidenceRecord["evidenceClassification"]>([
  "regulator_confirmed",
  "registry_entry",
]);

const squash = (text: string) =>
  text.normalize("NFC").replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ").trim().toLowerCase();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const NUMBER = /^[-−]?\d+(?:,\d{3})*(?:\.\d+)?$/;

/** Comparable form of an assertion value. */
export function normalizedValue(value: string): string {
  const v = squash(value).replace(/^−/, "-");
  if (NUMBER.test(v)) return String(Number(v.replaceAll(",", "")));
  return v.replace(/^phase\s*([1-4])$/, "phase$1");
}

/** Group key for assertions that describe the same quantity. */
export function assertionKey(
  a: Pick<Assertion, "subject" | "field" | "metric">,
): string {
  return JSON.stringify([
    squash(a.subject),
    a.field,
    a.metric ? squash(a.metric) : "",
  ]);
}

/** True when only one value can hold for this assertion's group. */
export function isSingleValued(
  a: Pick<Assertion, "field" | "metric">,
): boolean {
  return SINGLE_VALUED.has(a.field) ||
    (a.metric !== null && METRIC_FIELDS.has(a.field));
}

/** True when two assertions state the same value in the same unit. */
export function sameClaim(
  a: Pick<Assertion, "value" | "unit">,
  b: Pick<Assertion, "value" | "unit">,
): boolean {
  return normalizedValue(a.value) === normalizedValue(b.value) &&
    (a.unit ?? "").toLowerCase() === (b.unit ?? "").toLowerCase();
}

/** True while a record is inside its freshness window. */
export function isFresh(record: EvidenceRecord, now: number): boolean {
  return now < Date.parse(record.expiresAt) &&
    now >= Date.parse(record.retrievedAt) - 60_000;
}

/** True when a record can take part in review. */
export function isUsable(record: EvidenceRecord, now?: number): boolean {
  return record.verificationStatus !== "quarantined" &&
    !record.flags.includes("benchmark_sample") &&
    record.verificationStatus !== "rejected" &&
    (now === undefined || isFresh(record, now));
}

function sourceOf(record: EvidenceRecord): ResolvedSource | null {
  try {
    return resolveSource(record.canonicalUrl);
  } catch {
    return null;
  }
}

/** Validate a stored record and its content hash. */
export function checkProvenance(
  record: unknown,
  content: string | null,
): EvidenceRecord {
  const parsed = evidenceRecordSchema.safeParse(record);
  const fail = (message: string): never => {
    throw new AcquisitionError("provenance_incomplete", message);
  };
  if (!parsed.success) return fail("Evidence record lacks required provenance");
  const r = parsed.data;
  if (content === null || sha256(content) !== r.contentHash) {
    return fail("Evidence content does not match its hash");
  }
  const source = sourceOf(r);
  if (!source || source.policy.id !== r.sourceId) {
    return fail("Evidence source is not the recorded allowlisted source");
  }
  if (organizationOf(source) !== r.sourceOrganization) {
    return fail("Evidence organization does not match its source");
  }
  const span = Date.parse(r.expiresAt) - Date.parse(r.retrievedAt);
  if (span !== r.freshnessHours * 3_600_000) {
    return fail("Evidence expiry does not match its freshness policy");
  }
  const provider = r.acquisitionMethod === "brightdata_fetch_api";
  if (provider !== (r.acquisitionGap !== null)) {
    return fail("Provider acquisition must record its documented gap");
  }
  if (r.publicationDate !== null && !isCalendarDate(r.publicationDate)) {
    return fail("Evidence publication date is invalid");
  }
  return r;
}

function quarantine(assertion: Assertion, reason: string): Assertion {
  return {
    ...assertion,
    status: "quarantined",
    support: null,
    quarantineReason: reason,
  };
}

const SCALE: Record<string, string> = {
  thousand: "(thousand|k)\\b",
  k: "(thousand|k)\\b",
  million: "(million|mn|mm|m)\\b",
  mm: "(million|mn|mm|m)\\b",
  m: "(million|mn|mm|m)\\b",
  billion: "(billion|bn|b)\\b",
  bn: "(billion|bn|b)\\b",
  b: "(billion|bn|b)\\b",
};
const CURRENCY: Record<string, string> = {
  usd: "(\\$|usd|u\\.s\\. dollars?|dollars?)",
  eur: "(€|eur|euros?)",
  gbp: "(£|gbp|pounds?)",
  chf: "(chf|swiss francs?)",
  jpy: "(¥|jpy|yen)",
};

/** Check that the neighborhood of a value carries the asserted unit. */
function unitStated(unit: string, before: string, after: string): boolean {
  const u = unit.toLowerCase().replace(/_/g, " ");
  const near = `${before.slice(-8)}|${after.slice(0, 24)}`;
  const money =
    /^(usd|eur|gbp|chf|jpy)(?: (thousand|k|million|mm|m|billion|bn|b))?$/
      .exec(u);
  if (u === "usd per share") {
    return new RegExp(CURRENCY.usd).test(near) && /per share/.test(after);
  }
  if (money) {
    if (!new RegExp(CURRENCY[money[1]]).test(near)) return false;
    const scaleWord = /^\s*(thousand|k|million|mn|mm|m|billion|bn|b)\b/.exec(
      after,
    );
    if (!money[2]) return scaleWord === null;
    return new RegExp(`^\\s*${SCALE[money[2]]}`).test(after);
  }
  if (u === "percent" || u === "%") {
    return /^\s*(%|percent|per cent)/.test(after);
  }
  if (u === "fraction" || u === "probability") {
    return !/^\s*(%|percent)/.test(after);
  }
  if (u === "ratio" || u === "x" || u === "multiple") {
    return /^\s*(x\b|×|times)/.test(after) ||
      /ratio|multiple/.test(near + before);
  }
  const word = u.split(/[ /]/)[0].replace(/s$/, "");
  if (word === "participant") {
    return /particip|patient|subject|person/.test(after.slice(0, 40)) ||
      /enrol|particip|patient/.test(before);
  }
  return after.slice(0, 40).includes(word) || before.slice(-40).includes(word);
}

const NEGATED = /\b(not|no|never|neither|without|failed to)\b[^.;,]{0,20}$/;
const FORWARD =
  /\b(expect(s|ed)?|anticipat\w*|estimat\w*|approximately|project(ed|ion)|plan(s|ned)? to|intend\w*|propos(e|ed)|forecast\w*|will (be|receive|pay)|up to|potential(ly)?|could|may be)\b/i;

function mentionsSubject(subject: string, body: string, url?: string): boolean {
  const s = squash(subject);
  const cik = /^cik:0*(\d+)$/.exec(s)?.[1];
  if (cik) {
    return new RegExp(`(^|\\D)0*${cik}(\\D|$)`).test(url ?? "") ||
      new RegExp(`(^|\\D)0*${cik}(\\D|$)`).test(body);
  }
  const pmid = /^pmid:(\d+)$/.exec(s)?.[1];
  const needle = pmid ?? s;
  return new RegExp(`(^|[^a-z0-9])${escape(needle)}($|[^a-z0-9])`).test(body) ||
    (url !== undefined && squash(decodeURIComponent(url)).replace(/[-_]/g, " ")
      .includes(s.replace(/[-_]/g, " ")));
}

/**
 * Build an assertion supplied by an agent. Its quote must appear in the
 * content and bind the value, unit, subject and field, or it is quarantined.
 */
export function groundAssertion(
  input: AssertionInput,
  content: string,
  canonicalUrl?: string,
): Assertion {
  const checked = assertionSchema.safeParse(makeAssertion(input));
  if (!checked.success) {
    throw new AcquisitionError("invalid_request", "Assertion is malformed");
  }
  const a = checked.data;
  const no = (reason: string) => quarantine(a, reason);
  const body = squash(readableContent(content));
  const quote = squash(a.quote);
  const value = squash(a.value);
  const numeric = NUMBER.test(value);
  const estimate = a.kind === "estimate" || a.kind === "scenario";

  if (quote.length < 12 || !quote.includes(" ")) {
    return no("Quote is too short to support an assertion");
  }
  if (!body.includes(quote)) {
    return no("Quote does not appear in the source content");
  }
  if (
    detectPromptInjection(
      [a.subject, a.value, a.quote, a.context, a.metric].join("\n"),
    )
  ) return no("Assertion contains instruction-like text");
  if (!mentionsSubject(a.subject, body, canonicalUrl)) {
    return no("Subject does not appear in the source");
  }
  if (!FIELD_CUES[a.field].test(a.quote)) {
    return no("Quote does not describe the asserted field");
  }
  if (ESTIMATE_FIELDS.has(a.field) && !estimate) {
    return no("Valuation inputs must be labeled as estimates or scenarios");
  }
  if (estimate && !a.attribution) {
    return no("Estimates and scenarios need an author and a basis");
  }
  if (!numeric && /^[-−(]?[$€£¥]?\s?\d/.test(value) && !isCalendarDate(value)) {
    if (!(a.field === "public_filing" || /^\d{1,2}-[a-z]/.test(value))) {
      return no("Numeric values must be a plain number with a separate unit");
    }
  }
  if (numeric && !a.unit) return no("Numeric assertion has no unit");
  if (numeric && METRIC_FIELDS.has(a.field) && !a.metric) {
    return no("Numeric assertion does not name its metric and basis");
  }
  const unit = (a.unit ?? "").toLowerCase();
  const n = Number(value.replaceAll(",", "").replace("−", "-"));
  if (a.field === "probability_adjusted_input") {
    const ok = (unit === "probability" && n >= 0 && n <= 1) ||
      (unit === "percent" && n >= 0 && n <= 100);
    if (!numeric || !ok) {
      return no("Probability inputs must be a 0-1 probability or a percent");
    }
  }
  if (
    a.kind === "observed_fact" && numeric && FORWARD.test(a.quote)
  ) return no("Forward-looking or approximate values are estimates");
  if (a.kind === "observed_fact" && a.field === "clinical_catalyst") {
    return no("Future catalysts are estimates or scenarios");
  }
  if (estimate && ESTIMATE_FIELDS.has(a.field)) return a;

  const target = numeric
    ? escape(value.replaceAll(",", "").replace("−", "-")).replace(
      /^-/,
      "[-−(]",
    )
    : escape(value);
  const hay = numeric ? quote.replace(/(\d),(?=\d{3})/g, "$1") : quote;
  const pattern = numeric
    ? new RegExp(`(?<![\\d.a-z\\-−(])${target}(?![\\d]|\\.\\d)`, "g")
    : new RegExp(`(?<![a-z0-9])${target}(?![a-z0-9])`, "g");
  const hits = [...hay.matchAll(pattern)];
  if (!hits.length) return no("Quote does not state the asserted value");
  const fitting = hits.filter((h) => {
    const before = hay.slice(0, h.index);
    const after = hay.slice(h.index + h[0].length);
    if (numeric) return unitStated(a.unit ?? "", before, after);
    return NEGATED.test(value) || !NEGATED.test(before.slice(-40)) ||
      /^(no|not|failed)/.test(value);
  });
  if (!fitting.length) {
    return no(
      numeric
        ? "Quote does not state the asserted unit"
        : "Quote negates the asserted value",
    );
  }
  return a;
}

/** Replace assertions and recompute the record status. */
export function withAssertions(
  record: EvidenceRecord,
  assertions: Assertion[],
  conflictingEvidence = record.conflictingEvidence,
): EvidenceRecord {
  const verified = record.reviewedBy !== null &&
    assertions.some((a) => a.status === "verified");
  return {
    ...record,
    assertions,
    conflictingEvidence,
    verificationStatus: !isUsable(record)
      ? record.verificationStatus
      : verified
      ? "verified"
      : assertions.some((a) => a.status === "corroborated")
      ? "corroborated"
      : "unverified",
  };
}

/** Attach grounded agent assertions to a usable record. */
export function attachAssertions(
  record: EvidenceRecord,
  content: string,
  inputs: readonly AssertionInput[],
  now?: number,
): EvidenceRecord {
  checkProvenance(record, content);
  if (!isUsable(record, now)) {
    throw new AcquisitionError(
      "promotion_denied",
      "Expired, quarantined or rejected records cannot take assertions",
    );
  }
  const known = new Set(record.assertions.map((a) => a.id));
  const added: Assertion[] = [];
  for (const input of inputs) {
    const a = groundAssertion(input, content, record.canonicalUrl);
    if (known.has(a.id)) continue;
    known.add(a.id);
    added.push(a);
  }
  if (record.assertions.length + added.length > 200) {
    throw new AcquisitionError(
      "invalid_request",
      "Record already holds the maximum number of assertions",
    );
  }
  return evidenceRecordSchema.parse(
    withAssertions(record, [...record.assertions, ...added]),
  );
}

const ref = (r: EvidenceRecord, a: Assertion) => `${r.id}:${a.id}`;

interface Member {
  record: EvidenceRecord;
  assertion: Assertion;
  family: string;
}

const open = (a: Assertion) =>
  a.status === "unverified" || a.status === "corroborated" ||
  a.status === "verified";

/**
 * Cross-check assertions across records. Agreement from a different upstream
 * publisher corroborates. Disagreement from any usable record quarantines
 * every side, and an unresolved conflict keeps quarantining new members.
 */
export function reconcile(
  records: readonly EvidenceRecord[],
  now?: number,
): EvidenceRecord[] {
  const groups = new Map<string, Member[]>();
  const families = new Map<string, string>();
  for (const record of records) {
    const source = sourceOf(record);
    if (!source || !isUsable(record, now)) continue;
    const family = originFamily(source);
    families.set(record.id, family);
    for (const a of record.assertions) {
      if (a.kind !== "observed_fact") continue;
      const conflicted = a.status === "quarantined" && a.conflictsWith.length;
      if (!open(a) && !conflicted) continue;
      const key = assertionKey(a);
      const list = groups.get(key) ?? [];
      list.push({ record, assertion: a, family });
      groups.set(key, list);
    }
  }
  const phases = new Map<string, Map<string, string[]>>();
  for (const [key, members] of groups) {
    if (members[0].assertion.field !== "trial_phase") continue;
    const byRecord = new Map<string, string[]>();
    for (const m of members) {
      byRecord.set(
        m.record.id,
        [
          ...(byRecord.get(m.record.id) ?? []),
          normalizedValue(m.assertion.value),
        ].sort(),
      );
    }
    phases.set(key, byRecord);
  }

  return records.map((record) => {
    if (!families.has(record.id)) return record;
    const conflicts = new Set<string>();
    const assertions = record.assertions.map((a): Assertion => {
      const conflicted = a.status === "quarantined" &&
        a.conflictsWith.length > 0;
      if (a.kind !== "observed_fact" || (!open(a) && !conflicted)) return a;
      const key = assertionKey(a);
      const family = families.get(record.id);
      const peers = (groups.get(key) ?? []).filter((m) =>
        !(m.record.id === record.id && m.assertion.id === a.id)
      );
      const phaseSets = phases.get(key);
      const disagreeing = peers.filter((m) => {
        if (phaseSets) {
          return phaseSets.get(record.id)?.join("|") !==
            phaseSets.get(m.record.id)?.join("|");
        }
        if (!isSingleValued(a)) return false;
        if (
          a.field === "publication_date" &&
          m.record.evidenceClassification !== record.evidenceClassification
        ) return false;
        return !sameClaim(a, m.assertion);
      });
      if (disagreeing.length) {
        for (const m of disagreeing) {
          if (m.record.id !== record.id) conflicts.add(m.record.id);
        }
        return {
          ...quarantine(a, "Other evidence reports a different value"),
          corroboratedBy: [],
          conflictsWith: [
            ...new Set(disagreeing.map((m) => ref(m.record, m.assertion))),
          ].slice(0, 50),
        };
      }
      const agreeing = peers.filter((m) =>
        m.record.id !== record.id && m.family !== family &&
        m.record.contentHash !== record.contentHash &&
        sameClaim(a, m.assertion)
      );
      const corroboratedBy = agreeing.map((m) => ref(m.record, m.assertion))
        .slice(0, 50);
      const base = {
        ...a,
        corroboratedBy,
        conflictsWith: [],
        quarantineReason: null,
      };
      if (
        a.status === "verified" &&
        (corroboratedBy.length > 0 || a.support === "official_primary")
      ) return base;
      return {
        ...base,
        support: null,
        status: corroboratedBy.length ? "corroborated" : "unverified",
      };
    });
    return withAssertions(record, assertions, [...conflicts].slice(0, 200));
  });
}

/**
 * Whether an assertion is a structured fact read directly from an official
 * registry or regulator API, which a reviewer may verify without a second
 * publisher because no independent publisher of that record exists.
 */
export function isOfficialPrimary(r: EvidenceRecord, a: Assertion): boolean {
  if (a.field === "efficacy_result" || a.field === "safety_finding") {
    return false;
  }
  return r.acquisitionMethod === "official_api" && a.origin === "structured" &&
    OFFICIAL_PRIMARY.has(r.evidenceClassification) &&
    r.flags.every((f) => f !== "content_truncated");
}

function assertReviewer(record: EvidenceRecord, reviewer: string): string {
  const name = reviewer.trim();
  if (!name || name === record.agentId) {
    throw new AcquisitionError(
      "promotion_denied",
      "A reviewer other than the acquiring agent is required",
    );
  }
  return name;
}

/**
 * Promote a record into validated output. Requires complete provenance, fresh
 * content, a named reviewer and supported observed facts.
 */
export function promoteRecord(
  record: EvidenceRecord,
  content: string | null,
  reviewer: string,
  assertionIds: readonly string[],
  now: number,
  reviewerPublicationDate?: string,
  allowOfficialPrimary = false,
): EvidenceRecord {
  checkProvenance(record, content);
  const name = assertReviewer(record, reviewer);
  if (!isFresh(record, now)) {
    throw new AcquisitionError(
      "promotion_denied",
      "Expired evidence cannot be verified",
    );
  }
  if (!isUsable(record)) {
    throw new AcquisitionError(
      "promotion_denied",
      "Quarantined or rejected evidence cannot be verified",
    );
  }
  const publicationDate = record.publicationDate ?? reviewerPublicationDate ??
    null;
  if (
    publicationDate === null || !isCalendarDate(publicationDate) ||
    Date.parse(publicationDate) > now + 86_400_000
  ) {
    throw new AcquisitionError(
      "provenance_incomplete",
      "A valid publication date is required before verification",
    );
  }
  if (assertionIds.length === 0) {
    throw new AcquisitionError(
      "promotion_denied",
      "No assertions were selected",
    );
  }
  for (const id of assertionIds) {
    const a = record.assertions.find((x) => x.id === id);
    if (
      !a || a.kind !== "observed_fact" ||
      !mayPromote(record, a, allowOfficialPrimary)
    ) {
      throw new AcquisitionError(
        "promotion_denied",
        "Only corroborated observed facts can be verified",
      );
    }
  }
  return evidenceRecordSchema.parse({
    ...record,
    publicationDate,
    flags: record.publicationDate === null
      ? [...record.flags, "publication_date_from_reviewer"].slice(0, 20)
      : record.flags,
    verificationStatus: "verified",
    reviewedBy: name,
    reviewedAt: new Date(now).toISOString(),
    assertions: record.assertions.map((a) =>
      assertionIds.includes(a.id)
        ? {
          ...a,
          status: "verified",
          support: a.corroboratedBy.length ? "independent" : "official_primary",
        }
        : a
    ),
  });
}

function mayPromote(
  r: EvidenceRecord,
  a: Assertion,
  allowOfficialPrimary: boolean,
): boolean {
  if (a.status === "corroborated" && a.corroboratedBy.length > 0) return true;
  return allowOfficialPrimary && a.status === "unverified" &&
    isOfficialPrimary(r, a);
}

/** Reject assertions, or a whole record when no ids are given. */
export function rejectEvidence(
  record: EvidenceRecord,
  reviewer: string,
  reason: string,
  assertionIds: readonly string[],
  now: number,
): EvidenceRecord {
  const name = assertReviewer(record, reviewer);
  if (reason.trim().length < 12) {
    throw new AcquisitionError(
      "invalid_request",
      "A rejection reason is required",
    );
  }
  const missing = assertionIds.filter((id) =>
    !record.assertions.some((a) => a.id === id)
  );
  if (missing.length) {
    throw new AcquisitionError("invalid_request", "Unknown assertion");
  }
  const all = assertionIds.length === 0;
  const assertions = record.assertions.map((a): Assertion =>
    all || assertionIds.includes(a.id)
      ? {
        ...a,
        status: "rejected",
        support: null,
        corroboratedBy: [],
        quarantineReason: reason.trim().slice(0, 300),
      }
      : a
  );
  const stamp = {
    ...record,
    reviewedBy: name,
    reviewedAt: new Date(now).toISOString(),
  };
  return evidenceRecordSchema.parse(
    all
      ? {
        ...stamp,
        assertions,
        verificationStatus: "rejected",
        conflictingEvidence: [],
      }
      : withAssertions(stamp, assertions),
  );
}

export interface ValidatedFact {
  recordId: string;
  canonicalUrl: string;
  classification: EvidenceRecord["evidenceClassification"];
  publicationDate: string;
  retrievedAt: string;
  expiresAt: string;
  reviewedBy: string;
  assertion: Assertion;
}

/** The only path that releases facts for validated research outputs. */
export function validatedFacts(
  records: readonly EvidenceRecord[],
  now: number,
): ValidatedFact[] {
  return reconcile(records, now).flatMap((record) => {
    const { reviewedBy, publicationDate } = record;
    if (
      record.verificationStatus !== "verified" || !reviewedBy ||
      !publicationDate || !isFresh(record, now)
    ) return [];
    return record.assertions
      .filter((a) =>
        a.status === "verified" && a.kind === "observed_fact" &&
        a.support !== null
      )
      .map((assertion) => ({
        recordId: record.id,
        canonicalUrl: record.canonicalUrl,
        classification: record.evidenceClassification,
        publicationDate,
        retrievedAt: record.retrievedAt,
        expiresAt: record.expiresAt,
        reviewedBy,
        assertion,
      }));
  });
}

export interface FieldCoverage {
  observed: Partial<Record<Assertion["field"], ValidatedFact[]>>;
  estimates: {
    recordId: string;
    canonicalUrl: string;
    assertion: Assertion;
  }[];
  missing: Assertion["field"][];
}

/** Summarize coverage for one domain. Missing fields stay missing. */
export function fieldCoverage(
  domain: Assertion["domain"],
  records: readonly EvidenceRecord[],
  now: number,
  subject?: string,
): FieldCoverage {
  const fields: readonly Assertion["field"][] = domain === "clinical"
    ? CLINICAL_FIELDS
    : INVESTMENT_FIELDS;
  const about = (a: Assertion) =>
    a.domain === domain && (!subject || squash(a.subject) === squash(subject));
  const observed: FieldCoverage["observed"] = {};
  for (const fact of validatedFacts(records, now)) {
    if (!about(fact.assertion)) continue;
    (observed[fact.assertion.field] ??= []).push(fact);
  }
  const estimates = records.filter((r) => isUsable(r, now)).flatMap((r) =>
    r.assertions
      .filter((a) =>
        about(a) && (a.kind === "estimate" || a.kind === "scenario") && open(a)
      )
      .map((assertion) => ({
        recordId: r.id,
        canonicalUrl: r.canonicalUrl,
        assertion,
      }))
  );
  return { observed, estimates, missing: fields.filter((f) => !observed[f]) };
}

/** Records whose review state differs from the snapshot they came from. */
export function changedRecords(
  before: readonly EvidenceRecord[],
  after: readonly EvidenceRecord[],
): EvidenceRecord[] {
  const prior = new Map(before.map((r) => [r.id, JSON.stringify(r)]));
  return after.filter((r) => prior.get(r.id) !== JSON.stringify(r));
}

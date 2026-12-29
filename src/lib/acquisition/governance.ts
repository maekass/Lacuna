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
import { type AssertionInput, makeAssertion } from "./extraction";
import { sha256 } from "./security";
import { sourceById } from "./sources";

const SINGLE_VALUED = new Set<Assertion["field"]>([
  "enrollment",
  "trial_status",
  "publication_date",
]);
const ESTIMATE_FIELDS = new Set<Assertion["field"]>([
  "valuation_assumption",
  "probability_adjusted_input",
]);
const PRIMARY = new Set(["regulator", "registry", "government", "filing"]);

const squash = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();

/** True while a record is inside its freshness window. */
export function isFresh(record: EvidenceRecord, now: number): boolean {
  return now < Date.parse(record.expiresAt) &&
    now >= Date.parse(record.retrievedAt) - 60_000;
}

/** Validate a stored record and its content hash. */
export function checkProvenance(
  record: unknown,
  content: string | null,
): EvidenceRecord {
  const parsed = evidenceRecordSchema.safeParse(record);
  if (!parsed.success) {
    throw new AcquisitionError(
      "provenance_incomplete",
      "Evidence record lacks required provenance",
    );
  }
  if (content === null || sha256(content) !== parsed.data.contentHash) {
    throw new AcquisitionError(
      "provenance_incomplete",
      "Evidence content does not match its hash",
    );
  }
  return parsed.data;
}

function quarantine(assertion: Assertion, reason: string): Assertion {
  return { ...assertion, status: "quarantined", quarantineReason: reason };
}

function normalizedValue(assertion: Assertion): string {
  return squash(assertion.value).replaceAll(",", "");
}

/**
 * Build an assertion supplied by an agent. The quote must appear in the
 * content and must contain the asserted value, or the assertion is quarantined.
 */
export function groundAssertion(
  input: AssertionInput,
  content: string,
): Assertion {
  const assertion = makeAssertion(input);
  const checked = assertionSchema.safeParse(assertion);
  if (!checked.success) {
    throw new AcquisitionError("invalid_request", "Assertion is malformed");
  }
  const body = squash(content);
  const quote = squash(assertion.quote);
  if (
    ESTIMATE_FIELDS.has(assertion.field) && assertion.kind !== "observed_fact"
  ) {
    // Scenario and estimate values may be analyst-supplied; they never verify.
    return body.includes(quote)
      ? assertion
      : quarantine(assertion, "Quote does not appear in the source content");
  }
  if (!body.includes(quote)) {
    return quarantine(assertion, "Quote does not appear in the source content");
  }
  const target = normalizedValue(assertion).replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&",
  );
  const bounded = new RegExp(`(^|[^a-z0-9.])${target}($|[^a-z0-9]|\\.(?!\\d))`);
  if (!bounded.test(quote.replaceAll(",", ""))) {
    return quarantine(assertion, "Quote does not state the asserted value");
  }
  if (ESTIMATE_FIELDS.has(assertion.field)) {
    return quarantine(
      assertion,
      "Valuation inputs must be labeled as estimates or scenarios",
    );
  }
  if (
    assertion.domain === "investment" && /^[\d.,$%]+$/.test(assertion.value) &&
    !assertion.unit
  ) {
    return quarantine(assertion, "Numeric financial assertion has no unit");
  }
  return assertion;
}

/** Attach grounded agent assertions to an unverified record. */
export function attachAssertions(
  record: EvidenceRecord,
  content: string,
  inputs: readonly AssertionInput[],
): EvidenceRecord {
  checkProvenance(record, content);
  if (
    record.verificationStatus === "verified" ||
    record.verificationStatus === "rejected"
  ) {
    throw new AcquisitionError(
      "promotion_denied",
      "Closed records cannot take new assertions",
    );
  }
  const added = inputs.map((input) => groundAssertion(input, content));
  const known = new Set(record.assertions.map((a) => a.id));
  const fresh = added.filter((a) => !known.has(a.id) && known.add(a.id));
  return evidenceRecordSchema.parse({
    ...record,
    verificationStatus: record.verificationStatus === "quarantined"
      ? "quarantined"
      : "unverified",
    assertions: [...record.assertions, ...fresh],
  });
}

function independent(a: EvidenceRecord, b: EvidenceRecord): boolean {
  if (a.id === b.id || a.canonicalUrl === b.canonicalUrl) return false;
  return a.sourceId !== b.sourceId ||
    a.acquisitionMethod !== b.acquisitionMethod;
}

function isPrimary(record: EvidenceRecord): boolean {
  const authority = sourceById(record.sourceId)?.authority;
  return authority !== undefined && PRIMARY.has(authority);
}

/**
 * Cross-check assertions across records. Agreement between independent sources
 * marks assertions corroborated; disagreement quarantines every side.
 */
export function reconcile(
  records: readonly EvidenceRecord[],
  now?: number,
): EvidenceRecord[] {
  const eligible = (record: EvidenceRecord) =>
    now === undefined || isFresh(record, now);
  const groups = new Map<
    string,
    { record: EvidenceRecord; assertion: Assertion }[]
  >();
  for (const record of records) {
    if (!eligible(record)) continue;
    if (
      record.verificationStatus === "quarantined" ||
      record.verificationStatus === "rejected"
    ) continue;
    for (const assertion of record.assertions) {
      if (
        assertion.status === "quarantined" || assertion.status === "rejected"
      ) continue;
      if (assertion.kind !== "observed_fact") continue;
      const key = `${squash(assertion.subject)}|${assertion.field}`;
      groups.set(key, [...(groups.get(key) ?? []), { record, assertion }]);
    }
  }
  return records.map((record) => {
    if (
      !eligible(record) ||
      record.verificationStatus === "quarantined" ||
      record.verificationStatus === "rejected"
    ) return record;
    const conflicts = new Set(record.conflictingEvidence);
    const assertions = record.assertions.map((assertion): Assertion => {
      if (
        assertion.status !== "unverified" &&
        assertion.status !== "corroborated" && assertion.status !== "verified"
      ) return assertion;
      if (assertion.kind !== "observed_fact") return assertion;
      const peers =
        (groups.get(`${squash(assertion.subject)}|${assertion.field}`) ?? [])
          .filter((peer) => independent(record, peer.record));
      const value = normalizedValue(assertion);
      if (SINGLE_VALUED.has(assertion.field)) {
        const all = peers.filter((p) =>
          normalizedValue(p.assertion) !== value &&
          (assertion.field !== "publication_date" ||
            p.record.evidenceClassification === record.evidenceClassification)
        );
        if (all.length) {
          for (const p of all) conflicts.add(p.record.id);
          return {
            ...quarantine(
              assertion,
              "Independent evidence reports a different value",
            ),
            conflictsWith: [
              ...new Set(all.map((p) => `${p.record.id}:${p.assertion.id}`)),
            ].slice(0, 50),
          };
        }
      }
      if (assertion.status === "verified") return assertion;
      const agreeing = peers.filter((p) =>
        normalizedValue(p.assertion) === value &&
        p.assertion.unit === assertion.unit &&
        (isPrimary(record) || isPrimary(p.record))
      );
      return {
        ...assertion,
        status: agreeing.length ? "corroborated" : "unverified",
      };
    });
    const anyCorroborated = assertions.some((a) => a.status === "corroborated");
    return {
      ...record,
      assertions,
      conflictingEvidence: [...conflicts].slice(0, 200),
      verificationStatus: record.verificationStatus === "verified" &&
          assertions.some((a) => a.status === "verified")
        ? "verified"
        : anyCorroborated
        ? "corroborated"
        : "unverified",
    };
  });
}

/**
 * Promote a record into validated output. Requires complete provenance, fresh
 * content, a named reviewer and independently corroborated observed facts.
 */
export function promoteRecord(
  record: EvidenceRecord,
  content: string | null,
  reviewer: string,
  assertionIds: readonly string[],
  now: number,
  reviewerPublicationDate?: string,
): EvidenceRecord {
  checkProvenance(record, content);
  if (!reviewer.trim()) {
    throw new AcquisitionError("promotion_denied", "A reviewer is required");
  }
  if (!isFresh(record, now)) {
    throw new AcquisitionError(
      "promotion_denied",
      "Expired evidence cannot be verified",
    );
  }
  if (
    record.verificationStatus === "quarantined" ||
    record.verificationStatus === "rejected"
  ) {
    throw new AcquisitionError(
      "promotion_denied",
      "Quarantined or rejected evidence cannot be verified",
    );
  }
  const publicationDate = record.publicationDate ?? reviewerPublicationDate ??
    null;
  if (
    publicationDate === null ||
    !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(publicationDate)
  ) {
    throw new AcquisitionError(
      "provenance_incomplete",
      "Publication date is required before verification",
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
    if (!a || a.status !== "corroborated" || a.kind !== "observed_fact") {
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
      ? [...record.flags, "publication_date_from_reviewer"].slice(-20)
      : record.flags,
    verificationStatus: "verified",
    reviewedBy: reviewer.trim(),
    assertions: record.assertions.map((
      a,
    ) => (assertionIds.includes(a.id) ? { ...a, status: "verified" } : a)),
  });
}

export interface ValidatedFact {
  recordId: string;
  canonicalUrl: string;
  classification: EvidenceRecord["evidenceClassification"];
  assertion: Assertion;
}

/** The only path that releases facts for validated research outputs. */
export function validatedFacts(
  records: readonly EvidenceRecord[],
  now: number,
): ValidatedFact[] {
  return records.flatMap((record) => {
    if (
      record.verificationStatus !== "verified" || !record.reviewedBy ||
      !isFresh(record, now)
    ) return [];
    return record.assertions
      .filter((a) => a.status === "verified" && a.kind === "observed_fact")
      .map((assertion) => ({
        recordId: record.id,
        canonicalUrl: record.canonicalUrl,
        classification: record.evidenceClassification,
        assertion,
      }));
  });
}

export interface FieldCoverage {
  observed: Partial<Record<Assertion["field"], ValidatedFact[]>>;
  estimates: Assertion[];
  missing: Assertion["field"][];
}

/** Summarize coverage for one domain. Missing fields stay missing. */
export function fieldCoverage(
  domain: Assertion["domain"],
  records: readonly EvidenceRecord[],
  now: number,
): FieldCoverage {
  const fields: readonly Assertion["field"][] = domain === "clinical"
    ? CLINICAL_FIELDS
    : INVESTMENT_FIELDS;
  const observed: FieldCoverage["observed"] = {};
  for (const fact of validatedFacts(records, now)) {
    if (fact.assertion.domain !== domain) continue;
    (observed[fact.assertion.field] ??= []).push(fact);
  }
  const estimates = records.filter((r) => isFresh(r, now)).flatMap((r) =>
    r.assertions
  ).filter((a) =>
    a.domain === domain && a.kind !== "observed_fact" &&
    a.status !== "quarantined" && a.status !== "rejected"
  );
  return { observed, estimates, missing: fields.filter((f) => !observed[f]) };
}

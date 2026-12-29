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
  "trial_id",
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
  "tariff_exposure",
]);
/** Fields where a named metric identifies exactly one value. */
const ONE_PER_METRIC = new Set<Assertion["field"]>([
  ...METRIC_FIELDS,
  "regulatory_milestone",
  "healthcare_ma",
  "public_filing",
  "intellectual_property",
  "reimbursement_development",
  "commercialization_risk",
]);
const OFFICIAL_PRIMARY = new Set<EvidenceRecord["evidenceClassification"]>([
  "regulator_confirmed",
  "registry_entry",
]);
/** Classifications too weak to corroborate another source. */
const UNCORROBORATING = new Set<EvidenceRecord["evidenceClassification"]>([
  "spontaneous_report",
  "literature_unclassified",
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
    (a.metric !== null && ONE_PER_METRIC.has(a.field));
}

const SCALE_FACTOR: Record<string, number> = {
  thousand: 1e3,
  k: 1e3,
  million: 1e6,
  mm: 1e6,
  m: 1e6,
  billion: 1e9,
  bn: 1e9,
  b: 1e9,
};
const MONEY_UNIT =
  /^(usd|eur|gbp|chf|jpy)(?: (thousand|k|million|mm|m|billion|bn|b))?$/;
const unitKey = (unit: string | null) =>
  (unit ?? "").toLowerCase().replace(/_/g, " ").trim();

/** Unit family in which two values can be compared. */
function unitFamily(unit: string | null): string {
  const u = unitKey(unit);
  const money = MONEY_UNIT.exec(u);
  if (money) return money[1];
  if (u === "%" || u === "percentage") return "percent";
  if (/^(participants?|patients?|subjects?|people|persons?|women)$/.test(u)) {
    return "participants";
  }
  return u;
}

/** Whether two values are measured in a comparable unit. */
export function comparableUnits(a: string | null, b: string | null): boolean {
  return unitFamily(a) === unitFamily(b);
}

function comparable(a: Pick<Assertion, "value" | "unit">): string {
  const v = normalizedValue(a.value);
  const money = MONEY_UNIT.exec(unitKey(a.unit));
  if (money && NUMBER.test(v)) {
    return String(
      Number((Number(v) * (SCALE_FACTOR[money[2] ?? ""] ?? 1)).toPrecision(12)),
    );
  }
  return v;
}

/** True when two assertions state the same value in the same unit. */
export function sameClaim(
  a: Pick<Assertion, "value" | "unit">,
  b: Pick<Assertion, "value" | "unit">,
): boolean {
  return comparableUnits(a.unit, b.unit) && comparable(a) === comparable(b);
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
    verifiedBy: null,
    quarantineReason: reason,
  };
}

const SCALE_WORD = "thousand|k|million|mn|mm|m|billion|bn|b";
const SCALE: Record<number, string> = {
  1e3: "thousand|k",
  1e6: "million|mn|mm|m",
  1e9: "billion|bn|b",
};
const CURRENCY: Record<string, string> = {
  usd: "us\\$|\\$|usd|u\\.s\\. dollars?|dollars?",
  eur: "€|eur|euros?",
  gbp: "£|gbp|pounds?",
  chf: "chf|swiss francs?",
  jpy: "¥|jpy|yen",
};
const ANY_PREFIX = "(?:us\\$|[$€£¥]|usd|eur|gbp|chf|jpy)";

const wordIn = (word: string, text: string) =>
  new RegExp(`(^|[^a-z0-9])${escape(word)}(s|es)?($|[^a-z0-9])`).test(text);

/** Check that the text touching a value carries the asserted unit. */
function unitStated(unit: string, before: string, after: string): boolean {
  const u = unitKey(unit);
  if (u === "usd per share" || u === "usd/shares" || u === "usd/share") {
    return new RegExp(`(${CURRENCY.usd})\\s*\\)?\\s*$`).test(before) &&
      /^\)?\s*(in cash )?per (share|ordinary share)/.test(after);
  }
  const money = MONEY_UNIT.exec(u);
  if (money) {
    const cur = CURRENCY[money[1]];
    const factor = SCALE_FACTOR[money[2] ?? ""] ?? 1;
    const prefix = new RegExp(`(^|[^a-z])(${cur})\\s*\\(?\\s*[-−]?$`).test(
      before,
    );
    const scale = new RegExp(`^\\)?\\s*(${SCALE_WORD})\\b`).exec(after);
    if (factor === 1 ? scale : !scale) return false;
    if (scale && !new RegExp(`^(${SCALE[factor]})$`).test(scale[1])) {
      return false;
    }
    if (prefix) {
      // A Canadian or Australian dollar sign names another currency.
      return money[1] !== "usd" || !/(\b(c|a|au|cad|aud|hk|nz|s|sg)\$)/.test(
        before.slice(-6),
      );
    }
    const rest = after.slice(scale?.[0].length ?? 0);
    return new RegExp(`^\\)?\\s*(${cur})\\b`).test(rest);
  }
  if (new RegExp(`(^|[^a-z])${ANY_PREFIX}\\s*\\(?\\s*[-−]?$`).test(before)) {
    return false;
  }
  if (u === "percent" || u === "%" || u === "percentage") {
    return /^\s*(%|percent|per cent)/.test(after);
  }
  if (/^\s*(%|percent)/.test(after)) return false;
  if (u === "fraction" || u === "probability") {
    return /(probab|likelihood|chance|odds|fraction|sensitivity|specificity|auc|coefficient|share of)/
      .test(before.slice(-60) + after.slice(0, 30));
  }
  if (u === "ratio" || u === "x" || u === "multiple") {
    return /^\s*(x\b|×|times|to\b)/.test(after) ||
      /(ratio|multiple)\b/.test(before.slice(-40) + after.slice(0, 20));
  }
  if (u === "p value") return /\bp(\s*value)?\s*[=:of ]*\s*$/.test(before);
  if (/^(hazard ratio|odds ratio|relative risk)/.test(u)) {
    const name = u.replace(/ \(.*$/, "");
    const abbr = name.split(" ").map((w) => w[0]).join("");
    return before.slice(-50).includes(name) ||
      wordIn(abbr, before.slice(-20));
  }
  const word = u.split(/[ /]/)[0].replace(/s$/, "");
  if (["participant", "patient", "subject", "people"].includes(word)) {
    return /particip|patient|subject|person|people|women/.test(
      after.slice(0, 40),
    ) || /enrol|particip|patient|subject|randomi/.test(before.slice(-80));
  }
  return wordIn(word, after.slice(0, 40)) ||
    (word.length > 2 && wordIn(word, before.slice(-40)));
}

const NEGATION =
  /\b(not|no|never|neither|nor|without|none|cannot|failed to|didn['’]?t|wasn['’]?t|isn['’]?t|denied|refused|lack(s|ed)?|ineligible|withdr[ae]wn?|withdrew|declined|awaiting|missed|fell short|revoked|rescinded)\b/;
const NEGATION_AFTER =
  /^[^.;,]{0,40}\b(was|were|is|are|has|have|had|did|does|will|could)\s+(not|never)\b|^[^.;,]{0,30}\b(wasn't|weren't|isn't|hasn't|didn't|failed|denied|rejected)\b/;
const FORWARD =
  /\b(expect(s|ed|ing)?|anticipat\w*|estimat\w*|approximat\w*|project(ed|ion)|plan(s|ned|ning)? to|intend\w*|propos(e|ed)|forecast\w*|will (be|receive|pay|acquire|launch|report|enroll|recruit|randomi[sz]e|include|evaluate|assess|study)|designed to (enroll|recruit)|(randomi[sz]e|enroll|enrol|recruit)\w* target|target(ed)? enrol\w*|would (receive|be|have)|eligible (for|to receive)|guidance of|issued guidance|outlook|up to|potential(ly)?|could|may (be|receive|file)|pending|subject to|in talks|rumou?r|reportedly|rumored|if approved|on track to|aims? to|seeks? to|hopes? to|in the (second|third|fourth) half of 20)\b/i;

/** The clause on each side of a value. */
function clauseBefore(text: string): string {
  return text.split(/[.;,]\s|\s(?:and|but|while|whereas)\s/).at(-1) ?? "";
}
function clauseAfter(text: string): string {
  return text.split(/[.;,](?:\s|$)|\s(?:and|but|while|whereas)\s/)[0] ?? "";
}

function hasTerm(term: string, text: string): boolean {
  return new RegExp(`(^|[^a-z0-9])${escape(term)}($|[^a-z0-9])`).test(text);
}

/** Whether the record itself is about this subject. */
function recordSubject(subject: string, url?: string): boolean {
  if (!url) return false;
  const s = squash(subject);
  let source: ResolvedSource;
  try {
    source = resolveSource(url);
  } catch {
    return false;
  }
  const path = decodeURIComponent(new URL(url).pathname).toLowerCase();
  const cik = /^cik:0*(\d+)$/.exec(s)?.[1];
  if (cik) {
    return source.policy.authority === "filing" &&
      new RegExp(`/(cik)?0*${cik}(\\.json|/|$)`).test(path);
  }
  if (/^nct\d{8}$/.test(s)) {
    return source.policy.id.startsWith("clinicaltrials-") &&
      path.endsWith(`/${s}`);
  }
  const pmid = /^pmid:(\d+)$/.exec(s)?.[1];
  if (pmid) {
    return source.policy.authority === "literature" &&
      (new URL(url).searchParams.get("id") === pmid || path === `/${pmid}/`);
  }
  const org = squash(organizationOf(source)).replace(/ \(.*\)$/, "");
  return source.policy.authority === "company" && org === s;
}

function mentionsSubject(subject: string, body: string): boolean {
  const s = squash(subject);
  const id = /^(cik|pmid):0*(\d+)$/.exec(s)?.[2];
  return id ? new RegExp(`(^|\\D)0*${id}(\\D|$)`).test(body) : hasTerm(s, body);
}

/** The sentence of the body surrounding the value. */
function surrounding(body: string, at: number, end: number) {
  const head = body.slice(Math.max(0, at - 400), at);
  const tail = body.slice(end, end + 400);
  return {
    before: head.split(/[.!?]\s(?=[a-z])/).at(-1) ?? "",
    after: tail.split(/[.!?](?:\s|$)/)[0] ?? "",
  };
}

/** Bind the value to the subject within its own sentence. */
function boundToSubject(
  subject: string,
  sentence: { before: string; after: string },
  own: boolean,
): boolean {
  const s = squash(subject);
  const whole = `${sentence.before} ${sentence.after}`;
  if (/^nct\d{8}$/.test(s)) {
    const ids: string[] = whole.match(/\bnct\d{8}\b/g) ?? [];
    if (ids.length && !ids.includes(s)) return false;
  }
  if (own) return true;
  const prior = sentence.before.lastIndexOf(s);
  if (prior >= 0 && hasTerm(s, sentence.before)) {
    // Another trial named closer to the value takes precedence.
    return !/\bnct\d{8}\b/.test(sentence.before.slice(prior + s.length));
  }
  const next = sentence.after.indexOf(s);
  if (next < 0 || !hasTerm(s, sentence.after)) return false;
  const between = sentence.after.slice(0, next);
  return between.length <= 80 && !/[,;(]|\bnct\d{8}\b/.test(between);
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
  const offset = body.indexOf(quote);
  if (offset < 0) return no("Quote does not appear in the source content");
  if (
    detectPromptInjection(
      [a.subject, a.value, a.quote, a.context, a.metric].join("\n"),
    )
  ) return no("Assertion contains instruction-like text");
  const own = recordSubject(a.subject, canonicalUrl);
  if (!own && !mentionsSubject(a.subject, body)) {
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
  if (METRIC_FIELDS.has(a.field) && !a.metric) {
    return no("Assertion does not name its metric and basis");
  }
  const unit = unitKey(a.unit);
  const plain = value.replaceAll(",", "").replace("−", "-");
  const n = Number(plain);
  if (a.field === "probability_adjusted_input") {
    const ok = (unit === "probability" && n >= 0 && n <= 1) ||
      (unit === "percent" && n >= 0 && n <= 100);
    if (!numeric || !ok) {
      return no("Probability inputs must be a 0-1 probability or a percent");
    }
  }
  if (numeric && (unit === "probability" || unit === "fraction")) {
    if (n < 0 || n > 1) return no("Fractions and probabilities lie in 0-1");
  }
  if (a.kind === "observed_fact" && a.field === "clinical_catalyst") {
    return no("Future catalysts are estimates or scenarios");
  }
  if (estimate && ESTIMATE_FIELDS.has(a.field)) {
    if (a.kind === "scenario" && !a.context) {
      return no("Scenarios need their modeling context");
    }
    if (a.kind === "estimate") {
      return scan(a, quote, body, offset, value, own) ?? a;
    }
    return own || mentionsSubject(a.subject, quote)
      ? a
      : no("Quote is not about the subject");
  }
  return scan(a, quote, body, offset, value, own) ?? a;
}

function scan(
  a: Assertion,
  quote: string,
  body: string,
  offset: number,
  value: string,
  own: boolean,
): Assertion | null {
  const numeric = NUMBER.test(value);
  const no = (reason: string) => quarantine(a, reason);
  const unit = unitKey(a.unit);
  const plain = value.replaceAll(",", "").replace("−", "-");
  const n = Number(plain);

  const strip = (t: string) => numeric ? t.replace(/(\d),(?=\d{3})/g, "$1") : t;
  const hay = strip(quote);
  const magnitude = escape(plain.replace(/^-/, ""));
  const pattern = numeric
    ? new RegExp(`(?<![\\d.a-z])${magnitude}(?![\\d]|\\.\\d)`, "g")
    : new RegExp(`(?<![a-z0-9])${escape(value)}(?![a-z0-9])`, "g");
  let reason = "Quote does not state the asserted value";
  for (const h of hay.matchAll(pattern)) {
    let before = hay.slice(0, h.index);
    const after = hay.slice(h.index + h[0].length);
    if (numeric) {
      // Read the sign around a currency symbol or accounting parentheses.
      const lead = new RegExp(
        `([-−(]?)\\s*(${ANY_PREFIX})?\\s*([(]?)\\s*([-−]?)$`,
      )
        .exec(before);
      const mark = (lead?.[1] ?? "") + (lead?.[3] ?? "") + (lead?.[4] ?? "");
      const preceding = before.slice(0, lead?.index ?? 0);
      const range = /[\d%]\s*$/.test(preceding) && /[-−]/.test(lead?.[1] ?? "");
      let negative = !range && /[-−]/.test(mark);
      const closes = new RegExp(`^\\s*(?:(?:${SCALE_WORD})\\b\\s*)?\\)`)
        .test(after);
      if (
        !negative && mark.includes("(") && closes &&
        (lead?.[2] || /^(usd|eur|gbp|chf|jpy)/.test(unit)) &&
        // A figure right after another amount is usually its equivalent.
        !new RegExp(`\\d\\s*(?:${SCALE_WORD}|%)?\\s*$`).test(preceding)
      ) negative = true;
      if (range) before = " ";
      if (negative !== (n < 0)) {
        reason = "Quote states a value with the opposite sign";
        continue;
      }
      if (!unitStated(a.unit ?? "", before, after)) {
        reason = "Quote does not state the asserted unit";
        continue;
      }
    }
    // Map the hit back to the body so a clipped quote cannot hide context.
    const at = offset +
      (numeric ? mapIndex(quote, hay, h.index) : h.index);
    const sentence = surrounding(body, at, at + h[0].length);
    const left = clauseBefore(strip(sentence.before));
    const right = clauseAfter(strip(sentence.after));
    const negatedValue = !numeric && NEGATION.test(value);
    if (
      !negatedValue &&
      (NEGATION.test(left) ||
        /\b(not|never|no)\b[^.;]{0,60},[^,.;]{0,30}$/.test(sentence.before) ||
        NEGATION_AFTER.test(sentence.after))
    ) {
      reason = "Quote negates the asserted value";
      continue;
    }
    if (
      a.kind === "observed_fact" && a.field !== "commercialization_risk" &&
      (FORWARD.test(left) || FORWARD.test(right))
    ) {
      reason = "Forward-looking or approximate values are estimates";
      continue;
    }
    if (
      numeric &&
      /(confidence interval|\bci)\b[^()0-9]*$/i.test(sentence.before) &&
      !/\b(ci|interval|bound)\b/i.test(a.metric ?? "")
    ) {
      reason = "A confidence bound is not the measured result";
      continue;
    }
    const money = MONEY_UNIT.exec(unit);
    if (
      numeric && money && !money[2] && /\(in (thousands|millions)\)/.test(body)
    ) {
      reason = "The source reports amounts in thousands or millions";
      continue;
    }
    if (
      numeric && n > 0 &&
      /\b(loss|losses)\b\s*(of|was|were)?\s*[$€£¥]?\s*$/.test(before) &&
      !/loss/i.test(a.metric ?? "")
    ) {
      reason = "A reported loss cannot ground another positive metric";
      continue;
    }
    if (!boundToSubject(a.subject, sentence, own)) {
      reason = "The quoted value is not tied to the subject";
      continue;
    }
    return null;
  }
  return no(reason);
}

/** Translate an index in comma-stripped text back into the original. */
function mapIndex(original: string, stripped: string, index: number): number {
  let o = 0;
  for (let s = 0; s < index && o < original.length; o++) {
    if (original[o] === stripped[s]) s++;
  }
  return o;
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

// Pattern matching over prose cannot confirm a claim, so only deterministic
// structured extraction may corroborate or be verified.
const canCorroborate = (r: EvidenceRecord, a: Assertion) =>
  a.origin === "structured" && !UNCORROBORATING.has(r.evidenceClassification);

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
      const corroboratedBy = !canCorroborate(record, a)
        ? []
        : agreeing.filter((m) => canCorroborate(m.record, m.assertion)).map((
          m,
        ) => ref(m.record, m.assertion))
          .slice(0, 50);
      const base = {
        ...a,
        corroboratedBy,
        conflictsWith: [],
        quarantineReason: null,
      };
      if (
        a.status === "verified" && a.origin === "structured" &&
        (corroboratedBy.length > 0 || a.support === "official_primary" ||
          a.support === "issuer_filing")
      ) return base;
      return {
        ...base,
        support: null,
        verifiedBy: null,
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

/**
 * Whether an assertion comes from an SEC filing about its own filer, which a
 * reviewer may verify as company-reported without a second publisher.
 */
export function isIssuerFiling(r: EvidenceRecord, a: Assertion): boolean {
  return r.sourceId === "sec-api" && a.domain === "investment" &&
    !r.flags.includes("content_truncated") &&
    r.acquisitionMethod === "official_api" && a.origin === "structured" &&
    recordSubject(a.subject, r.canonicalUrl);
}

const identity = (name: string) =>
  name.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");

function assertReviewer(record: EvidenceRecord, reviewer: string): string {
  const name = reviewer.trim();
  const who = identity(name);
  if (!who || who.includes(identity(record.agentId))) {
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
  allowIssuerFiling = false,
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
      !mayPromote(record, a, allowOfficialPrimary, allowIssuerFiling)
    ) {
      throw new AcquisitionError(
        "promotion_denied",
        "Only corroborated or explicitly supported structured observed facts can be verified",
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
          verifiedBy: name,
          support: a.corroboratedBy.length
            ? "independent"
            : allowOfficialPrimary && isOfficialPrimary(record, a)
            ? "official_primary"
            : "issuer_filing",
        }
        : a
    ),
  });
}

function mayPromote(
  r: EvidenceRecord,
  a: Assertion,
  allowOfficialPrimary: boolean,
  allowIssuerFiling: boolean,
): boolean {
  if (a.origin !== "structured") return false;
  if (a.status === "corroborated" && a.corroboratedBy.length > 0) return true;
  if (a.status !== "unverified") return false;
  return (allowOfficialPrimary && isOfficialPrimary(r, a)) ||
    (allowIssuerFiling && isIssuerFiling(r, a));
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
        verifiedBy: null,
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
        a.origin === "structured" && a.support !== null &&
        a.verifiedBy !== null
      )
      .map((assertion) => ({
        recordId: record.id,
        canonicalUrl: record.canonicalUrl,
        classification: record.evidenceClassification,
        publicationDate,
        retrievedAt: record.retrievedAt,
        expiresAt: record.expiresAt,
        reviewedBy: assertion.verifiedBy ?? reviewedBy,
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

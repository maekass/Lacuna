/** Typed request and response contracts for acquisition. */

import { z } from "zod";
import type { AcquisitionErrorShape } from "./errors";

export const SWARMS = [
  "scientific_review",
  "strategic_advisory",
  "dreaming",
  "engineering",
  "mission_alignment",
] as const;
export type Swarm = (typeof SWARMS)[number];

export const OBJECTIVES = [
  "precision_medicine",
  "clinical_evidence",
  "healthcare_investment",
  "diligence",
  "data_assurance",
  "model_evaluation",
  "consumer_health",
] as const;
export type Objective = (typeof OBJECTIVES)[number];

export const PRIORITIES = {
  integrity_or_security: 1,
  clinical_regulatory_change: 2,
  investment_reimbursement_event: 3,
  assertion_verification: 4,
  evaluation_benchmark: 5,
  routine_enrichment: 6,
} as const;
export type PriorityName = keyof typeof PRIORITIES;

export const GAP_REASONS = [
  "no_official_api",
  "official_api_incomplete",
  "independent_reconciliation",
  "smoke_test",
] as const;

const identifier = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/);

export const gapSchema = z.strictObject({
  reason: z.enum(GAP_REASONS),
  detail: z.string().trim().min(12).max(300),
});

export const acquisitionRequestSchema = z.strictObject({
  id: identifier,
  url: z.string().min(1).max(2048),
  priority: z.enum(
    Object.keys(PRIORITIES) as [PriorityName, ...PriorityName[]],
  ),
  objective: z.enum(OBJECTIVES),
  materiality: z.string().trim().min(12).max(300),
  channel: z.enum(["auto", "official", "brightdata"]).default("auto"),
  gap: gapSchema.optional(),
});

export type AcquisitionRequest = z.input<typeof acquisitionRequestSchema>;
export type ParsedRequest = z.output<typeof acquisitionRequestSchema>;

export type AcquisitionMethod = "official_api" | "brightdata_fetch_api";
export type ContentOrigin = "fresh" | "cache" | "deduplicated";

export type VerificationStatus =
  | "unverified"
  | "corroborated"
  | "verified"
  | "quarantined"
  | "rejected";

export const EVIDENCE_CLASSIFICATIONS = [
  "regulator_confirmed",
  "regulatory_document",
  "spontaneous_report",
  "registry_entry",
  "peer_reviewed",
  "company_reported",
  "government_publication",
  "literature_unclassified",
] as const;
export type EvidenceClassification = (typeof EVIDENCE_CLASSIFICATIONS)[number];

export const CLINICAL_FIELDS = [
  "trial_id",
  "trial_phase",
  "enrollment",
  "primary_endpoint",
  "secondary_endpoint",
  "trial_status",
  "results_posted",
  "efficacy_result",
  "intervention",
  "comparator",
  "population",
  "sponsor",
  "safety_finding",
  "regulatory_milestone",
  "diagnostic_performance",
  "biomarker_validation",
  "precision_indication",
  "real_world_evidence",
  "publication_date",
] as const;

export const INVESTMENT_FIELDS = [
  "healthcare_ma",
  "transaction_comparable",
  "financing_round",
  "public_filing",
  "valuation_assumption",
  "clinical_catalyst",
  "intellectual_property",
  "reimbursement_development",
  "tariff_exposure",
  "commercialization_risk",
  "probability_adjusted_input",
  "financial_position",
  "deal_terms",
] as const;

export const ASSERTION_KINDS = [
  "observed_fact",
  "estimate",
  "scenario",
  "locator",
] as const;

export const assertionSchema = z.strictObject({
  id: identifier,
  domain: z.enum(["clinical", "investment"]),
  subject: z.string().trim().min(2).max(120),
  field: z.enum([...CLINICAL_FIELDS, ...INVESTMENT_FIELDS]),
  /** Names the quantity and its basis when one field can hold several. */
  metric: z.string().trim().min(1).max(120).nullable(),
  value: z.string().trim().min(1).max(500),
  unit: z.string().trim().min(1).max(40).nullable(),
  kind: z.enum(ASSERTION_KINDS),
  origin: z.enum(["structured", "narrative", "supplied"]),
  quote: z.string().trim().min(1).max(1000),
  /** Where the value sits, what it applies to and when. */
  context: z.string().trim().max(600).nullable(),
  attribution: z.strictObject({
    author: z.string().trim().min(1).max(80),
    basis: z.string().trim().min(12).max(400),
  }).nullable(),
  material: z.boolean(),
  status: z.enum([
    "unverified",
    "corroborated",
    "verified",
    "quarantined",
    "rejected",
  ]),
  corroboratedBy: z.array(z.string()).max(50),
  conflictsWith: z.array(z.string()).max(50),
  support: z.enum(["independent", "official_primary", "issuer_filing"])
    .nullable(),
  verifiedBy: z.string().min(1).nullable(),
  quarantineReason: z.string().max(300).nullable(),
}).refine(
  (a) =>
    (a.domain === "clinical") ===
      (CLINICAL_FIELDS as readonly string[]).includes(a.field),
  "Assertion field does not belong to its domain",
);
export type Assertion = z.infer<typeof assertionSchema>;

const timestamp = z.iso.datetime();

/** Schema version of stored evidence records. */
export const EVIDENCE_SCHEMA_VERSION = 1;

export const evidenceRecordSchema = z.strictObject({
  schemaVersion: z.literal(EVIDENCE_SCHEMA_VERSION),
  revision: z.number().int().positive(),
  id: z.string().regex(/^ev_[a-f0-9]{24}$/),
  canonicalUrl: z.url({ protocol: /^https$/ }),
  finalUrl: z.url({ protocol: /^https$/ }),
  sourceId: z.string().min(1),
  sourceOrganization: z.string().min(1),
  publicationDate: z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/).nullable(),
  retrievedAt: timestamp,
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  acquisitionMethod: z.enum(["official_api", "brightdata_fetch_api"]),
  acquisitionGap: gapSchema.nullable(),
  extraction: z.strictObject({
    method: z.string().min(1),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
  }),
  agentId: identifier,
  swarm: z.enum([...SWARMS, "operator"]),
  priority: z.number().int().min(1).max(6),
  objective: z.enum(OBJECTIVES),
  materiality: z.string().min(12),
  verificationStatus: z.enum([
    "unverified",
    "corroborated",
    "verified",
    "quarantined",
    "rejected",
  ]),
  evidenceClassification: z.enum(EVIDENCE_CLASSIFICATIONS),
  assertions: z.array(assertionSchema).max(200),
  conflictingEvidence: z.array(z.string()).max(200),
  expiresAt: timestamp,
  freshnessHours: z.number().positive().max(168),
  flags: z.array(z.string()).max(20),
  reviewedBy: z.string().min(1).nullable(),
  reviewedAt: timestamp.nullable(),
});
export type EvidenceRecord = z.infer<typeof evidenceRecordSchema>;

export interface AcquisitionSuccess {
  ok: true;
  requestId: string;
  origin: ContentOrigin;
  record: EvidenceRecord;
  content: string;
  creditsSpent: number;
  attempts: number;
  latencyMs: number;
}

export interface AcquisitionFailure {
  ok: false;
  requestId: string;
  error: AcquisitionErrorShape;
  creditsSpent: number;
  attempts: number;
  latencyMs: number;
}

export type AcquisitionResult = AcquisitionSuccess | AcquisitionFailure;

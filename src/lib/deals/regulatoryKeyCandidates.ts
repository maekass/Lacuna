import { z } from "zod";
import rawCandidates from "@/data/regulatoryKeyCandidates.json";
import type { KeyedRegulatoryCitation } from "./keyedRegulatoryCitations";

const candidateSchema = z.object({
  targetId: z.string().min(1),
  companyName: z.string().min(1),
  source: z.enum(["clinicaltrials.gov", "openfda", "cms"]),
  codeKind: z.enum(["nct", "cpt"]),
  code: z.string().min(1),
  citationUrl: z.url(),
  label: z.string().min(1),
  studyTitle: z.string().min(1),
  sponsor: z.string().min(1),
  /** Public page tying this study or product to the target company. */
  evidenceUrl: z.url(),
  evidenceNote: z.string().min(1),
  reviewStatus: z.enum(["pending", "approved", "rejected"]),
  reviewer: z.string().nullable(),
  reviewedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

export type RegulatoryKeyCandidate = z.infer<typeof candidateSchema>;

/** NCT and CPT proposals waiting for a reviewer. None reach a dossier as is. */
export const REGULATORY_KEY_CANDIDATES: readonly RegulatoryKeyCandidate[] =
  z.object({
    schemaVersion: z.literal(1),
    candidates: z.array(candidateSchema),
  }).parse(rawCandidates).candidates;

/**
 * Candidates a named reviewer approved on a recorded day. Pending rows and
 * approvals without a reviewer stay off dossiers.
 */
export function approvedRegulatoryKeys(
  candidates: readonly RegulatoryKeyCandidate[] = REGULATORY_KEY_CANDIDATES,
): KeyedRegulatoryCitation[] {
  return candidates
    .filter((row) =>
      row.reviewStatus === "approved" && Boolean(row.reviewer?.trim()) &&
      row.reviewedOn !== null
    )
    .map(({ targetId, source, codeKind, code, citationUrl, label }) => ({
      targetId,
      source,
      codeKind,
      code,
      citationUrl,
      label,
    }));
}

/** Count of candidates still waiting for review. */
export function pendingRegulatoryKeyCount(
  candidates: readonly RegulatoryKeyCandidate[] = REGULATORY_KEY_CANDIDATES,
): number {
  return candidates.filter((row) => row.reviewStatus === "pending").length;
}

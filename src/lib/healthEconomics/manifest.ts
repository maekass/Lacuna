import { createHash } from "node:crypto";
import type { ReadinessReport } from "./readiness";
import type { ResearchCase } from "./schema";

export interface RunManifest {
  schemaVersion: "1.0.0";
  caseId: string;
  caseVersion: number;
  analysisType: ReadinessReport["analysisType"];
  modelTemplateId: string;
  modelTemplateVersion: number;
  evidenceCutoff: string;
  parameterPins: ResearchCase["parameterPins"];
  inputHash: string;
  decision: "refused" | "accepted_not_executed";
  reasons: string[];
  executed: false;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonical(item)).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(
      ([left], [right]) => left.localeCompare(right),
    );
    return `{${
      entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`)
        .join(",")
    }}`;
  }
  return JSON.stringify(value);
}

/**
 * Immutable record of whether a case may be executed.
 *
 * An open gate still does not run a numeric engine. Unresolved decisions,
 * including a disclosed analyst assumption, stay in `reasons` when the
 * snapshot is accepted so acceptance cannot hide them.
 */
export function buildRunManifest(
  researchCase: ResearchCase,
  report: ReadinessReport,
): RunManifest {
  const payload = {
    caseId: researchCase.id,
    caseVersion: researchCase.version,
    analysisType: report.analysisType,
    modelTemplateId: researchCase.modelTemplateId,
    modelTemplateVersion: researchCase.modelTemplateVersion,
    evidenceCutoff: researchCase.evidenceCutoff,
    parameterPins: researchCase.parameterPins,
  };
  const reasons = report.gate === "ready"
    ? [
      "No numeric engine is registered for this template. The manifest records the input snapshot only.",
      ...report.unresolvedDecisions,
    ]
    : [
      ...report.missing.map((slot) => `Missing: ${slot.label}`),
      ...report.applicabilityConcerns.map((concern) => concern.detail),
      ...report.unresolvedDecisions,
    ];
  return {
    schemaVersion: "1.0.0",
    ...payload,
    inputHash: createHash("sha256").update(canonical(payload)).digest("hex"),
    decision: report.gate === "ready" ? "accepted_not_executed" : "refused",
    reasons,
    executed: false,
  };
}

import { HEALTH_ECONOMICS_REGISTRY } from "./catalog";
import { buildRunManifest, type RunManifest } from "./manifest";
import { evaluateCaseReadiness, type ReadinessReport } from "./readiness";
import type { HealthEconomicsRegistry, ResearchCase } from "./schema";

export interface CaseReadinessRecord {
  researchCase: ResearchCase;
  readiness: ReadinessReport[];
  manifest: RunManifest;
}

/**
 * Readiness for every case in a registry.
 * The manifest uses the case's own analysis type.
 */
export function listCaseReadiness(
  registry: HealthEconomicsRegistry = HEALTH_ECONOMICS_REGISTRY,
): CaseReadinessRecord[] {
  return registry.cases.map((researchCase) => {
    const readiness = evaluateCaseReadiness(researchCase, registry);
    const own = readiness.find((report) =>
      report.analysisType === researchCase.analysisType
    );
    if (!own) {
      throw new Error(`No readiness report for ${researchCase.id}`);
    }
    return {
      researchCase,
      readiness,
      manifest: buildRunManifest(researchCase, own),
    };
  });
}

/** Catalog readiness used by the research page and the HTTP route. */
export function listCatalogReadiness(): CaseReadinessRecord[] {
  return listCaseReadiness(HEALTH_ECONOMICS_REGISTRY);
}

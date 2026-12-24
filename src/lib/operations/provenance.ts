import type { AssumptionMetric } from "@/lib/provenance/metricProvenance";
import type { ModelProvenance } from "@/lib/provenance/modelProvenance";

const MODULE = "src/lib/operations/model.ts";

/** Hover provenance for figures on the operating picture. */
export const OPERATIONS_MODELS = {
  deals: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Count of rows in the verified acquisitions array.",
  },
  disclosed: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition:
      "Rows whose stored amount passes the catalog disclosure rule. A note that calls the figure an estimate or not disclosed keeps it out.",
  },
  unofficial: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition:
      "Rows with a numeric dealValue whose note calls the figure an estimate or not disclosed. Excluded from disclosed counts and medians.",
  },
  withheld: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition:
      "Rows with no dealValue and a non-empty dealValueNote. Excluded from medians.",
  },
  sectors: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Distinct target-company sectors on verified deals.",
  },
  acquirers: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Distinct acquirer ids on verified deals.",
  },
  medianPrice: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition:
      "Even-n median of catalog-disclosed dealValue in USD millions. The mean of the two central observations when the count is even. Unofficial estimates are excluded. Blank when no price is disclosed.",
  },
  medianLag: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition:
      "Even-n median of non-negative UTC day spans from announcedDate to closedDate. Blank when no usable pair exists.",
  },
  closeLagSample: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Rows with a non-negative announcement-to-close span.",
  },
  pilotAcquirers: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Acquirer ids with at least PILOT_MIN_DEALS verified deals.",
  },
  pilotDeals: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Verified deals whose acquirer id is in the pilot cohort.",
  },
  pilotFloor: {
    module: MODULE,
    exportName: "PILOT_MIN_DEALS",
    definition:
      "Process floor for the pilot cohort. Not a statistic from the file.",
  },
  sectorFloor: {
    module: MODULE,
    exportName: "SECTOR_SHEET_MIN_DISCLOSED",
    definition:
      "Disclosed-price floor for publishing a sector median. Not a statistic from the file.",
  },
  blockedRows: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition:
      "Verified rows that still cannot answer the named operating question.",
  },
  queueRank: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition:
      "1-based place in the queue after sorting by blocked rows, then id.",
  },
  stagePass: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Rows that clear one named review check.",
  },
  sectorDeals: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Verified deals whose target company is in this sector.",
  },
  sectorDisclosed: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition:
      "Deals in this sector whose stored amount passes the catalog disclosure rule. Estimates stay out.",
  },
  sectorClose: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Deals in this sector with a closedDate.",
  },
  sectorMedian: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition:
      "Even-n median of disclosed prices in this sector. Blank when disclosed prices are below SECTOR_SHEET_MIN_DISCLOSED.",
  },
  acquirerDeals: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Verified deals for this acquirer id.",
  },
  acquirerDisclosed: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition:
      "Deals for this acquirer id whose stored amount passes the catalog disclosure rule. Estimates stay out.",
  },
  acquirerClose: {
    module: MODULE,
    exportName: "buildOperationsModel",
    definition: "Deals for this acquirer id with a closedDate.",
  },
} as const satisfies Record<string, ModelProvenance>;

/** Assumption provenance for one operating-picture figure. */
export function operationsMetric(
  value: number | null,
  model: ModelProvenance,
  options?: { sampleSize?: number; caveat?: string },
): AssumptionMetric {
  return {
    kind: "assumption",
    value,
    model,
    sampleSize: options?.sampleSize,
    caveat: options?.caveat,
  };
}

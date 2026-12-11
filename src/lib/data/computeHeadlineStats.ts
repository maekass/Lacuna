import type { ModelProvenance } from "@/lib/provenance/modelProvenance";
import {
  formatDisclosedBillions,
  type LiveDisclosedStats,
  liveDisclosedStats,
  type VerifiedAcquisitionLike,
} from "@/lib/data/lacunaDataset";
import type { VerifiedDataset } from "./datasetTypes";
import {
  computeDisclosureStats,
  type CoverageDatasetInput,
} from "./datasetCoverageStats";

/**
 * Headline stats require the full verified acquisition identity (`id`, names,
 * `closedDate`) so lacunaDataset can look up annotations and lifecycle.
 * The older CoverageDatasetInput slice is not enough — missing `id` would
 * silently drop every deal from the completed-WH total.
 */
export interface HeadlineStatsInput {
  companies: CoverageDatasetInput["companies"];
  acquirers: CoverageDatasetInput["acquirers"];
  acquisitions: readonly VerifiedAcquisitionLike[];
  provenance: VerifiedDataset["provenance"];
}

export interface HeadlineStats {
  companiesInNetwork: number;
  acquirerCount: number;
  networkNodeCount: number;
  verifiedDeals: number;
  /** All-scope sum of disclosed deal values, preserving the published API key. */
  disclosedValueMillions: number;
  disclosedValueBillionsLabel: string;
  /** Women's-health completed disclosed-only (estimand: disclosed_only_observed_sum). */
  disclosedValueMillionsWh: number;
  disclosedValueBillionsLabelWh: string;
  adjacencyExcludedMillions: number;
  estimand: LiveDisclosedStats["womensHealth"]["estimand"];
  estimandNote: string;
  coverageRate: number;
  /** Lacuna deals announced inside the reference frame (2000–2024). */
  coverageNumerator: number;
  coverageDenominator: number;
  coverageReferenceName: string;
  uniqueSourceCitations: number;
  lastUpdated: string;
  datasetVersion?: string;
  datasetHash?: string;
}

export interface HeadlineStatTile {
  /** Full name, including the workspace when one was passed. */
  label: string;
  /** Scan label. The workspace stays on `label` and in the section sentence. */
  shortLabel: string;
  value: string;
  model: ModelProvenance;
}

const HEADLINE_STATS_MODULE = "src/lib/data/computeHeadlineStats.ts";

/** Per-tile provenance for hub StatTiles (hover → source module). */
export const HEADLINE_STAT_MODELS = {
  companiesInNetwork: {
    module: HEADLINE_STATS_MODULE,
    exportName: "computeHeadlineStats",
    definition:
      "companiesInNetwork = companies.length on the population passed to computeHeadlineStats. The hub passes the active workspace, not the full curated file.",
  },
  verifiedDeals: {
    module: HEADLINE_STATS_MODULE,
    exportName: "computeHeadlineStats",
    definition:
      "verifiedDeals = acquisitions.length on the population passed to computeHeadlineStats. The hub passes the active workspace, not the full curated file.",
  },
  womensHealthDisclosedValue: {
    module: "src/lib/data/lacunaDataset.ts",
    exportName: "liveDisclosedStats",
    definition:
      "Women's-health completed disclosed-only sum (estimand: disclosed_only_observed_sum). " +
      "Excludes adjacency scope and non-completed lifecycle rows. Not a market topline.",
  },
  uniqueSourceCitations: {
    module: HEADLINE_STATS_MODULE,
    exportName: "countUniqueSourceCitations",
    definition:
      "Distinct citation strings on company.sources[] and acquisition.source in dataset.verified.json.",
  },
} as const satisfies Record<string, ModelProvenance>;

/** Count distinct citation strings on companies and deals (not provenance category list). */
export function countUniqueSourceCitations(
  companies: ReadonlyArray<{ sources?: readonly string[] }>,
  acquisitions: ReadonlyArray<{ source?: string }>,
): number {
  const citations = new Set<string>();
  for (const company of companies) {
    for (const source of company.sources ?? []) {
      const trimmed = source?.trim();
      if (trimmed) citations.add(trimmed);
    }
  }
  for (const deal of acquisitions) {
    const trimmed = deal.source?.trim();
    if (trimmed) citations.add(trimmed);
  }
  return citations.size;
}

/** Format disclosed deal value (stored in millions) for hub tiles. */
export function formatDisclosedValueBillions(
  disclosedValueMillions: number,
): string {
  return formatDisclosedBillions(disclosedValueMillions);
}

/**
 * Hub headline metrics derived from the verified dataset.
 * Shared by UI, `/api/dataset/summary`, and `scripts/compute-dataset-summary.ts`.
 *
 * The legacy disclosed-value fields preserve the all-scope sum semantics.
 * Women's-health tiles use lacunaDataset's completed disclosed-only estimand.
 */
export function computeHeadlineStats(input: HeadlineStatsInput): HeadlineStats {
  const disclosure = computeDisclosureStats(input);
  const live = liveDisclosedStats(input);
  const disclosedValueMillions = input.acquisitions.reduce(
    (sum, deal) => sum + (deal.dealValue ?? 0),
    0,
  );
  const disclosedValueMillionsWh = live.womensHealth.disclosedOnlyTotalMillions;

  return {
    companiesInNetwork: disclosure.companiesTotal,
    acquirerCount: input.acquirers.length,
    networkNodeCount: disclosure.companiesTotal + input.acquirers.length,
    verifiedDeals: disclosure.dealsTotal,
    disclosedValueMillions,
    disclosedValueBillionsLabel: formatDisclosedValueBillions(
      disclosedValueMillions,
    ),
    disclosedValueMillionsWh,
    disclosedValueBillionsLabelWh: formatDisclosedValueBillions(
      disclosedValueMillionsWh,
    ),
    adjacencyExcludedMillions: live.adjacencyExcludedMillions,
    estimand: live.womensHealth.estimand,
    estimandNote: live.womensHealth.estimandNote,
    coverageRate: live.womensHealth.coverage.rate,
    coverageNumerator: live.womensHealth.coverage.numerator,
    coverageDenominator: live.womensHealth.coverage.denominator,
    coverageReferenceName: live.womensHealth.coverage.referenceName,
    uniqueSourceCitations: countUniqueSourceCitations(
      input.companies,
      input.acquisitions,
    ),
    lastUpdated: input.provenance.lastUpdated,
    datasetVersion: input.provenance.datasetVersion,
    datasetHash: input.provenance.datasetHash,
  };
}

export function computeHeadlineStatsFromDataset(
  dataset: VerifiedDataset,
): HeadlineStats {
  return computeHeadlineStats(dataset);
}

export interface HeadlineTileOptions {
  /**
   * Workspace name when `stats` were computed on a subset. Omitted tiles
   * describe whatever population the caller passed, without a scope label.
   */
  readonly populationLabel?: string;
}

function tileLabel(base: string, populationLabel?: string): string {
  return populationLabel ? `${base} · ${populationLabel}` : base;
}

/** Stat tiles for HubPage / StatTile. Values come from `stats`, not copy. */
export function headlineStatsToTiles(
  stats: HeadlineStats,
  options: HeadlineTileOptions = {},
): HeadlineStatTile[] {
  const population = options.populationLabel;
  return [
    {
      label: tileLabel("Companies in our network", population),
      shortLabel: "Companies",
      value: stats.companiesInNetwork.toString(),
      model: HEADLINE_STAT_MODELS.companiesInNetwork,
    },
    {
      label: tileLabel("Verified deals", population),
      shortLabel: "Deals",
      value: stats.verifiedDeals.toString(),
      model: HEADLINE_STAT_MODELS.verifiedDeals,
    },
    {
      label: tileLabel("WH disclosed value (completed)", population),
      shortLabel: "Disclosed value",
      value: stats.disclosedValueBillionsLabelWh,
      model: HEADLINE_STAT_MODELS.womensHealthDisclosedValue,
    },
    {
      label: tileLabel("Public sources cited", population),
      shortLabel: "Sources",
      value: stats.uniqueSourceCitations.toString(),
      model: HEADLINE_STAT_MODELS.uniqueSourceCitations,
    },
  ];
}

/**
 * Headline valuation-disparity statistic for the Fairness Audit banner.
 *
 * Groups verified companies by sector, computes the average of
 * `lastKnownValuation` for companies that have a disclosed figure, and returns
 * the highest / lowest sector pair along with the relative gap.
 *
 * Design constraints:
 * - Requires ≥ 2 disclosed valuations per sector before that sector qualifies.
 * - Returns `null` when fewer than 2 sectors qualify — the UI must hide the
 *   banner in that case.
 * - Does NOT impute missing valuations; the `n` fields communicate honest
 *   coverage so callers can surface sample-size caveats.
 *
 * @module src/lib/fairness/headlineStat
 */

import type {
  VerifiedAcquisitionView,
  VerifiedCompanyView,
} from "@/lib/data/verifiedDataHelpers";
import type { ModelProvenance } from "@/lib/provenance/modelProvenance";

export const VALUATION_DISPARITY_MODEL: ModelProvenance = {
  module: "src/lib/fairness/headlineStat.ts",
  exportName: "getValuationDisparity",
  definition:
    "Compares highest vs lowest sector mean lastKnownValuation (USD M); sectors need ≥2 disclosed valuations.",
};

/** Result shape for the max/min sector valuation pair. */
export interface ValuationDisparity {
  /** Sector with the highest average disclosed valuation. */
  highSector: string;
  /** Sector with the lowest average disclosed valuation. */
  lowSector: string;
  /**
   * Relative gap: `((highAvg - lowAvg) / lowAvg) * 100`.
   * Expressed as a percentage point difference, not a ratio.
   */
  percentDiff: number;
  /** Mean disclosed valuation for `highSector` (USD millions). */
  highAvg: number;
  /** Mean disclosed valuation for `lowSector` (USD millions). */
  lowAvg: number;
  /** Number of companies with disclosed valuations in `highSector`. */
  highN: number;
  /** Number of companies with disclosed valuations in `lowSector`. */
  lowN: number;
}

/**
 * Compute the widest sector-level valuation gap in the given dataset.
 *
 * Only sectors with at least 2 disclosed valuations are considered.
 * Returns `null` when fewer than 2 such sectors exist.
 *
 * @param companies Companies from the active dataset provider (pass the
 *   `verifiedCompanies` exposed by `VerifiedDatasetContext` so this stays
 *   consistent with the rest of the page if a DB-backed mode is enabled).
 * @returns The high/low sector pair and their relative gap, or `null`.
 */
export function getValuationDisparity(
  companies: readonly VerifiedCompanyView[],
): ValuationDisparity | null {
  const sectorMap = new Map<string, number[]>();

  for (const company of companies) {
    if (typeof company.lastKnownValuation !== "number") continue;
    const bucket = sectorMap.get(company.sector) ?? [];
    bucket.push(company.lastKnownValuation);
    sectorMap.set(company.sector, bucket);
  }

  const qualified: Array<{ sector: string; avg: number; n: number }> = [];
  for (const [sector, valuations] of sectorMap) {
    if (valuations.length < 2) continue;
    const avg = valuations.reduce((sum, v) => sum + v, 0) / valuations.length;
    qualified.push({ sector, avg, n: valuations.length });
  }

  if (qualified.length < 2) return null;

  qualified.sort((a, b) => b.avg - a.avg);
  const high = qualified[0];
  const low = qualified[qualified.length - 1];

  // A zero low-sector average would make the relative gap undefined
  // (division by zero) — hide the banner rather than show "Infinity%".
  if (low.avg <= 0) return null;

  return {
    highSector: high.sector,
    lowSector: low.sector,
    percentDiff: ((high.avg - low.avg) / low.avg) * 100,
    highAvg: high.avg,
    lowAvg: low.avg,
    highN: high.n,
    lowN: low.n,
  };
}

/** Top sector by verified acquisition count in an explicit year window. */
export interface DealVelocityTopSector {
  sector: string;
  count: number;
  /** Inclusive start year (`anchorYear - 4`). */
  startYear: number;
  /** Inclusive end year (the dataset anchor year). */
  endYear: number;
}

/**
 * Year from a curated `lastUpdated` date (`YYYY-MM-DD`).
 * Returns null when the date is missing or not that shape — callers must not
 * substitute the build clock.
 */
export function anchorYearFromLastUpdated(
  lastUpdated: string | null | undefined,
): number | null {
  const match = lastUpdated?.trim().match(/^(\d{4})-\d{2}-\d{2}$/);
  if (!match) return null;
  return Number(match[1]);
}

/**
 * Sector with the most verified deals announced from `anchorYear - 4`
 * through `anchorYear`, inclusive.
 *
 * Counts every row in `acquisitions`, including strategic investments.
 * The arrays are the population: a workspace caller must pass that
 * workspace, and the formatter must be given the same population's name.
 * Returns `null` when the leading sector has fewer than `minCount` deals.
 */
export function getDealVelocityTopSector(
  acquisitions: readonly VerifiedAcquisitionView[],
  companies: readonly VerifiedCompanyView[],
  anchorYear: number,
  minCount = 3,
): DealVelocityTopSector | null {
  const startYear = anchorYear - 4;
  const endYear = anchorYear;
  const sectorById = new Map(
    companies.map((company) => [company.id, company.sector]),
  );
  const counts = new Map<string, number>();

  for (const acquisition of acquisitions) {
    const year = Number(acquisition.announcedDate.slice(0, 4));
    if (!Number.isInteger(year) || year < startYear || year > endYear) {
      continue;
    }

    const sector = sectorById.get(acquisition.targetId);
    if (sector === undefined) continue;

    counts.set(sector, (counts.get(sector) ?? 0) + 1);
  }

  let top: DealVelocityTopSector | null = null;
  for (const [sector, count] of counts) {
    if (
      top === null ||
      count > top.count ||
      (count === top.count && sector.localeCompare(top.sector) < 0)
    ) {
      top = { sector, count, startYear, endYear };
    }
  }

  if (top === null || top.count < minCount) return null;
  return top;
}

/**
 * Public description of a sector count.
 *
 * `populationLabel` names the arrays that were counted, for example
 * "Medicine & biotech workspace" or "curated file". The sentence opens
 * with that population, so the count and the ranking are both inside it.
 * Does not call the count a market rate.
 */
export function formatCuratedSectorActivity(
  top: DealVelocityTopSector,
  populationLabel: string,
): string {
  const population = populationLabel.trim() || "records on this page";
  return `In the ${population}, ${top.sector} has ${top.count} verified deals announced from ${top.startYear} through ${top.endYear} — the largest sector count in that window. This is a count of verified deals in that population, not a market-wide rate.`;
}

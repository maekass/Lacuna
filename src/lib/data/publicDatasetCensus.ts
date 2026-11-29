/**
 * One public census for a verified snapshot.
 *
 * Populations already documented in README and `medBiotechFilters`:
 * - curated file: every company and acquisition row in the snapshot
 * - medicine & biotech and consumer health: a partition of companies;
 *   a deal follows its target company
 *
 * Identity is the row id. Display-name aliases are not merged, because this
 * dataset has no alias table. Acquirers stay a separate list. Staging rows
 * are not an input, so they cannot be counted as verified.
 *
 * Build this from the same object you then scope for a workspace. Version,
 * freshness, and counts in one census cannot come from different snapshots.
 */

import { pluralize } from "./datasetCoverage";
import type { VerifiedDataset } from "./datasetTypes";
import {
  applyDatasetScope,
  DATASET_SCOPE_LABELS,
  type DatasetScope,
} from "./medBiotechFilters";

export type ActiveDatasetScope = DatasetScope | "curated";

export const VERIFICATION_DEFINITION =
  "Verified means a human-promoted Tier 1 row in the curated file. Staging and rejected candidates are not in that file and are not counted.";

export const COMPANY_DEFINITION =
  "Company count is companies.length in the named population. Rows are distinct by id. The same display name on two ids counts twice. Acquirers are a separate list and are not added to the company count.";

export const TRANSACTION_DEFINITION =
  "Deal count is acquisitions.length in the named population. Repeat transactions stay separate. A workspace includes a deal only when its target company is in that workspace. Medicine & biotech and consumer health partition companies; do not add a workspace count to the curated total.";

export const ACQUIRER_DEFINITION =
  "Acquirer count is acquirers.length on the curated file. Workspace filters do not remove acquirers, and acquirer ids are not merged with company ids.";

export interface PublicPopulation {
  readonly id: "curated" | DatasetScope;
  readonly label: string;
  readonly companyCount: number;
  readonly acquisitionCount: number;
}

export interface PublicDatasetCensus {
  readonly datasetVersion: string | null;
  readonly lastUpdated: string | null;
  readonly verificationDefinition: string;
  readonly companyDefinition: string;
  readonly transactionDefinition: string;
  readonly curated: PublicPopulation;
  readonly medBiotech: PublicPopulation;
  readonly consumerHealth: PublicPopulation;
  readonly acquirerCount: number;
  readonly acquirerDefinition: string;
  readonly unassignedAcquisitionCount: number;
  readonly companiesPartition: boolean;
  readonly acquisitionsPartition: boolean;
  readonly dataAvailability: "available" | "empty";
  readonly isSampleData: boolean;
}

export interface PublicDatasetCensusOptions {
  /** True when the caller passed a fixture rather than the curated file. */
  readonly isSampleData?: boolean;
}

function recordedText(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

function verifiedDealsPhrase(count: number): string {
  return `${count} verified ${pluralize(count, "deal")}`;
}

function companiesPhrase(count: number): string {
  return `${count} ${pluralize(count, "company", "companies")}`;
}

/**
 * Derive public populations from one verified snapshot.
 * Does not invent a version, an update date, or a combined entity count.
 */
export function buildPublicDatasetCensus(
  dataset: VerifiedDataset,
  options: PublicDatasetCensusOptions = {},
): PublicDatasetCensus {
  const med = applyDatasetScope(dataset, "med_biotech");
  const consumer = applyDatasetScope(dataset, "consumer_health");
  const companyCount = dataset.companies.length;
  const acquisitionCount = dataset.acquisitions.length;
  const medDeals = med.acquisitions.length;
  const consumerDeals = consumer.acquisitions.length;
  const unassignedAcquisitionCount = acquisitionCount - medDeals -
    consumerDeals;

  return {
    datasetVersion: recordedText(dataset.provenance.datasetVersion),
    lastUpdated: recordedText(dataset.provenance.lastUpdated),
    verificationDefinition: VERIFICATION_DEFINITION,
    companyDefinition: COMPANY_DEFINITION,
    transactionDefinition: TRANSACTION_DEFINITION,
    curated: {
      id: "curated",
      label: "Curated file",
      companyCount,
      acquisitionCount,
    },
    medBiotech: {
      id: "med_biotech",
      label: DATASET_SCOPE_LABELS.med_biotech,
      companyCount: med.companies.length,
      acquisitionCount: medDeals,
    },
    consumerHealth: {
      id: "consumer_health",
      label: DATASET_SCOPE_LABELS.consumer_health,
      companyCount: consumer.companies.length,
      acquisitionCount: consumerDeals,
    },
    acquirerCount: dataset.acquirers.length,
    acquirerDefinition: ACQUIRER_DEFINITION,
    unassignedAcquisitionCount,
    companiesPartition: med.companies.length + consumer.companies.length ===
      companyCount,
    acquisitionsPartition: unassignedAcquisitionCount === 0,
    dataAvailability: companyCount === 0 && acquisitionCount === 0
      ? "empty"
      : "available",
    isSampleData: options.isSampleData === true,
  };
}

/** Header line for the full curated file. Counts come only from `census`. */
export function formatCuratedDatasetLine(census: PublicDatasetCensus): string {
  const sample = census.isSampleData ? "Sample data · " : "";
  const version = census.datasetVersion ?? "version not recorded";
  const updated = census.lastUpdated
    ? `updated ${census.lastUpdated}`
    : "update date not recorded";
  return `${sample}Curated public dataset · n=${census.curated.acquisitionCount} verified ${
    pluralize(census.curated.acquisitionCount, "deal")
  } · ${
    companiesPhrase(census.curated.companyCount)
  } · ${census.acquirerCount} ${
    pluralize(census.acquirerCount, "acquirer")
  } · ${version} · ${updated} · Not live market data · Scores are descriptive, not forecasts.`;
}

/**
 * Workspace line. Names the subset, the curated total, and the other
 * workspace so the figures are not read as competing totals.
 */
export function formatWorkspacePopulationLine(
  census: PublicDatasetCensus,
  scope: DatasetScope,
): string {
  const pop = scope === "med_biotech"
    ? census.medBiotech
    : census.consumerHealth;
  const other = scope === "med_biotech"
    ? census.consumerHealth
    : census.medBiotech;
  const sample = census.isSampleData ? "Sample data. " : "";
  const unassignedCount = census.unassignedAcquisitionCount;
  const unassigned = unassignedCount > 0
    ? ` ${verifiedDealsPhrase(unassignedCount)} ${
      pluralize(unassignedCount, "has", "have")
    } a target outside both workspaces and ${
      pluralize(unassignedCount, "is", "are")
    } counted only in the curated total.`
    : "";
  const otherCount = other.acquisitionCount;
  return `${sample}${pop.label} workspace · ${
    verifiedDealsPhrase(pop.acquisitionCount)
  } · ${companiesPhrase(pop.companyCount)}. The curated file has ${
    verifiedDealsPhrase(census.curated.acquisitionCount)
  } and ${companiesPhrase(census.curated.companyCount)}; ${otherCount} ${
    pluralize(otherCount, "deal")
  } ${
    pluralize(otherCount, "is", "are")
  } in the separate ${other.label} workspace and ${
    pluralize(otherCount, "is", "are")
  } not included here.${unassigned}`;
}

/**
 * Name for a count computed on `scope`.
 * A null scope means the caller did not say which population the rows are,
 * so the phrase stays "records on this page" rather than "curated file".
 */
export function activityPopulationLabel(
  scope: ActiveDatasetScope | null,
): string {
  if (scope === "med_biotech" || scope === "consumer_health") {
    return `${DATASET_SCOPE_LABELS[scope]} workspace`;
  }
  if (scope === "curated") return "curated file";
  return "records on this page";
}

/** Short population phrase for the provenance bar. */
export function formatProvenancePopulation(
  census: PublicDatasetCensus,
  scope: ActiveDatasetScope | null,
): string {
  const version = census.datasetVersion ?? "version not recorded";
  const updated = census.lastUpdated
    ? `updated ${census.lastUpdated}`
    : "update date not recorded";
  if (scope === "med_biotech" || scope === "consumer_health") {
    const pop = scope === "med_biotech"
      ? census.medBiotech
      : census.consumerHealth;
    return `${pop.label} workspace · ${pop.acquisitionCount} verified ${
      pluralize(pop.acquisitionCount, "acquisition")
    } · curated file n=${census.curated.acquisitionCount} · ${version} · ${updated}`;
  }
  return `Curated file · n=${census.curated.acquisitionCount} verified ${
    pluralize(census.curated.acquisitionCount, "acquisition")
  } · ${version} · ${updated}`;
}

/** Strings the homepage must keep aligned with one census object. */
export function homepageMetricLines(census: PublicDatasetCensus): {
  curated: string;
  medBiotech: string;
  consumerHealth: string;
} {
  return {
    curated: formatCuratedDatasetLine(census),
    medBiotech: formatWorkspacePopulationLine(census, "med_biotech"),
    consumerHealth: formatWorkspacePopulationLine(census, "consumer_health"),
  };
}

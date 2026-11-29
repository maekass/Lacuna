/**
 * Public census for the curated verified file.
 * Counts are row counts from one dataset object. Subsets use the existing
 * medicine/biotech and consumer scope rules. Nothing here is imputed.
 */

import type { ModelProvenance } from "@/lib/provenance/modelProvenance";
import type { DataMode, VerifiedDataset } from "./datasetTypes";
import { isMedBiotechRelevantCompany } from "./medBiotechFilters";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The row's own note labels the figure as an estimate or as not officially
 * disclosed. Same test as the eval set. It is not a new disclosure class.
 */
const ESTIMATE_LABELED_NOTE = /estimat|not officially disclosed/i;

export type PublicDatasetSource =
  | "curated_verified_file"
  | "database"
  | "unspecified";

/** Lookback inherited from the old "past four years" copy, pinned to the file date. */
const SECTOR_COUNT_LOOKBACK_YEARS = 4;

export const PUBLIC_DATASET_CENSUS_MODEL: ModelProvenance = {
  module: "src/lib/data/publicDatasetCensus.ts",
  exportName: "buildPublicDatasetCensus",
  definition:
    "Row counts from one verified dataset: curated deals, scope subsets, catalog companies, and acquirers. " +
    "Companies and acquirers are separate lists. Missing deal values are undisclosed, not zero.",
};

export interface ScopeCount {
  readonly id: "med_biotech" | "consumer_health";
  readonly label: string;
  readonly definition: string;
  readonly companies: number;
  readonly deals: number;
}

export interface SectorRecordCount {
  readonly sector: string;
  readonly count: number;
  readonly windowStart: string;
  readonly windowEnd: string;
  readonly earliestAnnounced: string;
  readonly latestAnnounced: string;
  readonly definition: string;
}

export interface PublicDatasetCensus {
  readonly source: PublicDatasetSource;
  readonly dataMode: DataMode | "unspecified";
  readonly version: string | null;
  readonly versionState: "known" | "unavailable";
  readonly lastSubstantiveUpdate: string | null;
  readonly lastSubstantiveUpdateState: "known" | "unavailable";
  readonly transactions: {
    readonly total: number;
    readonly verified: number;
    readonly recordedDealValue: number;
    readonly omittedDealValue: number;
    readonly dealValueZero: number;
    /** Subset of recorded amounts whose note labels the figure as an estimate. */
    readonly estimateLabeledDealValue: number;
  };
  readonly companies: {
    readonly catalog: number;
  };
  readonly acquirers: {
    readonly count: number;
    readonly namesAlsoInCatalog: readonly string[];
  };
  readonly duplicateIds: {
    readonly companies: readonly string[];
    readonly acquirers: readonly string[];
    readonly acquisitions: readonly string[];
    readonly targetIds: readonly string[];
  };
  readonly scopes: {
    readonly medBiotech: ScopeCount;
    readonly consumerHealth: ScopeCount;
    readonly unassignedDeals: number;
  };
  readonly sectorRecordCount: SectorRecordCount | null;
  readonly definitions: {
    readonly transaction: string;
    readonly verified: string;
    readonly company: string;
    readonly acquirer: string;
    readonly deduplication: string;
  };
}

export interface PublicDatasetTile {
  readonly label: string;
  readonly value: string;
  readonly model: ModelProvenance;
}

export interface PublicDatasetCensusOptions {
  readonly dataMode?: DataMode;
}

function duplicateIds(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) dupes.add(id);
    seen.add(id);
  }
  return [...dupes].sort();
}

function knownDate(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return ISO_DATE.test(trimmed) ? trimmed : null;
}

function knownVersion(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

function sourceFor(dataMode: DataMode | undefined): PublicDatasetSource {
  if (dataMode === "static") return "curated_verified_file";
  if (dataMode === "db") return "database";
  return "unspecified";
}

/**
 * Census for one in-memory verified dataset.
 * `dataMode` records where the caller loaded it. It does not change counts.
 */
export function buildPublicDatasetCensus(
  dataset: VerifiedDataset,
  options: PublicDatasetCensusOptions = {},
): PublicDatasetCensus {
  const companiesById = new Map(
    dataset.companies.map((company) => [company.id, company]),
  );
  const medCompanies = dataset.companies.filter(isMedBiotechRelevantCompany);
  const medIds = new Set(medCompanies.map((company) => company.id));
  let medDeals = 0;
  let consumerDeals = 0;
  let unassignedDeals = 0;
  let recordedDealValue = 0;
  let omittedDealValue = 0;
  let dealValueZero = 0;
  let estimateLabeledDealValue = 0;

  for (const deal of dataset.acquisitions) {
    if (deal.dealValue === 0) dealValueZero += 1;
    else if (typeof deal.dealValue === "number") {
      recordedDealValue += 1;
      if (ESTIMATE_LABELED_NOTE.test(deal.dealValueNote ?? "")) {
        estimateLabeledDealValue += 1;
      }
    } else omittedDealValue += 1;

    const target = companiesById.get(deal.targetId);
    if (!target) {
      unassignedDeals += 1;
      continue;
    }
    if (medIds.has(target.id)) medDeals += 1;
    else consumerDeals += 1;
  }

  const catalogNames = new Set(
    dataset.companies.map((company) => company.name.trim().toLowerCase()),
  );
  const namesAlsoInCatalog = dataset.acquirers
    .map((acquirer) => acquirer.name)
    .filter((name) => catalogNames.has(name.trim().toLowerCase()))
    .sort();

  const version = knownVersion(dataset.provenance.datasetVersion);
  const lastSubstantiveUpdate = knownDate(dataset.provenance.lastUpdated);
  const total = dataset.acquisitions.length;
  const source = sourceFor(options.dataMode);

  const census: PublicDatasetCensus = {
    source,
    dataMode: options.dataMode ?? "unspecified",
    version,
    versionState: version ? "known" : "unavailable",
    lastSubstantiveUpdate,
    lastSubstantiveUpdateState: lastSubstantiveUpdate ? "known" : "unavailable",
    transactions: {
      total,
      verified: total,
      recordedDealValue,
      omittedDealValue,
      dealValueZero,
      estimateLabeledDealValue,
    },
    companies: { catalog: dataset.companies.length },
    acquirers: {
      count: dataset.acquirers.length,
      namesAlsoInCatalog,
    },
    duplicateIds: {
      companies: duplicateIds(dataset.companies.map((company) => company.id)),
      acquirers: duplicateIds(dataset.acquirers.map((acquirer) => acquirer.id)),
      acquisitions: duplicateIds(
        dataset.acquisitions.map((deal) => deal.id),
      ),
      targetIds: duplicateIds(
        dataset.acquisitions.map((deal) => deal.targetId),
      ),
    },
    scopes: {
      medBiotech: {
        id: "med_biotech",
        label: "Medicine & biotech",
        definition:
          "Deals whose target company passes isMedBiotechRelevantCompany. " +
          "Consumer health is the complement, not a second verification tier.",
        companies: medCompanies.length,
        deals: medDeals,
      },
      consumerHealth: {
        id: "consumer_health",
        label: "Consumer health",
        definition:
          "Catalog companies that are not in the medicine-and-biotech scope, and deals that name those companies as the target.",
        companies: dataset.companies.length - medCompanies.length,
        deals: consumerDeals,
      },
      unassignedDeals,
    },
    sectorRecordCount: null,
    definitions: {
      transaction:
        "One row in acquisitions[]. In this file a deal, an acquisition, and a transaction are the same row.",
      verified: verifiedDefinition(source),
      company:
        "One row in companies[]. These are catalog entities (targets and other tracked companies), not buyers.",
      acquirer:
        "One row in acquirers[]. Acquirers are not added to the catalog company count. A shared display name is not a merge.",
      deduplication:
        "Counts are row counts. Ids are expected to be unique within each array, and each targetId is expected on one deal. Duplicate ids are reported and are not collapsed.",
    },
  };

  return {
    ...census,
    sectorRecordCount: sectorRecordCount(dataset, census),
  };
}

function verifiedDefinition(source: PublicDatasetSource): string {
  if (source === "database") {
    return (
      "Every acquisitions[] row in the loaded database copy is counted. " +
      "That copy can differ from the committed file. The file has no unverified transaction rows."
    );
  }
  if (source === "curated_verified_file") {
    return (
      "Every acquisitions[] row is verified: it was promoted into the curated file with a public source citation. " +
      "The file has no unverified transaction rows."
    );
  }
  return (
    "Every acquisitions[] row in the loaded dataset is counted. " +
    "The caller did not record whether this is the committed file or the database."
  );
}

function sectorRecordCount(
  dataset: VerifiedDataset,
  census: PublicDatasetCensus,
): SectorRecordCount | null {
  const windowEnd = census.lastSubstantiveUpdate;
  if (!windowEnd) return null;
  const year = Number(windowEnd.slice(0, 4));
  if (!Number.isInteger(year)) return null;
  const windowStart = `${year - SECTOR_COUNT_LOOKBACK_YEARS}-01-01`;
  const companiesById = new Map(
    dataset.companies.map((company) => [company.id, company]),
  );
  const counts = new Map<string, string[]>();

  for (const deal of dataset.acquisitions) {
    if (deal.announcedDate < windowStart || deal.announcedDate > windowEnd) {
      continue;
    }
    const target = companiesById.get(deal.targetId);
    if (!target || !isMedBiotechRelevantCompany(target)) continue;
    const dates = counts.get(target.sector) ?? [];
    dates.push(deal.announcedDate);
    counts.set(target.sector, dates);
  }

  let top: { sector: string; dates: string[] } | null = null;
  for (const [sector, dates] of counts) {
    if (
      top === null ||
      dates.length > top.dates.length ||
      (dates.length === top.dates.length &&
        sector.localeCompare(top.sector) < 0)
    ) {
      top = { sector, dates };
    }
  }
  if (top === null || top.dates.length < 3) return null;
  const sorted = [...top.dates].sort();
  return {
    sector: top.sector,
    count: top.dates.length,
    windowStart,
    windowEnd,
    earliestAnnounced: sorted[0] ?? windowStart,
    latestAnnounced: sorted[sorted.length - 1] ?? windowEnd,
    definition:
      "Count of medicine-and-biotech acquisitions whose announcedDate falls in the window. " +
      "The window starts on 1 January four years before the curated file's update year and ends on that update date. " +
      "It is not an acquisition rate and it does not use today's date.",
  };
}

/** Tiles for the public homepage. Values are census counts, not a second query. */
export function publicDatasetTiles(
  census: PublicDatasetCensus,
): PublicDatasetTile[] {
  return [
    {
      label: "Curated deals",
      value: String(census.transactions.total),
      model: PUBLIC_DATASET_CENSUS_MODEL,
    },
    {
      label: "Medicine & biotech deals",
      value: String(census.scopes.medBiotech.deals),
      model: PUBLIC_DATASET_CENSUS_MODEL,
    },
    {
      label: "Catalog companies",
      value: String(census.companies.catalog),
      model: PUBLIC_DATASET_CENSUS_MODEL,
    },
    {
      label: "Acquirers",
      value: String(census.acquirers.count),
      model: PUBLIC_DATASET_CENSUS_MODEL,
    },
  ];
}

function originLead(census: PublicDatasetCensus): {
  version: string;
  rows: string;
  outside: string;
} {
  const versionKnown = census.versionState === "known";
  const updated = census.lastSubstantiveUpdateState === "known"
    ? `substantive update ${census.lastSubstantiveUpdate} (not the deploy date)`
    : "substantive update date unavailable (the deploy date is not used)";
  if (census.source === "database") {
    return {
      version: versionKnown
        ? `Database copy ${census.version}, ${updated}`
        : `Database copy (version unavailable), ${updated}`,
      rows:
        `${census.transactions.verified} verified deals: rows in the loaded database copy, which can differ from the committed file.`,
      outside: "Staging reviews are outside this copy.",
    };
  }
  if (census.source === "curated_verified_file") {
    return {
      version: versionKnown
        ? `Curated file ${census.version}, ${updated}`
        : `Curated file (version unavailable), ${updated}`,
      rows:
        `${census.transactions.verified} verified deals: rows promoted into this file from public sources.`,
      outside: "Staging reviews are outside this file.",
    };
  }
  return {
    version: versionKnown
      ? `Loaded dataset ${census.version}, ${updated}`
      : `Loaded dataset (version unavailable), ${updated}`,
    rows:
      `${census.transactions.verified} verified deals: rows in the loaded dataset. The caller did not record whether this is the committed file or the database.`,
    outside: "Staging reviews are outside this dataset.",
  };
}

/** One sentence block for the homepage and methods note. */
export function formatPublicDatasetNote(census: PublicDatasetCensus): string {
  const origin = originLead(census);
  const { medBiotech, consumerHealth, unassignedDeals } = census.scopes;
  const unassigned = unassignedDeals > 0
    ? ` ${unassignedDeals} deals have no target in the catalog and are in neither scope.`
    : "";
  const overlap = census.acquirers.namesAlsoInCatalog.length > 0
    ? " A name that appears on both lists is not merged."
    : "";
  const omitted = census.transactions.omittedDealValue === 0
    ? "Every deal row has a numeric value."
    : `${census.transactions.omittedDealValue} deals have no numeric value. That is omitted, not zero.`;
  const estimates = census.transactions.estimateLabeledDealValue > 0
    ? ` ${census.transactions.estimateLabeledDealValue} recorded amounts are labeled in the value note as an estimate or as not officially disclosed. A stored number is not, by itself, an official disclosure.`
    : "";
  const zero = census.transactions.dealValueZero > 0
    ? ` ${census.transactions.dealValueZero} deals record a value of zero.`
    : "";

  return (
    `${origin.version}. ${origin.rows} ` +
    `${medBiotech.deals} medicine-and-biotech targets and ` +
    `${consumerHealth.deals} consumer-health targets.${unassigned} ` +
    `${census.companies.catalog} catalog companies are tracked entities; ` +
    `${census.acquirers.count} acquirers are counted separately and are not added to the company total.${overlap} ` +
    `${omitted}${estimates}${zero} ${origin.outside} This is not a market census.`
  );
}

/** Short honesty line for the global bar. Same census as the homepage note. */
export function formatPublicDatasetStatusLine(
  census: PublicDatasetCensus,
): string {
  const version = census.version ?? "version unavailable";
  const updated = census.lastSubstantiveUpdate ?? "update date unavailable";
  const origin = census.source === "database"
    ? `Database copy ${version} · not the committed file`
    : census.source === "curated_verified_file"
    ? `Curated file ${version}`
    : `Loaded dataset ${version} · source mode not recorded`;
  return (
    `${origin} · updated ${updated} · ` +
    `${census.transactions.total} verified deals ` +
    `(${census.scopes.medBiotech.deals} medicine and biotech, ` +
    `${census.scopes.consumerHealth.deals} consumer health) · ` +
    `${census.companies.catalog} catalog companies · ` +
    `${census.acquirers.count} acquirers · not live market data`
  );
}

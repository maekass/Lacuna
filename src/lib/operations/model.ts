import type {
  VerifiedAcquisition,
  VerifiedDataset,
} from "@/lib/data/datasetTypes";
import { medianDisclosedDealValueM } from "@/lib/data/sectorDealIntel";
import { recordedConsiderationIsDisclosed } from "@/lib/deals/dealDossierCopy";

/**
 * A sector operating sheet publishes a median only at this many disclosed prices.
 * Below the floor the sheet keeps counts and leaves the median blank.
 */
export const SECTOR_SHEET_MIN_DISCLOSED = 3;

/**
 * The review checks are piloted on acquirers with at least this many verified deals,
 * where the same steps repeat, before they are read as the file-wide standard.
 */
export const PILOT_MIN_DEALS = 2;

const DAY_MS = 86_400_000;

export type ConsiderationState =
  | "disclosed"
  | "unofficial"
  | "withheld"
  | "unrecorded";

export type SectorSheet = "issued" | "withheld";

export interface OperationsFileCounts {
  deals: number;
  disclosed: number;
  /** A stored number the note does not treat as disclosed consideration. */
  unofficial: number;
  withheld: number;
  unrecorded: number;
  closeRecorded: number;
  closeMissing: number;
  closeBeforeAnnouncement: number;
}

export interface OperationsSectorRow {
  sector: string;
  deals: number;
  disclosed: number;
  closeRecorded: number;
  sheet: SectorSheet;
  /** Blank when the sheet is withheld. USD millions. */
  medianDisclosedUsdMillions: number | null;
}

export interface OperationsAcquirerRow {
  acquirerId: string;
  acquirerName: string;
  /** Other names recorded on this id, most common name excluded. */
  alsoRecordedAs: readonly string[];
  deals: number;
  disclosed: number;
  closeRecorded: number;
  pilot: boolean;
}

export interface OperationsStage {
  id: "intake" | "consideration" | "close" | "sector-sheet";
  label: string;
  rule: string;
  fullFile: number;
  pilot: number;
}

export interface OperationsPriority {
  id: string;
  title: string;
  blockedRows: number;
  question: string;
  nextStep: string;
}

export interface OperationsConstraint {
  id: string;
  text: string;
}

export interface OperationsModel {
  asOf: string;
  acquirerCount: number;
  sectorCount: number;
  file: OperationsFileCounts;
  /** USD millions. Null when no price is disclosed. */
  medianDisclosedUsdMillions: number | null;
  /** Days. Null when no usable announcement-to-close pair exists. */
  medianCloseLagDays: number | null;
  closeLagSample: number;
  sectors: readonly OperationsSectorRow[];
  acquirers: readonly OperationsAcquirerRow[];
  pilotAcquirers: number;
  pilotDeals: number;
  stages: readonly OperationsStage[];
  priorities: readonly OperationsPriority[];
  constraints: readonly OperationsConstraint[];
}

interface DealFact {
  acquirerId: string;
  sector: string;
  consideration: ConsiderationState;
  closeRecorded: boolean;
  lagDays: number | null;
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day;
}

/**
 * Whole days from announcement to close, using UTC dates.
 * Returns null when either string is not a real `YYYY-MM-DD` calendar date.
 */
export function utcDaySpan(start: string, end: string): number | null {
  if (!isCalendarDate(start) || !isCalendarDate(end)) return null;
  const announced = Date.parse(`${start}T00:00:00Z`);
  const closed = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(announced) || Number.isNaN(closed)) return null;
  return Math.round((closed - announced) / DAY_MS);
}

/**
 * Catalog disclosure rule. A number the note calls an estimate, or not
 * disclosed, is unofficial and stays out of disclosed counts and medians.
 * A non-empty note with no number is a recorded withhold. An empty note
 * with no number is the same as a missing note.
 */
export function considerationState(
  deal: Pick<VerifiedAcquisition, "dealValue" | "dealValueNote">,
): ConsiderationState {
  if (typeof deal.dealValue === "number") {
    return recordedConsiderationIsDisclosed(deal.dealValue, deal.dealValueNote)
      ? "disclosed"
      : "unofficial";
  }
  if (typeof deal.dealValueNote === "string" && deal.dealValueNote !== "") {
    return "withheld";
  }
  return "unrecorded";
}

function compareCountThenName(
  left: { deals: number; name: string },
  right: { deals: number; name: string },
): number {
  return right.deals - left.deals || left.name.localeCompare(right.name);
}

/**
 * Operating picture of one verified file.
 * Counts and disclosed medians only. A missing price or close date stays blank.
 */
export function buildOperationsModel(
  dataset: VerifiedDataset,
): OperationsModel {
  const sectorByCompany = new Map(
    dataset.companies.map((company) => [company.id, company.sector]),
  );
  const facts: DealFact[] = dataset.acquisitions.map((deal) => {
    const closeRecorded = typeof deal.closedDate === "string" &&
      deal.closedDate.length > 0;
    return {
      acquirerId: deal.acquirerId,
      sector: sectorByCompany.get(deal.targetId) ?? "Unknown",
      consideration: considerationState(deal),
      closeRecorded,
      lagDays: closeRecorded
        ? utcDaySpan(deal.announcedDate, deal.closedDate!)
        : null,
    };
  });

  const deals = facts.length;
  const disclosed =
    facts.filter((fact) => fact.consideration === "disclosed").length;
  const unofficial =
    facts.filter((fact) => fact.consideration === "unofficial").length;
  const withheld =
    facts.filter((fact) => fact.consideration === "withheld").length;
  const unrecorded =
    facts.filter((fact) => fact.consideration === "unrecorded").length;
  const closeRecorded = facts.filter((fact) => fact.closeRecorded).length;
  const closeBeforeAnnouncement =
    facts.filter((fact) => fact.lagDays !== null && fact.lagDays < 0).length;
  const usableLags = facts
    .map((fact) => fact.lagDays)
    .filter((days): days is number => days !== null && days >= 0);
  const disclosedValues = dataset.acquisitions
    .filter((deal) => considerationState(deal) === "disclosed")
    .map((deal) => deal.dealValue)
    .filter((value): value is number => typeof value === "number");

  const dealsByAcquirer = new Map<string, number>();
  for (const fact of facts) {
    dealsByAcquirer.set(
      fact.acquirerId,
      (dealsByAcquirer.get(fact.acquirerId) ?? 0) + 1,
    );
  }
  const pilotIds = new Set(
    [...dealsByAcquirer.entries()]
      .filter(([, count]) => count >= PILOT_MIN_DEALS)
      .map(([id]) => id),
  );

  const sectorBuckets = new Map<
    string,
    {
      deals: number;
      disclosed: number;
      closeRecorded: number;
      values: number[];
    }
  >();
  dataset.acquisitions.forEach((deal, index) => {
    const fact = facts[index]!;
    const bucket = sectorBuckets.get(fact.sector) ?? {
      deals: 0,
      disclosed: 0,
      closeRecorded: 0,
      values: [],
    };
    bucket.deals += 1;
    if (fact.consideration === "disclosed") {
      bucket.disclosed += 1;
      if (typeof deal.dealValue === "number") {
        bucket.values.push(deal.dealValue);
      }
    }
    if (fact.closeRecorded) bucket.closeRecorded += 1;
    sectorBuckets.set(fact.sector, bucket);
  });

  const sectors: OperationsSectorRow[] = [...sectorBuckets.entries()]
    .map(([sector, bucket]) => {
      const sheet: SectorSheet = bucket.disclosed >= SECTOR_SHEET_MIN_DISCLOSED
        ? "issued"
        : "withheld";
      return {
        sector,
        deals: bucket.deals,
        disclosed: bucket.disclosed,
        closeRecorded: bucket.closeRecorded,
        sheet,
        medianDisclosedUsdMillions: sheet === "issued"
          ? medianDisclosedDealValueM(bucket.values)
          : null,
      };
    })
    .sort((left, right) =>
      compareCountThenName(
        { deals: left.deals, name: left.sector },
        { deals: right.deals, name: right.sector },
      )
    );

  const issuedSectors = new Set(
    sectors.filter((row) => row.sheet === "issued").map((row) => row.sector),
  );

  const acquirerBuckets = new Map<
    string,
    {
      names: Map<string, number>;
      deals: number;
      disclosed: number;
      closeRecorded: number;
    }
  >();
  dataset.acquisitions.forEach((deal, index) => {
    const fact = facts[index]!;
    const bucket = acquirerBuckets.get(deal.acquirerId) ?? {
      names: new Map<string, number>(),
      deals: 0,
      disclosed: 0,
      closeRecorded: 0,
    };
    bucket.names.set(
      deal.acquirerName,
      (bucket.names.get(deal.acquirerName) ?? 0) + 1,
    );
    bucket.deals += 1;
    if (fact.consideration === "disclosed") bucket.disclosed += 1;
    if (fact.closeRecorded) bucket.closeRecorded += 1;
    acquirerBuckets.set(deal.acquirerId, bucket);
  });

  const acquirers: OperationsAcquirerRow[] = [...acquirerBuckets.entries()]
    .map(([acquirerId, bucket]) => {
      const ranked = [...bucket.names.entries()].sort((left, right) =>
        right[1] - left[1] || left[0].localeCompare(right[0])
      );
      const [primary] = ranked[0] ?? [acquirerId];
      return {
        acquirerId,
        acquirerName: primary,
        alsoRecordedAs: ranked.slice(1).map(([name]) => name),
        deals: bucket.deals,
        disclosed: bucket.disclosed,
        closeRecorded: bucket.closeRecorded,
        pilot: pilotIds.has(acquirerId),
      };
    })
    .sort((left, right) =>
      right.deals - left.deals ||
      left.acquirerId.localeCompare(right.acquirerId)
    );

  const pilotFacts = facts.filter((fact) => pilotIds.has(fact.acquirerId));
  const countWhere = (
    rows: readonly DealFact[],
    pass: (fact: DealFact) => boolean,
  ) => rows.filter(pass).length;

  const stages: OperationsStage[] = [
    {
      id: "intake",
      label: "Intake",
      rule: "The row is in the verified file.",
      fullFile: deals,
      pilot: pilotFacts.length,
    },
    {
      id: "consideration",
      label: "Consideration recorded",
      rule:
        "The row has a disclosed price, an unofficial estimate, or a withhold note.",
      fullFile: countWhere(
        facts,
        (fact) => fact.consideration !== "unrecorded",
      ),
      pilot: countWhere(
        pilotFacts,
        (fact) => fact.consideration !== "unrecorded",
      ),
    },
    {
      id: "close",
      label: "Close date recorded",
      rule: "closedDate is present. A blank date stays blank.",
      fullFile: closeRecorded,
      pilot: countWhere(pilotFacts, (fact) => fact.closeRecorded),
    },
    {
      id: "sector-sheet",
      label: "Sector sheet",
      rule:
        `The sector has at least ${SECTOR_SHEET_MIN_DISCLOSED} disclosed prices. Below that, the sheet keeps counts and leaves the median blank.`,
      fullFile: countWhere(facts, (fact) => issuedSectors.has(fact.sector)),
      pilot: countWhere(
        pilotFacts,
        (fact) => issuedSectors.has(fact.sector),
      ),
    },
  ];

  const thinDeals = countWhere(
    facts,
    (fact) => !issuedSectors.has(fact.sector),
  );
  const priorities: OperationsPriority[] = [
    {
      id: "consideration-unrecorded",
      title: "Record consideration",
      blockedRows: unrecorded,
      question:
        "A price median cannot include a row that has neither a number nor a withhold note.",
      nextStep:
        "Add dealValue from a filing or press release, or add dealValueNote when the source withholds the price.",
    },
    {
      id: "close-date-missing",
      title: "Record close dates",
      blockedRows: deals - closeRecorded,
      question: "Cycle time cannot include a row with no closedDate.",
      nextStep:
        "Add closedDate only from a completion filing or release. Leave the cell blank until then.",
    },
    {
      id: "close-before-announcement",
      title: "Repair close dates that precede the announcement",
      blockedRows: closeBeforeAnnouncement,
      question: "A negative span cannot enter the cycle-time median.",
      nextStep:
        "Check both dates against the source and correct the one that disagrees.",
    },
    {
      id: "sector-sheet-withheld",
      title: "Hold thin sector medians",
      blockedRows: thinDeals,
      question:
        `A sector median stays blank while the sector has fewer than ${SECTOR_SHEET_MIN_DISCLOSED} disclosed prices.`,
      nextStep:
        "Publish the counts. Leave the median blank until the disclosed-price count reaches the floor. Keep each sector's prices in that sector.",
    },
  ]
    .filter((item) => item.blockedRows > 0)
    .sort((left, right) =>
      right.blockedRows - left.blockedRows || left.id.localeCompare(right.id)
    );

  const renamed = acquirers.filter((row) => row.alsoRecordedAs.length > 0);
  const constraints: OperationsConstraint[] = [
    {
      id: "withheld-prices",
      text: withheld === 0
        ? "No row currently records a withheld price."
        : `${withheld} rows record a withheld price in dealValueNote. Those rows stay out of medians and sums.`,
    },
    {
      id: "unofficial-estimates",
      text: unofficial === 0
        ? "No row stores a number the catalog keeps out of disclosed consideration."
        : `${unofficial} rows store a number the note does not treat as disclosed consideration. Those amounts stay out of disclosed counts and medians.`,
    },
    {
      id: "acquirer-names",
      text: renamed.length === 0
        ? "Each acquirer id is recorded under one name."
        : `${renamed.length} acquirer ids are recorded under more than one name. Load is grouped by id, and the sheet uses the most common name.`,
    },
    {
      id: "sector-floor",
      text:
        `A sector median is published when the sector has at least ${SECTOR_SHEET_MIN_DISCLOSED} disclosed prices.`,
    },
    {
      id: "median-rule",
      text:
        "An even count uses the mean of the two central observations. An empty sample stays blank.",
    },
  ];

  return {
    asOf: dataset.provenance.lastUpdated,
    acquirerCount: acquirerBuckets.size,
    sectorCount: sectorBuckets.size,
    file: {
      deals,
      disclosed,
      unofficial,
      withheld,
      unrecorded,
      closeRecorded,
      closeMissing: deals - closeRecorded,
      closeBeforeAnnouncement,
    },
    medianDisclosedUsdMillions: medianDisclosedDealValueM(disclosedValues),
    medianCloseLagDays: medianDisclosedDealValueM(usableLags),
    closeLagSample: usableLags.length,
    sectors,
    acquirers,
    pilotAcquirers: pilotIds.size,
    pilotDeals: pilotFacts.length,
    stages,
    priorities,
    constraints,
  };
}

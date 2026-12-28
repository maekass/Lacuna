import {
  PILOT_MIN_DEALS,
  SECTOR_SHEET_MIN_DISCLOSED,
} from "@/lib/operations/model";

/**
 * Named read of the verified Postgres schema
 * (`db/migrations/001_verified_dataset.sql`).
 * The parity test runs this text. The operating picture shows the same text.
 */
export interface OperationsQuery {
  id: string;
  purpose: string;
  sql: string;
}

/**
 * Note phrases that keep a stored number from counting as disclosed.
 * Same phrases as `recordedConsiderationIsDisclosed` in dealDossierCopy.
 * `estimated` is a whole word: a letter or digit on either side does not count.
 * Underscore is a LIKE wildcard here, so `_estimated` is treated as a boundary.
 * `LIKE` is used so the parity database can run the same text as Postgres.
 */
const BLOCKING_PHRASES = [
  "not officially disclosed",
  "not publicly disclosed",
  "not fully disclosed",
  "terms not disclosed",
  "value not disclosed",
] as const;

const WORD_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";

function sqlColumn(column: string): string {
  if (!/^[a-z_]+(\.[a-z_]+)?$/.test(column)) {
    throw new Error(`unsafe sql column ${column}`);
  }
  return column;
}

function noteLike(column: string, pattern: string): string {
  return `LOWER(COALESCE(${column}, '')) LIKE '${pattern}'`;
}

function estimatedWordSql(column: string): string {
  const note = `LOWER(COALESCE(${column}, ''))`;
  const glued = [...WORD_CHARS].flatMap((ch) => [
    `${note} LIKE '%${ch}estimated%'`,
    `${note} LIKE '%estimated${ch}%'`,
  ]);
  return `(${note} LIKE '%estimated%' AND NOT (${glued.join(" OR ")}))`;
}

/** SQL for a note that blocks official disclosure. */
export function noteBlocksDisclosureSql(noteColumn: string): string {
  const column = sqlColumn(noteColumn);
  const phrases = BLOCKING_PHRASES.map((phrase) =>
    noteLike(column, `%${phrase}%`)
  );
  return [...phrases, estimatedWordSql(column)].join(" OR ");
}

/** SQL for a numeric amount the catalog treats as disclosed consideration. */
export function disclosedPriceSql(
  valueColumn: string,
  noteColumn: string,
): string {
  const value = sqlColumn(valueColumn);
  return `${value} IS NOT NULL AND NOT (${
    noteBlocksDisclosureSql(noteColumn)
  })`;
}

/** File-level counts. A withheld price is a note with no number. */
export const COVERAGE_SQL = `SELECT
  COUNT(*) AS deals,
  SUM(CASE WHEN ${
  disclosedPriceSql("deal_value", "deal_value_note")
} THEN 1 ELSE 0 END) AS disclosed,
  SUM(CASE
    WHEN deal_value IS NOT NULL AND (${
  noteBlocksDisclosureSql("deal_value_note")
}) THEN 1
    ELSE 0
  END) AS unofficial,
  SUM(CASE
    WHEN deal_value IS NULL AND COALESCE(deal_value_note, '') <> '' THEN 1
    ELSE 0
  END) AS withheld,
  SUM(CASE
    WHEN deal_value IS NULL AND COALESCE(deal_value_note, '') = '' THEN 1
    ELSE 0
  END) AS unrecorded,
  SUM(CASE WHEN closed_date IS NOT NULL THEN 1 ELSE 0 END) AS close_recorded
FROM acquisitions`;

/** One row per target sector, joined through the company id. */
export const SECTOR_SQL = `SELECT
  c.sector AS sector,
  COUNT(*) AS deals,
  SUM(CASE WHEN ${
  disclosedPriceSql("a.deal_value", "a.deal_value_note")
} THEN 1 ELSE 0 END) AS disclosed,
  SUM(CASE WHEN a.closed_date IS NOT NULL THEN 1 ELSE 0 END) AS close_recorded
FROM acquisitions a
JOIN companies c ON c.id = a.target_id
GROUP BY c.sector
ORDER BY deals DESC, c.sector ASC`;

/**
 * One row per acquirer id.
 * A few ids are stored under more than one display name, so the name is not
 * part of the group. The model picks the most common name for the sheet.
 */
export const ACQUIRER_SQL = `SELECT
  acquirer_id,
  COUNT(*) AS deals,
  SUM(CASE WHEN ${
  disclosedPriceSql("deal_value", "deal_value_note")
} THEN 1 ELSE 0 END) AS disclosed,
  SUM(CASE WHEN closed_date IS NOT NULL THEN 1 ELSE 0 END) AS close_recorded
FROM acquisitions
GROUP BY acquirer_id
ORDER BY deals DESC, acquirer_id ASC`;

/**
 * Date pairs for cycle time.
 * The median uses the shared even-n rule, which is the mean of the two
 * central observations, so the day span is finished outside SQL.
 */
export const CLOSE_PAIRS_SQL = `SELECT
  id,
  announced_date,
  closed_date
FROM acquisitions
WHERE closed_date IS NOT NULL
ORDER BY id`;

/** Disclosed prices, in USD millions, for the same even-n median. */
export const DISCLOSED_VALUES_SQL = `SELECT deal_value
FROM acquisitions
WHERE ${disclosedPriceSql("deal_value", "deal_value_note")}
ORDER BY deal_value`;

function sqlInt(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer`);
  }
  return value;
}

/** Acquirers that qualify for the pilot cohort. */
export function pilotAcquirerSql(minDeals: number): string {
  const floor = sqlInt(minDeals, "minDeals");
  return `SELECT acquirer_id
FROM (
  SELECT acquirer_id, COUNT(*) AS deals
  FROM acquisitions
  GROUP BY acquirer_id
) counts
WHERE deals >= ${floor}
ORDER BY acquirer_id`;
}

/** Sectors whose disclosed-price count is below the sheet rule. */
export function sectorSheetBacklogSql(minDisclosed: number): string {
  const floor = sqlInt(minDisclosed, "minDisclosed");
  return `SELECT sector, disclosed
FROM (
  SELECT
    c.sector AS sector,
    SUM(CASE WHEN ${
    disclosedPriceSql("a.deal_value", "a.deal_value_note")
  } THEN 1 ELSE 0 END) AS disclosed
  FROM acquisitions a
  JOIN companies c ON c.id = a.target_id
  GROUP BY c.sector
) sectors
WHERE disclosed < ${floor}
ORDER BY sector ASC`;
}

/** Queries the page, the download, and the parity test share. */
export function operationsQueries(): readonly OperationsQuery[] {
  return [
    {
      id: "coverage",
      purpose:
        "Count deals, disclosed prices, withhold notes, and close dates.",
      sql: COVERAGE_SQL,
    },
    {
      id: "sectors",
      purpose: "Count deals, disclosed prices, and close dates by sector.",
      sql: SECTOR_SQL,
    },
    {
      id: "acquirers",
      purpose: "Count deals, disclosed prices, and close dates by acquirer.",
      sql: ACQUIRER_SQL,
    },
    {
      id: "close-pairs",
      purpose:
        "List announcement and close dates so cycle time uses recorded pairs only.",
      sql: CLOSE_PAIRS_SQL,
    },
    {
      id: "disclosed-values",
      purpose:
        "List disclosed prices. The median is the mean of the two central observations when the count is even.",
      sql: DISCLOSED_VALUES_SQL,
    },
    {
      id: "pilot-acquirers",
      purpose:
        `List acquirers with at least ${PILOT_MIN_DEALS} verified deals. That cohort is the pilot.`,
      sql: pilotAcquirerSql(PILOT_MIN_DEALS),
    },
    {
      id: "sector-sheet-backlog",
      purpose:
        `List sectors with fewer than ${SECTOR_SHEET_MIN_DISCLOSED} disclosed prices. Those medians stay blank.`,
      sql: sectorSheetBacklogSql(SECTOR_SHEET_MIN_DISCLOSED),
    },
  ];
}

/** One script an analyst can run against the verified schema. */
export function operationsSqlScript(): string {
  const blocks = operationsQueries().map((query) =>
    `-- ${query.id}\n-- ${query.purpose}\n${query.sql};`
  );
  return [
    "-- Lacuna operating picture",
    "-- Reads acquisitions and companies. Does not fill a missing price or close date.",
    ...blocks,
  ].join("\n\n");
}

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import { seedVerifiedPgMem } from "../../helpers/seedVerifiedPgMem";
import type {
  VerifiedAcquisition,
  VerifiedCompany,
  VerifiedDataset,
} from "@/lib/data/datasetSchema";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { medianDisclosedDealValueM } from "@/lib/data/sectorDealIntel";
import { stakeholderBrief } from "@/lib/operations/brief";
import {
  buildOperationsModel,
  considerationState,
  type OperationsModel,
  SECTOR_SHEET_MIN_DISCLOSED,
  utcDaySpan,
} from "@/lib/operations/model";
import {
  COVERAGE_SQL,
  noteBlocksDisclosureSql,
  operationsQueries,
  operationsSqlScript,
  pilotAcquirerSql,
  sectorSheetBacklogSql,
} from "@/lib/operations/queries";
import { recordedConsiderationIsDisclosed } from "@/lib/deals/dealDossierCopy";
import { operationsSpreadsheet } from "@/lib/operations/spreadsheet";

function num(value: unknown): number {
  const parsed = typeof value === "bigint" ? Number(value) : Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`expected a number, received ${String(value)}`);
  }
  return parsed;
}

function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value);
  const match = text.match(/\d{4}-\d{2}-\d{2}/);
  if (!match) throw new Error(`expected a date, received ${text}`);
  return match[0]!;
}

function company(id: string, sector: string): VerifiedCompany {
  return {
    id,
    name: id,
    sector,
    stage: "Commercial",
    foundedPrecision: "unknown",
    catalogEntryReason: "unknown",
    catalogEntryDate: null,
    outcomeType: "unknown",
  };
}

function deal(
  patch: Partial<VerifiedAcquisition> & Pick<VerifiedAcquisition, "id">,
): VerifiedAcquisition {
  return {
    targetId: "c1",
    acquirerId: "a1",
    targetName: "Target",
    acquirerName: "Acquirer",
    announcedDate: "2020-01-01",
    dealType: "Acquisition",
    source: "https://example.com/filing",
    strategicRationale: "Recorded rationale.",
    ...patch,
  };
}

function dataset(
  acquisitions: VerifiedAcquisition[],
  companies: VerifiedCompany[] = [company("c1", "Fertility")],
): VerifiedDataset {
  return {
    provenance: {
      lastUpdated: "2026-01-15",
      sources: [],
      notes: [],
      purpose: "test",
      disclaimer: "test",
    },
    companies,
    acquirers: [],
    acquisitions,
  };
}

describe("operating picture", () => {
  it("counts a UTC day span without shifting the calendar date", () => {
    expect(utcDaySpan("2024-01-01", "2024-01-02")).toBe(1);
    expect(utcDaySpan("2024-01-02", "2024-01-01")).toBe(-1);
    expect(utcDaySpan("January 1", "2024-01-02")).toBeNull();
    expect(utcDaySpan("2024-02-31", "2024-03-01")).toBeNull();
    expect(utcDaySpan("2023-02-29", "2023-03-01")).toBeNull();
    expect(utcDaySpan("2024-02-29", "2024-03-01")).toBe(1);
  });

  it("uses the even-n median and leaves thin sector medians blank", () => {
    const model = buildOperationsModel(dataset([
      deal({
        id: "d1",
        dealValue: 10,
        closedDate: "2020-01-11",
      }),
      deal({
        id: "d2",
        dealValue: 30,
        closedDate: "2020-01-31",
        targetName: "=cmd",
      }),
    ]));
    expect(model.medianDisclosedUsdMillions).toBe(20);
    expect(model.medianCloseLagDays).toBe(20);
    expect(model.closeLagSample).toBe(2);
    expect(model.sectors[0]?.sheet).toBe("withheld");
    expect(model.sectors[0]?.medianDisclosedUsdMillions).toBeNull();
    expect(model.pilotDeals).toBe(2);
    expect(model.priorities.map((item) => item.id)).toEqual([
      "sector-sheet-withheld",
    ]);
  });

  it("queues a row that records neither a price nor a withhold note", () => {
    const model = buildOperationsModel(dataset([
      deal({ id: "d1", dealValueNote: "" }),
    ]));
    expect(model.file.unrecorded).toBe(1);
    expect(model.priorities.map((item) => item.id)).toEqual([
      "close-date-missing",
      "consideration-unrecorded",
      "sector-sheet-withheld",
    ]);
    expect(model.medianDisclosedUsdMillions).toBeNull();
    expect(model.medianCloseLagDays).toBeNull();
  });

  it("keeps a negative close span out of the cycle-time median", () => {
    const model = buildOperationsModel(dataset([
      deal({
        id: "d1",
        dealValue: 5,
        announcedDate: "2020-02-01",
        closedDate: "2020-01-01",
      }),
    ]));
    expect(model.file.closeBeforeAnnouncement).toBe(1);
    expect(model.closeLagSample).toBe(0);
    expect(model.medianCloseLagDays).toBeNull();
    expect(
      model.priorities.some((item) => item.id === "close-before-announcement"),
    ).toBe(true);
  });

  it("orders the queue by blocked rows and states the file date in the brief", () => {
    const file = getStaticVerifiedDataset();
    const model = buildOperationsModel(file);
    expect(
      model.file.disclosed + model.file.unofficial + model.file.withheld +
        model.file.unrecorded,
    ).toBe(model.file.deals);
    expect(model.file.closeRecorded + model.file.closeMissing).toBe(
      model.file.deals,
    );
    const blocked = model.priorities.map((item) => item.blockedRows);
    expect(blocked).toEqual([...blocked].sort((a, b) => b - a));
    for (const sector of model.sectors) {
      if (sector.disclosed >= SECTOR_SHEET_MIN_DISCLOSED) {
        expect(sector.sheet).toBe("issued");
        expect(sector.medianDisclosedUsdMillions).not.toBeNull();
      } else {
        expect(sector.sheet).toBe("withheld");
        expect(sector.medianDisclosedUsdMillions).toBeNull();
      }
    }
    expect(
      model.acquirers
        .filter((row) => row.alsoRecordedAs.length > 0)
        .map((row) => row.acquirerId)
        .sort(),
    ).toEqual([
      "acquirer-coopersurgical",
      "acquirer-kkr",
      "acquirer-organon",
    ]);
    const brief = stakeholderBrief(model).join(" ");
    expect(brief).toContain(model.asOf);
    expect(brief).toContain(`${model.file.deals} acquisitions`);
    expect(brief).toContain(`n=${model.file.disclosed}`);
  });

  it("writes a sheet a filter can rebuild, with thin medians blank", () => {
    const file = getStaticVerifiedDataset();
    const model = buildOperationsModel(file);
    const csv = operationsSpreadsheet(file);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("section,entity,metric,value,unit,note");
    const summaryDeals = lines.find((line) =>
      line.startsWith('"summary","file","deals"')
    );
    expect(summaryDeals).toContain(`"${model.file.deals}"`);
    const thin = model.sectors.find((sector) => sector.sheet === "withheld");
    expect(thin).toBeDefined();
    const medianLine = lines.find((line) =>
      line.startsWith(`"sector","${thin!.sector}","median_disclosed"`)
    );
    expect(medianLine).toContain(
      '"Insufficient disclosed data. Sheet withheld."',
    );
    expect(medianLine).toContain(',"",');
    const hostile = operationsSpreadsheet(dataset([
      deal({ id: "d1", targetName: "=cmd", dealValue: 1 }),
    ]));
    expect(hostile).toContain(`"'=cmd"`);
  });

  it("treats an estimated note as unofficial and keeps a lookalike word disclosed", () => {
    expect(considerationState({
      dealValue: 8,
      dealValueNote: "Estimated range",
    })).toBe("unofficial");
    expect(considerationState({
      dealValue: 8,
      dealValueNote: "estimatedly sourced cash",
    })).toBe("disclosed");
  });

  it("keeps unofficial estimates out of disclosed medians and sector sheets", () => {
    const model = buildOperationsModel(dataset(
      [
        deal({
          id: "d1",
          dealValue: 10,
          dealValueNote: "Cash consideration",
        }),
        deal({
          id: "d2",
          dealValue: 30,
          dealValueNote: "Cash consideration",
        }),
        deal({
          id: "d3",
          dealValue: 999,
          dealValueNote:
            "Estimated acquisition price (not officially disclosed)",
        }),
      ],
      [company("c1", "General Wellness")],
    ));
    expect(model.file.disclosed).toBe(2);
    expect(model.file.unofficial).toBe(1);
    expect(model.medianDisclosedUsdMillions).toBe(20);
    expect(model.sectors[0]?.disclosed).toBe(2);
    expect(model.sectors[0]?.sheet).toBe("withheld");
    expect(model.sectors[0]?.medianDisclosedUsdMillions).toBeNull();
  });

  it("leaves the two catalog estimates out of the verified file median", () => {
    const file = getStaticVerifiedDataset();
    const model = buildOperationsModel(file);
    const unofficial = file.acquisitions
      .filter((item) => considerationState(item) === "unofficial")
      .map((item) => item.id);
    expect(unofficial).toEqual(["deal2", "deal3"]);
    const wellness = model.sectors.find((sector) =>
      sector.sector === "General Wellness"
    );
    expect(wellness?.sheet).toBe("withheld");
    expect(wellness?.medianDisclosedUsdMillions).toBeNull();
    const lines = operationsSpreadsheet(file).split("\n");
    const forendo = lines.find((line) =>
      line.startsWith('"deal","deal15","disclosed_value"')
    );
    expect(forendo).toContain('"75"');
    expect(forendo).toContain("$75M upfront");
    const nurxDisclosed = lines.find((line) =>
      line.startsWith('"deal","deal3","disclosed_value"')
    );
    expect(nurxDisclosed).toContain(',"",');
    const nurxAmount = lines.find((line) =>
      line.startsWith('"deal","deal3","recorded_amount"')
    );
    expect(nurxAmount).toContain('"300"');
    expect(nurxAmount).toContain("not officially disclosed");
    const ro = model.acquirers.find((row) => row.acquirerId === "acquirer-ro");
    expect(ro).toBeDefined();
    const roDisclosed = lines.find((line) =>
      line.startsWith(`"acquirer","${ro!.acquirerName}","disclosed_prices"`)
    );
    const roCloses = lines.find((line) =>
      line.startsWith(`"acquirer","${ro!.acquirerName}","close_dates"`)
    );
    expect(roDisclosed).toContain(`"${ro!.disclosed}"`);
    expect(roCloses).toContain(`"${ro!.closeRecorded}"`);
  });
});

describe("operating SQL matches the model", () => {
  let pool: Pool;
  let teardown: () => Promise<void>;
  let model: OperationsModel;

  beforeAll(async () => {
    const seeded = await seedVerifiedPgMem();
    pool = seeded.pool;
    teardown = seeded.teardown;
    model = buildOperationsModel(seeded.dataset);
  });

  afterAll(async () => {
    await teardown();
  });

  it("ships the same SQL the parity check runs", () => {
    const script = operationsSqlScript();
    for (const query of operationsQueries()) {
      expect(script).toContain(query.sql);
    }
    expect(script).toContain(COVERAGE_SQL);
    expect(() => pilotAcquirerSql(1.5)).toThrow(/integer/);
  });

  it("classifies estimated notes the same way as the catalog rule", async () => {
    const notes = [
      "Estimated",
      "Estimated.",
      "estimated-price",
      "Estimated: ~$150M",
      "The price is estimated;",
      "estimatedly sourced cash",
      "unestimated",
      "Cash consideration",
      "not officially disclosed",
    ];
    const values = notes.map((note) => `('${note.replace(/'/g, "''")}')`).join(
      ", ",
    );
    const result = await pool.query(
      `SELECT note, CASE WHEN ${
        noteBlocksDisclosureSql("note")
      } THEN 1 ELSE 0 END AS blocked
       FROM (VALUES ${values}) AS notes(note)`,
    );
    const rows = result.rows as Array<{ note: string; blocked: unknown }>;
    expect(rows).toHaveLength(notes.length);
    for (const row of rows) {
      const catalogBlocks = !recordedConsiderationIsDisclosed(1, row.note);
      expect(num(row.blocked) === 1).toBe(catalogBlocks);
    }
  });

  it("matches file counts", async () => {
    const result = await pool.query(COVERAGE_SQL);
    const row = result.rows[0] as Record<string, unknown>;
    expect(num(row.deals)).toBe(model.file.deals);
    expect(num(row.disclosed)).toBe(model.file.disclosed);
    expect(num(row.unofficial)).toBe(model.file.unofficial);
    expect(num(row.withheld)).toBe(model.file.withheld);
    expect(num(row.unrecorded)).toBe(model.file.unrecorded);
    expect(num(row.close_recorded)).toBe(model.file.closeRecorded);
  });

  it("matches sector counts and the withheld-sheet list", async () => {
    const result = await pool.query(
      operationsQueries().find((query) => query.id === "sectors")!.sql,
    );
    const rows = result.rows as Array<Record<string, unknown>>;
    expect(rows.map((row) => String(row.sector))).toEqual(
      model.sectors.map((sector) => sector.sector),
    );
    for (const [index, row] of rows.entries()) {
      const sector = model.sectors[index]!;
      expect(num(row.deals)).toBe(sector.deals);
      expect(num(row.disclosed)).toBe(sector.disclosed);
      expect(num(row.close_recorded)).toBe(sector.closeRecorded);
    }
    const backlog = await pool.query(sectorSheetBacklogSql(
      SECTOR_SHEET_MIN_DISCLOSED,
    ));
    const names = (backlog.rows as Array<Record<string, unknown>>).map((row) =>
      String(row.sector)
    );
    expect(names).toEqual(
      model.sectors
        .filter((sector) => sector.sheet === "withheld")
        .map((sector) => sector.sector)
        .sort((a, b) => a.localeCompare(b)),
    );
  });

  it("matches acquirer load and the pilot cohort", async () => {
    const result = await pool.query(
      operationsQueries().find((query) => query.id === "acquirers")!.sql,
    );
    const rows = result.rows as Array<Record<string, unknown>>;
    expect(rows.map((row) => String(row.acquirer_id))).toEqual(
      model.acquirers.map((acquirer) => acquirer.acquirerId),
    );
    const pilot = await pool.query(
      operationsQueries().find((query) => query.id === "pilot-acquirers")!.sql,
    );
    const ids = (pilot.rows as Array<Record<string, unknown>>)
      .map((row) => String(row.acquirer_id))
      .sort();
    expect(ids).toEqual(
      model.acquirers
        .filter((acquirer) => acquirer.pilot)
        .map((acquirer) => acquirer.acquirerId)
        .sort(),
    );
  });

  it("matches the disclosed-price median and the close-lag median", async () => {
    const prices = await pool.query(
      operationsQueries().find((query) => query.id === "disclosed-values")!.sql,
    );
    const values = (prices.rows as Array<Record<string, unknown>>).map((row) =>
      num(row.deal_value)
    );
    expect(medianDisclosedDealValueM(values)).toBe(
      model.medianDisclosedUsdMillions,
    );
    const pairs = await pool.query(
      operationsQueries().find((query) => query.id === "close-pairs")!.sql,
    );
    const lags = (pairs.rows as Array<Record<string, unknown>>)
      .map((row) =>
        utcDaySpan(isoDate(row.announced_date), isoDate(row.closed_date))
      )
      .filter((days): days is number => days !== null && days >= 0);
    expect(lags).toHaveLength(model.closeLagSample);
    expect(medianDisclosedDealValueM(lags)).toBe(model.medianCloseLagDays);
  });
});

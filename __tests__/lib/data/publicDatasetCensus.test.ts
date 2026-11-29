import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { VerifiedDataset } from "@/lib/data/datasetTypes";
import {
  buildPublicDatasetCensus,
  formatPublicDatasetNote,
  formatPublicDatasetStatusLine,
  publicDatasetTiles,
} from "@/lib/data/publicDatasetCensus";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { buildDealReadingGuide } from "@/lib/deals/dealReadingGuide";
import { assessPrimaryResearchPath } from "@/lib/deals/primaryResearchPath";
import type { DealDetail } from "@/lib/deals/dealTypes";
import { formatPublicSecIngestStatus } from "@/lib/ingestion/publicSecStatus";

function company(
  id: string,
  name: string,
  sector: string,
): VerifiedDataset["companies"][number] {
  return {
    id,
    name,
    sector,
    stage: "Unknown",
    foundedPrecision: "unknown",
    catalogEntryReason: "unknown",
    catalogEntryDate: null,
    outcomeType: "unknown",
  };
}

function deal(
  id: string,
  targetId: string,
  announcedDate: string,
  dealValue?: number,
): VerifiedDataset["acquisitions"][number] {
  return {
    id,
    targetId,
    acquirerId: "buyer",
    targetName: targetId,
    acquirerName: "Buyer",
    announcedDate,
    dealValue,
    dealType: "Acquisition",
    source: "Synthetic filing",
    strategicRationale: "Synthetic rationale",
  };
}

function dataset(
  overrides: Partial<VerifiedDataset> = {},
): VerifiedDataset {
  return {
    provenance: {
      lastUpdated: "2026-10-19",
      datasetVersion: "v-test",
      sources: ["synthetic"],
      notes: [],
      purpose: "test",
      disclaimer: "synthetic",
    },
    companies: [
      company("t1", "Alpha", "Therapeutics"),
      company("t2", "Beta", "Therapeutics"),
      company("c1", "Gamma", "Wearables"),
    ],
    acquirers: [
      {
        id: "buyer",
        name: "Buyer",
        hq: "Test City",
        sector: "Healthcare",
      },
    ],
    acquisitions: [
      deal("d1", "t1", "2024-01-02", 10),
      deal("d2", "t2", "2025-06-01"),
      deal("d3", "c1", "2023-03-03", 0),
    ],
    ...overrides,
  };
}

describe("public dataset census", () => {
  it("labels the medicine subset instead of repeating one unlabeled total", () => {
    const census = buildPublicDatasetCensus(dataset());
    expect(census.transactions.total).toBe(3);
    expect(census.transactions.verified).toBe(3);
    expect(census.scopes.medBiotech.deals).toBe(2);
    expect(census.scopes.consumerHealth.deals).toBe(1);
    expect(census.scopes.unassignedDeals).toBe(0);
    expect(
      census.scopes.medBiotech.deals + census.scopes.consumerHealth.deals +
        census.scopes.unassignedDeals,
    ).toBe(census.transactions.total);

    const note = formatPublicDatasetNote(census);
    expect(note).toContain("3 verified deals");
    expect(note).toContain("2 medicine-and-biotech targets");
    expect(note).toContain("1 consumer-health targets");
    expect(note).toContain("v-test");
    expect(note).toContain("2026-10-19");
    expect(note).not.toMatch(/HIPAA|GDPR|Postgres/);

    const tiles = publicDatasetTiles(census);
    expect(tiles[0]?.value).toBe("3");
    expect(tiles[1]?.value).toBe("2");
    expect(tiles[1]?.label).toMatch(/Medicine/);
    expect(tiles[0]?.value).not.toBe(tiles[1]?.value);
  });

  it("keeps omitted values distinct from zero and reports duplicate ids", () => {
    const census = buildPublicDatasetCensus(dataset());
    expect(census.transactions.omittedDealValue).toBe(1);
    expect(census.transactions.dealValueZero).toBe(1);
    expect(census.transactions.recordedDealValue).toBe(1);
    expect(census.transactions.estimateLabeledDealValue).toBe(0);
    expect(formatPublicDatasetNote(census)).toContain("omitted, not zero");
    expect(formatPublicDatasetNote(census)).toContain("value of zero");

    const duplicated = dataset({
      acquisitions: [
        deal("d1", "t1", "2024-01-02", 10),
        deal("d1", "t1", "2024-02-02", 12),
      ],
    });
    const dupes = buildPublicDatasetCensus(duplicated);
    expect(dupes.duplicateIds.acquisitions).toEqual(["d1"]);
    expect(dupes.duplicateIds.targetIds).toEqual(["t1"]);
    expect(dupes.transactions.total).toBe(2);
  });

  it("does not invent an update date or a sample catalog", () => {
    const broken = dataset();
    broken.provenance = {
      ...broken.provenance,
      lastUpdated: "not-a-date",
      datasetVersion: "  ",
    };
    const census = buildPublicDatasetCensus(broken);
    expect(census.lastSubstantiveUpdateState).toBe("unavailable");
    expect(census.versionState).toBe("unavailable");
    expect(census.sectorRecordCount).toBeNull();
    const note = formatPublicDatasetNote(census);
    expect(note).toContain("update date unavailable");
    expect(note).toContain("version unavailable");
    expect(note).not.toMatch(/sample|fixture|PitchBook/i);
    expect(census.source).toBe("unspecified");
    expect(note).not.toContain("promoted into this file");
  });

  it("does not call an estimate-labeled amount an official disclosure", () => {
    const base = dataset();
    const priced = base.acquisitions[0];
    if (!priced) throw new Error("missing synthetic deal");
    const census = buildPublicDatasetCensus({
      ...base,
      acquisitions: [
        {
          ...priced,
          dealValueNote:
            "Estimated acquisition price ~$10M (not officially disclosed)",
        },
        ...base.acquisitions.slice(1),
      ],
    }, { dataMode: "static" });
    expect(census.source).toBe("curated_verified_file");
    expect(census.transactions.estimateLabeledDealValue).toBe(1);
    expect(census.transactions.recordedDealValue).toBe(1);
    const note = formatPublicDatasetNote(census);
    expect(note).toContain("Curated file");
    expect(note).toContain("not officially disclosed");
    expect(note).not.toContain("no disclosed value");

    const database = buildPublicDatasetCensus(base, { dataMode: "db" });
    const databaseNote = formatPublicDatasetNote(database);
    expect(database.source).toBe("database");
    expect(databaseNote).toContain("database copy");
    expect(databaseNote).not.toContain("promoted into this file");
    expect(formatPublicDatasetStatusLine(database)).toContain(
      "not the committed file",
    );
  });

  it("counts a sector inside an explicit file-dated window", () => {
    const base = dataset();
    const census = buildPublicDatasetCensus({
      ...base,
      companies: [...base.companies, company("t3", "Delta", "Therapeutics")],
      acquisitions: [
        ...base.acquisitions,
        deal("d4", "t3", "2026-02-02", 4),
      ],
    });
    expect(census.sectorRecordCount).toMatchObject({
      sector: "Therapeutics",
      count: 3,
      windowStart: "2022-01-01",
      windowEnd: "2026-10-19",
    });
    expect(census.sectorRecordCount?.definition).not.toMatch(/velocity/i);
  });
});

describe("homepage count regression", () => {
  it("uses one census for the full file and the medicine subset", () => {
    const census = buildPublicDatasetCensus(getStaticVerifiedDataset(), {
      dataMode: "static",
    });
    expect(
      census.scopes.medBiotech.deals + census.scopes.consumerHealth.deals +
        census.scopes.unassignedDeals,
    ).toBe(census.transactions.total);
    expect(census.transactions.total).toBeGreaterThan(
      census.scopes.medBiotech.deals,
    );

    const note = formatPublicDatasetNote(census);
    const line = formatPublicDatasetStatusLine(census);
    expect(note).toContain(`${census.transactions.total} verified deals`);
    expect(note).toContain(
      `${census.scopes.medBiotech.deals} medicine-and-biotech targets`,
    );
    expect(line).toContain(String(census.transactions.total));
    expect(line).toContain(String(census.scopes.medBiotech.deals));
    expect(census.lastSubstantiveUpdate).toBe(
      getStaticVerifiedDataset().provenance.lastUpdated,
    );
    expect(census.version).toBe(
      getStaticVerifiedDataset().provenance.datasetVersion,
    );
    expect(census.source).toBe("curated_verified_file");
    expect(census.transactions.estimateLabeledDealValue).toBeGreaterThanOrEqual(
      2,
    );
    expect(
      census.transactions.recordedDealValue +
        census.transactions.omittedDealValue +
        census.transactions.dealValueZero,
    ).toBe(census.transactions.total);
    expect(note).toContain("not officially disclosed");
    expect(note).not.toContain("no disclosed value");

    const hub = readFileSync(
      path.resolve("src/app/sections/HubPage.tsx"),
      "utf8",
    );
    expect(hub).toContain("Explore a sourced acquisition");
    expect(hub).toContain("formatPublicDatasetNote");
    expect(hub).not.toMatch(
      /× higher|past four years|HIPAA\/GDPR|configure Postgres|getValuationDisparity|velocity/,
    );
  });
});

describe("primary research path", () => {
  it("blocks a pinned id that is not in the dataset", () => {
    const pathResult = assessPrimaryResearchPath(dataset());
    expect(pathResult.ready).toBe(false);
    expect(pathResult.blocker).toMatch(/not in this dataset/);
    expect(pathResult.href).toBe("/deals/deal7");
  });

  it("opens the curated example when the pinned record is sourced", () => {
    const pathResult = assessPrimaryResearchPath(getStaticVerifiedDataset());
    expect(pathResult.ready).toBe(true);
    expect(pathResult.href).toBe(`/deals/${pathResult.dealId}`);
    expect(pathResult.announcedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(pathResult.caveat).toMatch(/not a representative/);
  });
});

function syntheticDeal(dealValue?: number): DealDetail {
  return {
    acquisition: {
      ...deal("d1", "t1", "2024-01-02", dealValue),
      strategicRationale: "Catalog interpretation",
    },
    target: company("t1", "Alpha", "Therapeutics"),
    acquirer: {
      id: "buyer",
      name: "Buyer",
      hq: "Test City",
      sector: "Healthcare",
    },
  };
}

function detailFor(id: string): DealDetail {
  const data = getStaticVerifiedDataset();
  const acquisition = data.acquisitions.find((row) => row.id === id);
  const target = data.companies.find((row) => row.id === acquisition?.targetId);
  const acquirer = data.acquirers.find((row) =>
    row.id === acquisition?.acquirerId
  );
  if (!acquisition || !target || !acquirer) {
    throw new Error(`missing ${id}`);
  }
  return { acquisition, target, acquirer };
}

describe("deal reading guide", () => {
  it("separates evidence, interpretation, and a missing price", () => {
    const guide = buildDealReadingGuide(syntheticDeal(), 0);
    expect(guide.evidence.join(" ")).toContain("Announcement date");
    expect(guide.interpretation.join(" ")).toMatch(/interpretation/i);
    expect(guide.unknowns.join(" ")).toMatch(/not a recorded value of zero/);
    expect(guide.unknowns.join(" ")).toMatch(/not evidence about the science/);
    expect(guide.diligence.length).toBeGreaterThan(0);
  });

  it("keeps estimate notes and milestone notes out of a disclosure claim", () => {
    const fertility = buildDealReadingGuide(detailFor("deal2"), 0);
    const fertilityText = fertility.evidence.join(" ");
    expect(fertilityText).toContain("recorded amount");
    expect(fertilityText).toContain("not officially disclosed");
    expect(fertilityText).not.toContain("disclosed amount");

    const nvision = buildDealReadingGuide(detailFor("deal28"), 0);
    const alydia = buildDealReadingGuide(detailFor("deal14"), 0);
    for (const guide of [nvision, alydia]) {
      expect(guide.unknowns.join(" ")).toContain("value note");
      expect(guide.unknowns.join(" ")).not.toMatch(
        /Contingent consideration is not recorded/,
      );
    }
  });

  it("treats a recorded zero as zero", () => {
    const guide = buildDealReadingGuide(syntheticDeal(0), 1);
    expect(guide.unknowns.join(" ")).toMatch(/recorded zero/);
    expect(guide.unknowns.join(" ")).not.toMatch(
      /not a recorded value of zero/,
    );
  });
});

describe("public SEC status", () => {
  it("does not describe a missing ingest as healthy or print setup steps", () => {
    const line = formatPublicSecIngestStatus({
      lastRunAt: null,
      datasetUpdated: "2026-10-19",
    });
    expect(line).toMatch(/not running/);
    expect(line).toContain("2026-10-19");
    expect(line).not.toMatch(/healthy|Postgres|DATABASE_URL|configure/i);
  });

  it("keeps a failed run visible", () => {
    const line = formatPublicSecIngestStatus({
      lastRunAt: "2026-10-01T00:00:00.000Z",
      status: "failed",
      datasetUpdated: "2026-10-19",
    });
    expect(line).toContain("failed");
    expect(line).not.toMatch(/not running/);
  });
});

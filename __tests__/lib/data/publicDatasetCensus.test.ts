import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type {
  VerifiedAcquirer,
  VerifiedAcquisition,
  VerifiedCompany,
  VerifiedDataset,
} from "@/lib/data/datasetSchema";
import {
  buildPublicDatasetCensus,
  formatCuratedDatasetLine,
  formatWorkspacePopulationLine,
  homepageMetricLines,
} from "@/lib/data/publicDatasetCensus";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import {
  computeHeadlineStatsFromDataset,
  headlineStatsToTiles,
} from "@/lib/data/computeHeadlineStats";
import { minimalVerifiedDataset } from "../../helpers/fixtures";

function company(
  id: string,
  name: string,
  sector: string,
  evidenceClass?: VerifiedCompany["evidenceClass"],
): VerifiedCompany {
  return {
    id,
    name,
    sector,
    stage: "Commercial",
    evidenceClass,
  } as VerifiedCompany;
}

function deal(id: string, targetId: string): VerifiedAcquisition {
  return {
    id,
    targetId,
    acquirerId: "a1",
    targetName: "Target",
    acquirerName: "Buyer",
    announcedDate: "2024-01-01",
    dealType: "Acquisition",
    source: "Press release",
    strategicRationale: "Recorded rationale",
  } as VerifiedAcquisition;
}

function snapshot(
  companies: VerifiedCompany[],
  acquisitions: VerifiedAcquisition[],
  provenance: VerifiedDataset["provenance"] = {
    lastUpdated: "2020-05-01",
    datasetVersion: "v-test",
    sources: ["Public filing"],
    notes: [],
    purpose: "fixture",
    disclaimer: "fixture",
  },
): VerifiedDataset {
  return {
    companies,
    acquisitions,
    acquirers: [{
      id: "a1",
      name: "Buyer",
      sector: "Healthcare",
      hq: "United States",
    } as VerifiedAcquirer],
    provenance,
  };
}

describe("buildPublicDatasetCensus", () => {
  it("counts distinct ids and keeps repeat transactions separate", () => {
    const census = buildPublicDatasetCensus(snapshot(
      [
        company("c1", "Shared Name", "Oncology", "clinical_therapeutic"),
        company("c2", "Shared Name", "Oncology", "clinical_therapeutic"),
      ],
      [deal("d1", "c1"), deal("d2", "c1"), deal("d3", "c2")],
    ));

    expect(census.curated.companyCount).toBe(2);
    expect(census.curated.acquisitionCount).toBe(3);
    expect(census.acquirerCount).toBe(1);
    expect(census.medBiotech.acquisitionCount).toBe(3);
    expect(census.companyDefinition).toMatch(/not added to the company count/);
  });

  it("labels both workspaces and does not treat them as the curated total", () => {
    const census = buildPublicDatasetCensus(snapshot(
      [
        company("med", "Med Co", "Oncology", "clinical_therapeutic"),
        company("con", "Consumer Co", "Wearables", "consumer_wellness"),
      ],
      [deal("d-med", "med"), deal("d-con", "con"), deal("d-orphan", "missing")],
    ));

    expect(census.medBiotech.acquisitionCount).toBe(1);
    expect(census.consumerHealth.acquisitionCount).toBe(1);
    expect(census.unassignedAcquisitionCount).toBe(1);
    expect(census.acquisitionsPartition).toBe(false);
    expect(census.companiesPartition).toBe(true);
    const medLine = formatWorkspacePopulationLine(census, "med_biotech");
    expect(medLine).toContain("Medicine & biotech workspace · 1 verified deal");
    expect(medLine).toContain("The curated file has 3 verified deals");
    expect(medLine).toContain(
      "1 deal is in the separate Consumer health",
    );
    expect(medLine).toContain("outside both workspaces");
    expect(medLine).not.toMatch(/3 verified deals · 2 companies\. The curated/);
  });

  it("shows an empty snapshot as zero and a missing date as unknown", () => {
    const census = buildPublicDatasetCensus(snapshot([], [], {
      lastUpdated: "",
      datasetVersion: "  ",
      sources: [],
      notes: [],
      purpose: "fixture",
      disclaimer: "fixture",
    }));
    expect(census.dataAvailability).toBe("empty");
    expect(census.lastUpdated).toBeNull();
    expect(census.datasetVersion).toBeNull();
    const line = formatCuratedDatasetLine(census);
    expect(line).toContain("n=0 verified deals");
    expect(line).toContain("update date not recorded");
    expect(line).toContain("version not recorded");
    expect(line).not.toContain("2026-11-29");
  });

  it("marks fixture input as sample data and keeps counts on one object", () => {
    const census = buildPublicDatasetCensus(
      snapshot(
        [company("c1", "One", "Oncology", "clinical_therapeutic")],
        [deal("d1", "c1")],
      ),
      { isSampleData: true },
    );
    const lines = homepageMetricLines(census);
    expect(lines.curated.startsWith("Sample data · ")).toBe(true);
    expect(lines.curated).toContain("n=1 verified deal");
    expect(lines.medBiotech).toContain(
      "Medicine & biotech workspace · 1 verified deal",
    );
    expect(census).not.toHaveProperty("percentDiff");

    const grown = buildPublicDatasetCensus(snapshot(
      [
        company("c1", "One", "Oncology", "clinical_therapeutic"),
        company("c2", "Two", "Wearables", "consumer_wellness"),
      ],
      [deal("d1", "c1"), deal("d2", "c2")],
    ));
    const next = homepageMetricLines(grown);
    expect(next.curated).toContain("n=2 verified deals");
    expect(next.curated).not.toContain("n=1 verified deals");
    expect(next.consumerHealth).toContain(
      "Consumer health workspace · 1 verified deal",
    );
    expect(next.medBiotech).toContain("1 deal is in the separate Consumer");
  });

  it("reconciles the committed file without mixing populations", () => {
    const dataset = getStaticVerifiedDataset();
    const census = buildPublicDatasetCensus(dataset);
    expect(census.lastUpdated).toBe(dataset.provenance.lastUpdated);
    expect(census.datasetVersion).toBe(
      dataset.provenance.datasetVersion ?? null,
    );
    expect(census.curated.acquisitionCount).toBe(dataset.acquisitions.length);
    expect(census.curated.companyCount).toBe(dataset.companies.length);
    expect(census.acquirerCount).toBe(dataset.acquirers.length);
    expect(census.companiesPartition).toBe(true);
    expect(census.acquisitionsPartition).toBe(true);
    expect(census.isSampleData).toBe(false);

    const lines = homepageMetricLines(census);
    expect(lines.curated).toContain(
      `n=${census.curated.acquisitionCount} verified deals`,
    );
    expect(lines.curated).toContain(`${census.curated.companyCount} companies`);
    expect(lines.curated).toContain(census.datasetVersion ?? "");
    expect(lines.curated).toContain(census.lastUpdated ?? "");
    expect(lines.medBiotech).toContain("Medicine & biotech");
    expect(lines.medBiotech).toContain(
      `${census.medBiotech.acquisitionCount} verified deals`,
    );
    expect(lines.medBiotech).toContain(
      `${census.curated.acquisitionCount} verified deals`,
    );
    expect(lines.medBiotech).not.toBe(lines.curated);

    const grown = buildPublicDatasetCensus({
      ...dataset,
      acquisitions: [...dataset.acquisitions, dataset.acquisitions[0]],
    });
    expect(homepageMetricLines(grown).curated).toContain(
      `n=${census.curated.acquisitionCount + 1} verified deals`,
    );
  });

  it("builds the census from the same verified snapshot the helper returns", async () => {
    const { full, census } = await getRequestDatasetSnapshot();
    expect(census.curated.acquisitionCount).toBe(full.acquisitions.length);
    expect(census.curated.companyCount).toBe(full.companies.length);
    expect(census.acquirerCount).toBe(full.acquirers.length);
    expect(census.datasetVersion).toBe(full.provenance.datasetVersion ?? null);
    expect(census.lastUpdated).toBe(full.provenance.lastUpdated);
    expect(
      census.medBiotech.acquisitionCount +
        census.consumerHealth.acquisitionCount +
        census.unassignedAcquisitionCount,
    ).toBe(full.acquisitions.length);
  });
});

describe("homepage consumers stay derived", () => {
  it("does not hardcode the curated census into the hub", () => {
    const hub = readFileSync(
      path.join(process.cwd(), "src/app/sections/HubPage.tsx"),
      "utf8",
    );
    expect(hub).not.toMatch(/HIPAA\/GDPR genomics/);
    expect(hub).not.toMatch(/× higher/);
    expect(hub).not.toMatch(/past four years/);
    expect(hub).not.toMatch(/highest velocity/);
    expect(hub).toMatch(/HubDatasetNote/);
    expect(hub).toMatch(/HubMasthead/);
    const masthead = readFileSync(
      path.join(process.cwd(), "src/components/hub/HubMasthead.tsx"),
      "utf8",
    );
    expect(masthead).toMatch(/HubPrimaryCta/);
    expect(masthead).toMatch(/formatWorkspacePopulationLine/);
  });

  it("labels headline tiles with the workspace and follows the stat value", () => {
    const base = computeHeadlineStatsFromDataset(minimalVerifiedDataset);
    const tiles = headlineStatsToTiles(base, {
      populationLabel: "Medicine & biotech",
    });
    expect(tiles[0]?.label).toBe(
      "Companies in our network · Medicine & biotech",
    );
    expect(tiles[0]?.value).toBe(String(base.companiesInNetwork));
    expect(tiles[1]?.value).toBe(String(base.verifiedDeals));

    const grown = computeHeadlineStatsFromDataset({
      ...minimalVerifiedDataset,
      companies: [
        ...minimalVerifiedDataset.companies,
        minimalVerifiedDataset.companies[0],
      ],
      acquisitions: [
        ...minimalVerifiedDataset.acquisitions,
        {
          ...minimalVerifiedDataset.acquisitions[0],
          id: "deal-extra",
        },
      ],
    });
    const changed = headlineStatsToTiles(grown, {
      populationLabel: "Medicine & biotech",
    });
    expect(changed[0]?.value).toBe(String(base.companiesInNetwork + 1));
    expect(changed[1]?.value).toBe(String(base.verifiedDeals + 1));
    expect(changed[0]?.label).toBe(tiles[0]?.label);
  });
});

import { describe, expect, it } from "vitest";
import { activityPopulationLabel } from "@/lib/data/publicDatasetCensus";
import { applyDatasetScope } from "@/lib/data/medBiotechFilters";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import type {
  VerifiedAcquisitionView,
  VerifiedCompanyView,
} from "@/lib/data/verifiedDataHelpers";
import {
  anchorYearFromLastUpdated,
  formatCuratedSectorActivity,
  getDealVelocityTopSector,
} from "@/lib/fairness/headlineStat";

function company(id: string, sector: string): VerifiedCompanyView {
  return {
    id,
    sector,
    name: id,
    stage: "Commercial",
    sources: [],
  } as VerifiedCompanyView;
}

function deal(
  id: string,
  targetId: string,
  announcedDate: string,
): VerifiedAcquisitionView {
  return {
    id,
    targetId,
    acquirerId: "a1",
    targetName: "Target",
    acquirerName: "Buyer",
    announcedDate,
    dealType: "Acquisition",
    strategicRationale: "Recorded rationale",
    source: "Press release",
  };
}

describe("curated sector activity", () => {
  it("uses the dataset year and states the window", () => {
    expect(anchorYearFromLastUpdated("2026-10-19")).toBe(2026);
    expect(anchorYearFromLastUpdated("")).toBeNull();
    expect(anchorYearFromLastUpdated(undefined)).toBeNull();

    const companies = [
      company("c1", "Oncology"),
      company("c2", "Fertility"),
    ];
    const acquisitions = [
      deal("old", "c1", "2021-06-01"),
      deal("a", "c1", "2022-01-01"),
      deal("b", "c1", "2024-01-01"),
      deal("c", "c1", "2026-03-01"),
      deal("later", "c1", "2027-01-01"),
      deal("other", "c2", "2025-01-01"),
    ];
    const top = getDealVelocityTopSector(acquisitions, companies, 2026, 2);
    expect(top).toEqual({
      sector: "Oncology",
      count: 3,
      startYear: 2022,
      endYear: 2026,
    });
    const sentence = formatCuratedSectorActivity(top!, "curated file");
    expect(sentence).toContain("3 verified deals");
    expect(sentence).toContain("from 2022 through 2026");
    expect(sentence).toContain("In the curated file");
    expect(sentence.match(/curated file/g)).toHaveLength(1);
    expect(sentence).toContain("not a market-wide rate");
    expect(sentence).not.toMatch(/velocity/i);
    expect(sentence).not.toMatch(/curated sample/i);
  });

  it("names the workspace that was counted when the other workspace has the same sector", () => {
    const full = getStaticVerifiedDataset();
    const med = applyDatasetScope(full, "med_biotech");
    const consumer = applyDatasetScope(full, "consumer_health");
    const inWindow = (
      rows: typeof full.acquisitions,
      companies: typeof full.companies,
    ) => {
      const fertility = new Set(
        companies.filter((company) => company.sector === "Fertility").map((
          company,
        ) => company.id),
      );
      return rows.filter((deal) => {
        const year = Number(deal.announcedDate.slice(0, 4));
        return fertility.has(deal.targetId) && year >= 2022 && year <= 2026;
      });
    };
    const fullFertility = inWindow(full.acquisitions, full.companies);
    const medFertility = inWindow(med.acquisitions, med.companies);
    const consumerFertility = inWindow(
      consumer.acquisitions,
      consumer.companies,
    );
    expect(consumerFertility.length).toBeGreaterThan(0);
    expect(medFertility.length + consumerFertility.length).toBe(
      fullFertility.length,
    );
    expect(medFertility.length).toBeLessThan(fullFertility.length);
    expect(consumerFertility.map((deal) => deal.targetName).sort()).toEqual([
      "Kindbody",
      "Maven Clinic",
    ]);

    const top = getDealVelocityTopSector(
      med.acquisitions,
      med.companies,
      2026,
      1,
    );
    expect(top?.sector).toBe("Fertility");
    expect(top?.count).toBe(medFertility.length);
    const label = activityPopulationLabel("med_biotech");
    const sentence = formatCuratedSectorActivity(top!, label);
    expect(sentence).toContain(`${medFertility.length} verified deals`);
    expect(sentence).toContain("In the Medicine & biotech workspace");
    expect(sentence.match(/Medicine & biotech workspace/g)).toHaveLength(1);
    expect(sentence).not.toContain(`${fullFertility.length} verified deals`);
    expect(sentence).not.toMatch(/curated sample/i);
    expect(sentence).not.toMatch(/acquisition/i);
  });

  it("hides a sector below the minimum count", () => {
    const top = getDealVelocityTopSector(
      [deal("a", "c1", "2024-01-01")],
      [company("c1", "Oncology")],
      2026,
    );
    expect(top).toBeNull();
  });
});

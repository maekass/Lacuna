import { describe, expect, it } from "vitest";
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
    const sentence = formatCuratedSectorActivity(top!);
    expect(sentence).toContain("from 2022 through 2026");
    expect(sentence).toContain("curated sample");
    expect(sentence).toContain("not a market-wide rate");
    expect(sentence).not.toMatch(/velocity/i);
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

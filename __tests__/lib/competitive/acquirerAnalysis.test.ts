import { describe, expect, it } from "vitest";
import { minimalVerifiedDataset } from "../../helpers/fixtures";
import {
  type AcquiredCompany,
  type Acquirer,
  type AcquisitionRecord,
  analyzeMarketStructure,
  analyzePortfolio,
  analyzeVelocity,
  compareAcquirerTypes,
} from "@/lib/competitive/acquirerAnalysis";

const teladoc: Acquirer = {
  id: "acquirer-teladoc",
  name: "Teladoc Health",
  type: "strategic_healthcare",
  sizeTier: "fortune_500",
};

const amazon: Acquirer = {
  id: "acquirer-amazon",
  name: "Amazon",
  type: "strategic_tech",
  sizeTier: "fortune_500",
};

const companies: AcquiredCompany[] = minimalVerifiedDataset.companies.map((
  c,
) => ({
  id: c.id,
  name: c.name,
  sector: c.sector,
  stage: "series_b",
  yearFounded: c.founded,
  yearAcquired: 2021,
  acquisitionValue: c.lastKnownValuation,
  geography: "us" as const,
}));

const acquisitions: AcquisitionRecord[] = minimalVerifiedDataset.acquisitions
  .map((d) => ({
    acquirerId: d.acquirerId === "c2" ? "acquirer-amazon" : d.acquirerId,
    companyId: d.targetId,
    year: new Date(d.announcedDate).getFullYear(),
    value: d.dealValue,
  }));

describe("analyzePortfolio", () => {
  it("summarizes sector mix for acquirer (success)", () => {
    const portfolio = analyzePortfolio(amazon, acquisitions, companies);
    expect(portfolio.totalAcquisitions).toBeGreaterThanOrEqual(0);
    if (portfolio.totalAcquisitions > 0) {
      expect(portfolio.sectorComposition.length).toBeGreaterThan(0);
      expect(portfolio.descriptivePattern).toBeTruthy();
    }
  });

  it("averages an even disclosed sample and withholds a missing median", () => {
    const priced: AcquiredCompany[] = [
      {
        ...companies[0],
        id: "c24",
        acquisitionValue: 10,
        yearFounded: 2010,
        yearAcquired: 2018,
      },
      {
        ...companies[0],
        id: "c39",
        name: "Second",
        acquisitionValue: 40,
        yearFounded: 2012,
        yearAcquired: 2018,
      },
    ];
    const portfolio = analyzePortfolio(
      amazon,
      [
        {
          acquirerId: "acquirer-amazon",
          companyId: "c24",
          year: 2018,
          value: 10,
        },
        {
          acquirerId: "acquirer-amazon",
          companyId: "c39",
          year: 2018,
          value: 40,
        },
      ],
      priced,
    );
    expect(portfolio.valueStats.median).toBe(25);
    expect(portfolio.valueStats.disclosed).toBe(2);

    const undisclosed = analyzePortfolio(
      amazon,
      [{ acquirerId: "acquirer-amazon", companyId: "c24", year: 2018 }],
      priced.map((company) => ({ ...company, acquisitionValue: undefined })),
    );
    expect(undisclosed.valueStats.median).toBeNull();
    expect(undisclosed.descriptivePattern).toContain(
      "0 of 1 acquisitions have a disclosed price.",
    );
    expect(undisclosed.descriptivePattern).not.toContain("$0M");

    const noFoundingYear = analyzePortfolio(
      amazon,
      [{ acquirerId: "acquirer-amazon", companyId: "c24", year: 2018 }],
      priced.map((company) => ({ ...company, yearFounded: undefined })),
    );
    expect(noFoundingYear.ageAtAcquisitionStats.median).toBeNull();
    expect(noFoundingYear.descriptivePattern).toContain(
      "Median age at acquisition: insufficient disclosed data.",
    );
  });

  it("returns empty portfolio for unknown acquirer (edge)", () => {
    const portfolio = analyzePortfolio(
      { ...teladoc, id: "unknown" },
      acquisitions,
      companies,
    );
    expect(portfolio.totalAcquisitions).toBe(0);
    expect(portfolio.descriptivePattern).toBe("No acquisitions in dataset");
  });
});

describe("analyzeVelocity", () => {
  it("builds yearly deal counts and trend (success)", () => {
    const velocity = analyzeVelocity(amazon, [
      {
        acquirerId: "acquirer-amazon",
        companyId: "c24",
        year: 2020,
        value: 100,
      },
      {
        acquirerId: "acquirer-amazon",
        companyId: "c39",
        year: 2021,
        value: 200,
      },
      {
        acquirerId: "acquirer-amazon",
        companyId: "c24",
        year: 2022,
        value: 150,
      },
    ]);
    expect(velocity.yearlyData.length).toBe(3);
    expect(velocity.periods.length).toBeGreaterThan(0);
    expect(velocity.trend.caveat).toBeTruthy();
  });

  it("returns no-data pattern when acquirer has no deals (edge)", () => {
    const velocity = analyzeVelocity(teladoc, [], companies);
    expect(velocity.yearlyData).toEqual([]);
    expect(velocity.descriptivePattern).toBe("No acquisitions in dataset");
  });
});

describe("analyzeMarketStructure", () => {
  it("scores contestability for companies (success)", () => {
    const structure = analyzeMarketStructure(
      [teladoc, amazon],
      [
        { acquirerId: "acquirer-teladoc", companyId: "c24", year: 2020 },
        { acquirerId: "acquirer-amazon", companyId: "c39", year: 2021 },
      ],
      companies,
    );
    expect(structure.contestableTargets.length).toBe(companies.length);
    expect(structure.sectorContestability.length).toBeGreaterThan(0);
    expect(structure.caveat).toContain("equal interest");
  });

  it("does not count the buyer of record or a missing founding year", () => {
    const young: AcquiredCompany = {
      id: "young",
      name: "Young",
      sector: "Fertility",
      stage: "series_a",
      yearFounded: 2018,
      yearAcquired: 2022,
      geography: "us",
    };
    const peer: AcquiredCompany = {
      ...young,
      id: "peer",
      name: "Peer",
      yearFounded: 2016,
      yearAcquired: 2020,
    };
    const undated: AcquiredCompany = {
      id: "undated",
      name: "Undated",
      sector: "Fertility",
      stage: "unspecified",
      yearAcquired: 2022,
      geography: "unknown",
    };
    const structure = analyzeMarketStructure(
      [
        { id: "buyer", name: "Buyer", type: "strategic_healthcare" },
        { id: "other", name: "Other", type: "strategic_healthcare" },
      ],
      [
        { acquirerId: "buyer", companyId: "young", year: 2022 },
        { acquirerId: "other", companyId: "peer", year: 2020 },
        { acquirerId: "buyer", companyId: "undated", year: 2022 },
      ],
      [young, peer, undated],
    );
    expect(
      structure.contestableTargets.find((target) =>
        target.companyId === "young"
      )
        ?.potentialBuyers.map((buyer) => buyer.acquirerId),
    ).toEqual(["other"]);
    expect(
      structure.contestableTargets.find((target) =>
        target.companyId === "undated"
      )?.potentialBuyers,
    ).toEqual([]);
  });

  it("counts only same-sector deals announced before the target", () => {
    const target: AcquiredCompany = {
      id: "target",
      name: "Target",
      sector: "Fertility",
      stage: "series_a",
      yearFounded: 2008,
      yearAcquired: 2012,
      geography: "us",
    };
    const later: AcquiredCompany = {
      ...target,
      id: "later",
      name: "Later",
      yearFounded: 2016,
      yearAcquired: 2021,
    };
    const earlierSameYear: AcquiredCompany = {
      ...target,
      id: "earlier-day",
      name: "Earlier day",
      yearFounded: 2006,
      yearAcquired: 2012,
    };
    const buyers: Acquirer[] = [
      { id: "recorded", name: "Recorded", type: "strategic_healthcare" },
      { id: "future", name: "Future", type: "strategic_healthcare" },
      { id: "same-year", name: "Same year", type: "strategic_healthcare" },
      { id: "earlier-day", name: "Earlier day", type: "strategic_healthcare" },
    ];
    const structure = analyzeMarketStructure(
      buyers,
      [
        {
          acquirerId: "recorded",
          companyId: "target",
          year: 2012,
          announcedOn: "2012-06-01",
        },
        {
          acquirerId: "future",
          companyId: "later",
          year: 2021,
          announcedOn: "2021-03-01",
        },
        {
          acquirerId: "same-year",
          companyId: "later",
          year: 2012,
        },
        {
          acquirerId: "earlier-day",
          companyId: "earlier-day",
          year: 2012,
          announcedOn: "2012-01-15",
        },
      ],
      [target, later, earlierSameYear],
    );
    expect(
      structure.contestableTargets.find((row) => row.companyId === "target")
        ?.potentialBuyers.map((buyer) => buyer.acquirerId),
    ).toEqual(["earlier-day"]);
  });
});

describe("compareAcquirerTypes", () => {
  it("groups acquisitions by acquirer type (success)", () => {
    const comparison = compareAcquirerTypes(
      [teladoc, amazon],
      [
        {
          acquirerId: "acquirer-teladoc",
          companyId: "c24",
          year: 2020,
          value: 100,
        },
        {
          acquirerId: "acquirer-amazon",
          companyId: "c39",
          year: 2021,
          value: 200,
        },
      ],
      companies,
    );
    expect(comparison.byType.length).toBeGreaterThan(0);
    expect(comparison.comparativeFindings.length).toBeGreaterThan(0);
    expect(comparison.caveat).toBeTruthy();
  });

  it("handles empty acquirer list (edge)", () => {
    const comparison = compareAcquirerTypes([], [], companies);
    expect(comparison.byType).toEqual([]);
  });
});

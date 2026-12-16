import { describe, expect, it } from "vitest";
import {
  getVerifiedAcquisitionsForAnalysis,
  getVerifiedCompaniesForAnalysis,
  getVerifiedCompetitiveAnalysisData,
  getVerifiedNetworkGraph,
} from "@/lib/data/verifiedDatasetAdapters";
import { buildVerifiedDerivedData } from "@/lib/data/verifiedDataHelpers";
import { minimalVerifiedDataset } from "../../helpers/fixtures";

const derived = buildVerifiedDerivedData(minimalVerifiedDataset);

describe("verifiedDatasetAdapters", () => {
  it("getVerifiedCompaniesForAnalysis maps company fields (success)", () => {
    const companies = getVerifiedCompaniesForAnalysis(derived);
    expect(companies[0].id).toBe("c24");
    expect(companies[0].employees).toBeUndefined();
    expect(companies[0].stage).toBe("Unspecified");
    expect(companies[0].valuation).toBe(230);
  });

  it("getVerifiedAcquisitionsForAnalysis normalizes deal types (success)", () => {
    const acquisitions = getVerifiedAcquisitionsForAnalysis(derived);
    expect(acquisitions[0].dealType).toBe("Acquisition");
  });

  it("getVerifiedCompetitiveAnalysisData builds acquirer graph inputs (success)", () => {
    const { acquirers, companies, acquisitions } =
      getVerifiedCompetitiveAnalysisData(derived);
    expect(acquirers.some((a) => a.id === "acquirer-hologic")).toBe(true);
    expect(companies.some((c) => c.id === "c24")).toBe(true);
    expect(acquisitions).toHaveLength(1);
    const hologic = acquirers.find((a) => a.id === "acquirer-hologic");
    expect(hologic?.headquarters).toBe("Marlborough, MA");
    expect(hologic?.sizeTier).toBeUndefined();
    const target = companies.find((c) => c.id === "c24");
    expect(target?.stage).toBe("unspecified");
    expect(target?.geography).toBe("us");
    expect(target?.yearAcquired).toBe(2021);
  });

  it("reads a 1 January announcement in that calendar year", () => {
    const shifted = buildVerifiedDerivedData({
      ...minimalVerifiedDataset,
      acquisitions: minimalVerifiedDataset.acquisitions.map((deal) => ({
        ...deal,
        announcedDate: "2024-01-01",
      })),
    });
    const { acquisitions, companies } = getVerifiedCompetitiveAnalysisData(
      shifted,
    );
    expect(acquisitions[0]?.year).toBe(2024);
    expect(companies[0]?.yearAcquired).toBe(2024);
  });

  it("does not label missing or non-US headquarters as the United States", () => {
    const relabeled = buildVerifiedDerivedData({
      ...minimalVerifiedDataset,
      companies: minimalVerifiedDataset.companies.map((company) =>
        company.id === "c24" ? { ...company, hq: "Toronto, Canada" } : company
      ),
    });
    const { companies } = getVerifiedCompetitiveAnalysisData(relabeled);
    expect(companies.find((c) => c.id === "c24")?.geography).toBe("unknown");

    const london = buildVerifiedDerivedData({
      ...minimalVerifiedDataset,
      companies: minimalVerifiedDataset.companies.map((company) =>
        company.id === "c24" ? { ...company, hq: "London, UK" } : company
      ),
    });
    expect(
      getVerifiedCompetitiveAnalysisData(london).companies.find((c) =>
        c.id === "c24"
      )?.geography,
    ).toBe("eu");

    const dublin = buildVerifiedDerivedData({
      ...minimalVerifiedDataset,
      companies: minimalVerifiedDataset.companies.map((company) =>
        company.id === "c24" ? { ...company, hq: "Dublin, Ireland" } : company
      ),
    });
    expect(
      getVerifiedCompetitiveAnalysisData(dublin).companies.find((c) =>
        c.id === "c24"
      )?.geography,
    ).toBe("eu");
  });

  it("getVerifiedNetworkGraph returns nodes and edges (success)", () => {
    const { nodes, edges } = getVerifiedNetworkGraph(derived);
    expect(nodes.length).toBeGreaterThan(0);
    expect(edges[0].source).toBe("acquirer-hologic");
    expect(edges[0].target).toBe("c24");
  });

  it("handles empty dataset without throwing (edge)", () => {
    const empty = buildVerifiedDerivedData({
      ...minimalVerifiedDataset,
      companies: [],
      acquirers: [],
      acquisitions: [],
    });
    expect(getVerifiedCompaniesForAnalysis(empty)).toEqual([]);
    expect(getVerifiedNetworkGraph(empty).edges).toEqual([]);
  });
});

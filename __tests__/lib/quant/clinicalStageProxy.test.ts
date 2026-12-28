import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { describe, expect, it } from "vitest";
import { deriveEmpiricalPriors } from "@/lib/quant/empiricalPriors";
import {
  adaptQuantCompany,
  proxyClinicalStage,
  stripAcquisitionOutcomeLabel,
} from "@/lib/quant/adaptQuantCompany";
import { AcquisitionPredictor, isSufficient } from "@/lib/quant/quantEngine";
import {
  buildVerifiedDerivedData,
  type VerifiedCompanyView,
} from "@/lib/data/verifiedDataHelpers";

function view(
  overrides: Partial<VerifiedCompanyView> & Pick<VerifiedCompanyView, "stage">,
): VerifiedCompanyView {
  return {
    id: "c1",
    name: "TestCo",
    sector: "Fertility",
    founded: 2017,
    foundedPrecision: "year",
    catalogEntryReason: "deal-list",
    catalogEntryDate: null,
    outcomeType: "acquired",
    hq: "San Francisco, CA",
    description: "Test",
    sources: [],
    ...overrides,
  };
}

describe("proxyClinicalStage", () => {
  it("does not treat an acquisition outcome as FDA approved", () => {
    expect(stripAcquisitionOutcomeLabel("Acquired by Ro (2021)")).toBe("");
    expect(proxyClinicalStage("Acquired by Ro (2021)")).toBeNull();
    expect(proxyClinicalStage("Acquired by Hologic (2024)")).toBeNull();
  });

  it("still proxies a pre-outcome funding stage", () => {
    expect(proxyClinicalStage("Private (Series B)")).toBe("phase3");
    expect(proxyClinicalStage("Private (Seed)")).toBe("preclinical");
    expect(proxyClinicalStage("Private (Series G)")).toBe("fda_approved");
  });

  it("withholds every residual outcome label and unrecognized stage", () => {
    for (
      const stage of [
        "Public (SPAC 2021)",
        "Assets acquired by Natera (2024)",
        "Products licensed to Mayne Pharma (2022)",
        "Majority stake acquired by BPEA EQT (2023)",
        "European rights acquired by Ennogen (2026)",
        "IP acquired by Therabody (2026)",
        "Under agreement to Ferring (announced 2026-10-27; pending close)",
        "Select assets under agreement to Labcorp (pending close)",
        "Under scheme of arrangement with Gedeon Richter (pending close)",
        "Private",
        "",
      ]
    ) {
      expect(proxyClinicalStage(stage), stage).toBeNull();
    }
  });

  it("gives no catalog deal target a stage proxy", () => {
    const dataset = getStaticVerifiedDataset();
    const targets = new Set(dataset.acquisitions.map((d) => d.targetId));
    let scored = 0;
    for (const company of buildVerifiedDerivedData(dataset).verifiedCompanies) {
      const stage = adaptQuantCompany(company).company.clinicalStage;
      if (targets.has(company.id)) expect(stage, company.id).toBeUndefined();
      if (stage) scored += 1;
    }
    expect(scored).toBeGreaterThan(0);
  });
});

describe("adaptQuantCompany leakage", () => {
  it("withholds clinicalStage when the catalog stage is only an outcome", () => {
    const adapted = adaptQuantCompany(
      view({
        name: "Modern Fertility",
        stage: "Acquired by Ro (2021)",
        lastKnownValuation: 225,
        totalFunding: 155,
      }),
    );
    expect(adapted.company.clinicalStage).toBeUndefined();
    expect(adapted.proxiedFields).toContain(
      "clinical stage withheld — catalog stage is a deal or listing outcome",
    );
  });

  it("withholds the similarity index when clinical stage is an outcome label", () => {
    const company = adaptQuantCompany(
      view({
        id: "target",
        stage: "Acquired by Ro (2021)",
        totalFunding: 155,
      }),
    ).company;
    const peers = [
      view({
        id: "peer",
        name: "Peer",
        stage: "Private (Series B)",
        outcomeType: "unknown",
      }),
    ];
    const deals = [{
      id: "deal1",
      targetId: "target",
      acquirerId: "a1",
      targetName: "TestCo",
      acquirerName: "Ro",
      announcedDate: "2021-01-01",
      dealType: "acquisition",
      strategicRationale: "",
      source: "test",
    }];
    const predictor = new AcquisitionPredictor(
      deriveEmpiricalPriors([
        view({
          id: "target",
          stage: "Acquired by Ro (2021)",
          totalFunding: 155,
        }),
        ...peers,
      ], deals),
    );
    const result = predictor.predictAcquisition(company);
    expect(isSufficient(result.probability)).toBe(false);
    if (!isSufficient(result.probability)) {
      expect(result.probability.message).toMatch(/outcome labels/i);
    }
  });
});

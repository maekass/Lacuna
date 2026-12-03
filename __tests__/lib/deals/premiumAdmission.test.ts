import { describe, expect, it } from "vitest";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { getDealDetailView } from "@/lib/deals";
import { admitDealPremium } from "@/lib/deals/premiumAdmission";

describe("deal premium admission", () => {
  const dataset = getStaticVerifiedDataset();

  it("withholds deal7's implied denominator and keeps the recorded amounts", () => {
    const view = getDealDetailView(dataset, "deal7");
    expect(view?.deal.acquisition.dealValue).toBe(230);
    expect(view?.deal.acquisition.preDealValuation).toBe(170);
    expect(view?.deal.acquisition.computedPremium).toBeCloseTo(1.35);
    expect(view?.premiumMultiple).toBeNull();
    expect(view?.premiumPercent).toBeNull();
    expect(view?.premiumAdmission.detail).toMatch(/implied/);
    expect(view?.premiumAdmission.nextDiligence).toMatch(
      /independent pre-acquisition valuation/,
    );
  });

  it("withholds a numerator the value note says was not disclosed", () => {
    const view = getDealDetailView(dataset, "deal2");
    expect(view?.deal.acquisition.dealValue).toBe(225);
    expect(view?.deal.acquisition.computedPremium).toBeCloseTo(1.5);
    expect(view?.premiumMultiple).toBeNull();
    expect(view?.premiumAdmission.detail).toMatch(/not disclosed/);
  });

  it("still shows a sourced market-cap premium and marks coarse dates", () => {
    const view = getDealDetailView(dataset, "deal1");
    expect(view?.premiumAdmission.admissible).toBe(true);
    expect(view?.premiumMultiple).toBeCloseTo(1.32);
    expect(view?.premiumAdmission.dayLevelReplay).toBe("withheld");
  });

  it("does not let a curated multiple bypass an implied denominator", () => {
    const admission = admitDealPremium({
      dealValue: 230,
      dealValueNote: "~$230M subject to working capital adjustments",
      preDealValuation: 170,
      preDealValuationSource:
        "Hologic 8-K filing, SEC EDGAR — implied pre-deal valuation",
      preDealValuationDatePrecision: "year",
      computedPremium: 1.35,
    });
    expect(admission.admissible).toBe(false);
    expect(admission.multiple).toBeNull();
  });

  it("stays quiet when the row has no premium inputs", () => {
    const admission = admitDealPremium({ dealValue: 100 });
    expect(admission.admissible).toBe(false);
    expect(admission.detail).toBe("");
  });
});

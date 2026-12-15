import { describe, expect, it } from "vitest";
import { HEALTH_EQUITY_FOCUS_AREAS } from "@/lib/impact/healthEquityFocusAreas";
import {
  maternalDeathsInThousands,
  maternalHealthDisparityLabel,
  maternalHealthProviderGapNote,
  oneDecimalRateRatio,
  surveillanceMetric,
} from "@/lib/impact/maternalSurveillance";
import { EPIDEMIOLOGY_DATABASE } from "@/lib/impact/oaisCalculator";
import { BURDEN_AREAS, CITATIONS } from "@/lib/valuation/burdenCapitalGap";

describe("maternal surveillance single source", () => {
  it("keeps the focus-area link and splits mortality from preventability", () => {
    const area = HEALTH_EQUITY_FOCUS_AREAS.find((row) =>
      row.id === "maternal-mortality"
    );
    expect(area?.epidemiologyCondition).toBe("Maternal Health Complications");
    expect(area?.disparityLabel).toBe(maternalHealthDisparityLabel());
    expect(area?.sourceYear).toBe(2026);

    const [mortalitySentence, preventabilitySentence] = area!.disparityLabel
      .split("Separately, ");
    expect(mortalitySentence).toContain("44.8");
    expect(mortalitySentence).toContain("14.2");
    expect(mortalitySentence.toLowerCase()).not.toContain("prevent");
    expect(preventabilitySentence).toContain(">80%");
    expect(preventabilitySentence).not.toContain("44.8");
    expect(oneDecimalRateRatio("nvss-2024-black", "nvss-2024-white")).toBe(
      "3.2",
    );
  });

  it("does not fold the unverified 3.4× multiple into the SMM note", () => {
    const smm = EPIDEMIOLOGY_DATABASE.find((row) =>
      row.condition === "Severe Maternal Morbidity"
    );
    expect(smm?.notes).not.toContain("3.4");
    expect(smm?.notes?.toLowerCase()).not.toContain("preventable");
    expect(smm?.notes).toContain("60,000");

    const multiple = surveillanceMetric("smm-unverified-black-multiple");
    expect(multiple.kind).toBe("mortality_ratio");
    if (multiple.kind === "mortality_ratio") {
      expect(multiple.statedMultiple).toBe(3.4);
      expect(multiple.verification).toBe("unverified");
    }

    const complications = EPIDEMIOLOGY_DATABASE.find((row) =>
      row.condition === "Maternal Health Complications"
    );
    expect(complications?.notes?.toLowerCase()).not.toContain("preventable");
    expect(
      complications?.surveillanceMetrics?.some((metric) =>
        metric.kind === "preventability"
      ),
    ).toBe(true);
  });

  it("feeds the burden gap from the same metrics", () => {
    expect(BURDEN_AREAS.maternal_health.annualDeathsThousands).toBe(
      maternalDeathsInThousands("nvss-2021-overall"),
    );
    expect(BURDEN_AREAS.maternal_health.annualDeathsThousands).toBe(1.2);
    expect(BURDEN_AREAS.maternal_health.providerGapNote).toBe(
      maternalHealthProviderGapNote(),
    );
    expect(CITATIONS.cdc_pmss_2023.reference).toContain("32.9/100,000");
    expect(CITATIONS.cdc_pmss_2023.reference).toContain("22.3/100,000");
    expect(CITATIONS.mmrc_causes_2022.reference).toContain(
      "84% of deaths judged preventable",
    );
    expect(CITATIONS.smm_trend_1993_2012.reference).toContain("28.6/10,000");
    expect(surveillanceMetric("smm-rate-1993-2014").verification).toBe(
      "unverified",
    );
    expect(surveillanceMetric("mmrc-mental-health").verification).toBe(
      "unverified",
    );
    expect(surveillanceMetric("nvss-2024-overall").verification).toBe(
      "verified",
    );
  });
});

import { describe, expect, it } from "vitest";
import { metricTriggerName } from "@/lib/provenance/metricTriggerName";

describe("metricTriggerName", () => {
  it("speaks the formatted value and then the label", () => {
    expect(
      metricTriggerName(
        "53",
        "Dated acquisitions in the Medicine & biotech workspace",
      ),
    ).toBe(
      "Why this number: 53. Dated acquisitions in the Medicine & biotech workspace",
    );
  });

  it("speaks the value alone when no label is set", () => {
    expect(metricTriggerName("4")).toBe("Why this number: 4");
  });

  it("keeps an empty label from adding a dangling separator", () => {
    expect(metricTriggerName("4", "")).toBe("Why this number: 4");
  });
});

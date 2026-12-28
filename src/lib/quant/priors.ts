/**
 * Classification helpers for the quant engine. No sector multiples live here.
 * Distinct from empiricalPriors.ts (verified-dataset derivation).
 */

import type { QuantCompany } from "./types";

export type ValuationType = "diagnostic" | "femtech" | "biotech";

/** Uncalibrated weights for the composed acquisition index. */
export const DRIVER_WEIGHTS = {
  clinicalValidation: 0.25,
  marketTiming: 0.2,
  teamQuality: 0.2,
  strategicFit: 0.2,
  geographicArbitrage: 0.15,
} as const;

/** Keyword grouping used only to compose the acquisition index. */
export function classifyValuationType(sector: string): ValuationType {
  const s = sector.toLowerCase();
  if (
    s.includes("diagn") || s.includes("screen") || s.includes("test") ||
    s.includes("imaging")
  ) {
    return "diagnostic";
  }
  if (
    s.includes("biotech") || s.includes("therap") || s.includes("pharma") ||
    s.includes("drug") || s.includes("gene")
  ) {
    return "biotech";
  }
  return "femtech";
}

/** Apply a positive finite explicit multiplier only to companies focused on Africa. */
export function geographicMultiplier(company: QuantCompany): number {
  const explicit = company.africaDiscountMultiplier;
  if (
    company.geographicFocus.includes("Africa") &&
    typeof explicit === "number" && Number.isFinite(explicit) && explicit > 0
  ) {
    return explicit;
  }
  return 1;
}

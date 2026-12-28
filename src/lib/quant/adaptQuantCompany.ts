/**
 * Bridge the verified dataset (VerifiedCompanyView) into the quant engine's
 * QuantCompany shape — using only fields with a verified source.
 *
 * The verified dataset does NOT contain revenue, EBITDA, target market size,
 * clinical efficacy, team metrics, clinical stage, or geographic focus. Rather
 * than fabricate them (cf. AGENTS.md: "Keep provenance honest"), absent inputs
 * are left undefined and a few are *proxied* from real fields with the proxy
 * recorded in `proxiedFields` so the UI can disclose it.
 */

import {
  type FundingRoundStage,
  fundingRoundStage,
  isOutcomeStage,
} from "@/lib/data/stageOutcome";
import type { VerifiedCompanyView } from "@/lib/data/verifiedDataHelpers";
import type {
  ClinicalStage,
  GeographicRegion,
  MaternalCondition,
  QuantCompany,
} from "./types";

export interface AdaptedQuantCompany {
  company: QuantCompany;
  /** Real disclosed valuation ($M) from the dataset, for cross-checking. */
  disclosedValuation?: number;
  /** Whether the company has any verified input the valuation engine can use. */
  hasValuationInput: boolean;
  /** Fields that are proxied/assumed rather than sourced — surfaced in the UI. */
  proxiedFields: string[];
}

/**
 * Reduce a catalog stage string to its lowercase funding-stage text.
 * Any deal or listing outcome label becomes empty.
 * "Assets acquired by Natera (2024)" becomes empty.
 */
export function stripAcquisitionOutcomeLabel(stage: string): string {
  if (isOutcomeStage(stage)) return "";
  return stage
    .toLowerCase()
    .replace(/[()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CLINICAL_STAGE_BY_ROUND: Readonly<
  Record<FundingRoundStage, ClinicalStage>
> = {
  student: "preclinical",
  pre_seed: "preclinical",
  seed: "preclinical",
  series_a: "phase2",
  series_b: "phase3",
  series_c: "phase3",
  late_stage: "fda_approved",
};

/**
 * Proxy a clinical stage from a recognized funding round. Funding stage
 * is NOT clinical stage; this is an explicit, coarse approximation.
 *
 * Returns null for outcome labels and unrecognized strings. There is no
 * default stage, so leftover text cannot produce a score.
 */
export function proxyClinicalStage(stage: string): ClinicalStage | null {
  const round = fundingRoundStage(stage);
  return round ? CLINICAL_STAGE_BY_ROUND[round] : null;
}

function withheldStageNote(
  view: VerifiedCompanyView,
  dealTarget: boolean,
): string {
  if (isOutcomeStage(view.stage)) {
    return "clinical stage withheld — catalog stage is a deal or listing outcome";
  }
  if (dealTarget) {
    return "clinical stage withheld — the target's stage has no pre-deal date";
  }
  return "clinical stage withheld — no recognized funding round";
}

/**
 * Infer a coarse geographic focus from an HQ string.
 * A blank headquarters is withheld. Europe still maps to the US bucket,
 * and that proxy is named in `proxiedFields`.
 */
function inferGeographicFocus(hq: string | undefined): GeographicRegion[] {
  if (!hq?.trim()) return [];
  const h = hq.toLowerCase();
  if (
    h.includes("nigeria") || h.includes("kenya") || h.includes("ghana") ||
    h.includes("south africa") || h.includes("africa")
  ) {
    return ["Africa"];
  }
  if (
    h.includes("japan") || h.includes("china") || h.includes("korea") ||
    h.includes("india") || h.includes("singapore")
  ) {
    return ["Asia"];
  }
  if (
    h.includes("brazil") || h.includes("mexico") || h.includes("argentina") ||
    h.includes("chile") || h.includes("colombia")
  ) {
    return ["LatAm"];
  }
  // North America + Europe both fall back to the US market bucket (proxy).
  return ["US"];
}

/** Map a women's-health sector onto the nearest maternal condition bucket. */
function proxyCondition(sector: string): MaternalCondition {
  const s = sector.toLowerCase();
  if (
    s.includes("maternal") || s.includes("preeclam") || s.includes("pregnan")
  ) {
    return "maternal_mortality";
  }
  if (s.includes("diabet")) return "gestational_diabetes";
  if (s.includes("sickle")) return "sickle_cell";
  if (
    s.includes("pcos") || s.includes("fertil") || s.includes("reproductive") ||
    s.includes("menopause") || s.includes("gyn")
  ) {
    return "pcos";
  }
  return "maternal_mortality";
}

/**
 * Adapt one catalog company. A deal target gets no stage proxy because its
 * stage string has no pre-deal date.
 */
export function adaptQuantCompany(
  view: VerifiedCompanyView,
  options: { dealTarget?: boolean } = {},
): AdaptedQuantCompany {
  const raisedToDate = typeof view.totalFunding === "number"
    ? view.totalFunding
    : undefined;

  const dealTarget = options.dealTarget === true ||
    view.outcomeType === "acquired";
  const clinicalStage = dealTarget ? null : proxyClinicalStage(view.stage);
  const geographicFocus = inferGeographicFocus(view.hq);

  const company: QuantCompany = {
    id: view.id,
    name: view.name,
    sector: view.sector,
    fundingStage: view.stage,
    ...(clinicalStage ? { clinicalStage } : {}),
    ...(raisedToDate === undefined ? {} : { raisedToDate }),
    customerCount: 0, // not in verified data — not fabricated
    geographicFocus,
    condition: proxyCondition(view.sector),
    // annualRevenue, ebitda, targetMarketSize, clinicalEfficacy, teamMetrics:
    // intentionally undefined — absent from the verified dataset.
  };

  const proxiedFields = [
    clinicalStage
      ? "clinical stage (proxied from funding stage)"
      : withheldStageNote(view, dealTarget),
    geographicFocus.length === 0
      ? "geographic focus withheld — no headquarters"
      : "geographic focus (inferred from HQ)",
    "condition (inferred from sector)",
  ];
  if (raisedToDate === undefined) {
    proxiedFields.push("no disclosed funding — valuation cannot be anchored");
  }

  return {
    company,
    disclosedValuation: view.lastKnownValuation,
    hasValuationInput: typeof raisedToDate === "number" && raisedToDate > 0,
    proxiedFields,
  };
}

/** Adapt many companies, withholding stage proxies for known deal targets. */
export function adaptQuantCompanies(
  views: readonly VerifiedCompanyView[],
  dealTargetIds: ReadonlySet<string> = new Set(),
): AdaptedQuantCompany[] {
  return views.map((view) =>
    adaptQuantCompany(view, { dealTarget: dealTargetIds.has(view.id) })
  );
}

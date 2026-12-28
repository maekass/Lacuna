import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC_ROOT = path.resolve(__dirname, "../../../src");

/** Patterns that indicate fabricated M&A or outcome panels in app code. */
const FORBIDDEN_IN_SRC = [
  /\bmaDeals\b/,
  /\bVALIDATION_DATA\b/,
  /\bpreAcquisitionOAIS\b/,
  /\bAlpha Health\b/,
  /\bBig Pharma Co\b/,
  /expectedScaling:\s*[\d.]+/,
  /actualScaling:\s*[\d.]+/,
  /\bgenerateMarketSizing\b/,
  /\bfounder-pattern-analyzer\b/,
  /totalAddressableMarket:\s*base\.tam/,
  /\bMARKET_MULTIPLES\b/,
  /\bSTAGE_RD_MULTIPLES\b/,
  /\bEXIT_MULTIPLE_BY_STAGE\b/,
  /\bfunction (revenueMultiple|ebitdaMultiple)\b/,
];

function walk(dir: string): string[] {
  const entries = readdirSync(dir);
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      if (entry === "node_modules") continue;
      files.push(...walk(full));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

describe("no synthetic M&A demo data in src/", () => {
  it("does not contain known synthetic deal panels or maDeals stubs", () => {
    const files = walk(SRC_ROOT);
    const violations: string[] = [];

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      for (const pattern of FORBIDDEN_IN_SRC) {
        if (pattern.test(content)) {
          violations.push(
            `${path.relative(SRC_ROOT, file)} matched ${pattern}`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("deal dossier does not import keyword classifiers or invented TAM panels", () => {
    const files = [
      "app/sections/DealDetailPage.tsx",
      "app/(product)/deals/[id]/page.tsx",
      "lib/deals/getDealDetailView.ts",
      "lib/deals/empowermentContextForDeal.ts",
      "lib/deals/keyedRegulatoryCitations.ts",
      "lib/gamma/formatDealBrief.ts",
      "app/sections/DealsPage.tsx",
      "components/DealEmpowermentContext.tsx",
      "lib/data/verifiedDataHelpers.ts",
    ];
    const forbidden = [
      /\bclassifyEvidence\b/,
      /quant\/priors/,
      /\bgenerateMarketSizing\b/,
      /\bCommercializationReadiness\b/,
      /\bSTRATEGIC_ACQUIRERS\b/,
      /\bPipelineStatusStrip\b/,
      /\bbuildPatientEmpowermentSnapshot\b/,
      /\bmatchKeywords\b/,
      /\bgenerateText\b/,
      /\bgenerateObject\b/,
      /\bgenerateAcquisitionInsights\b/,
      /\bitem201Excerpt\b/,
      /\benrichCompanyFromPublicApis\b/,
      /\bfetchClinicalTrialsGov\b/,
      /\bfetchOpenFda\b/,
      /\/api\/clinical-trials/,
      /\/api\/evidence\/clinical-trials/,
      /\/api\/evidence\/fda/,
      /\/api\/enrichment\/company/,
      /\/api\/enrichment\/market-context/,
      /\bfetchMarketContext\b/,
      /\bClinicalTrialTracker\b/,
      /\bEvidenceMaturityDashboard\b/,
      /\bclinicaltrials-mcp-connector\b/,
      /\bopenfda-mcp-connector\b/,
      /\bcms-reimbursement-connector\b/,
      /\bcmsUtilizationProvider\b/,
    ];
    const violations: string[] = [];
    for (const relative of files) {
      const content = readFileSync(path.join(SRC_ROOT, relative), "utf8");
      for (const pattern of forbidden) {
        if (pattern.test(content)) {
          violations.push(`${relative} matched ${pattern}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("deal dossier does not render live ClinicalTrials/FDA/CMS name search", () => {
    const page = readFileSync(
      path.join(SRC_ROOT, "app/sections/DealDetailPage.tsx"),
      "utf8",
    );
    expect(page).not.toMatch(/ClinicalTrials|openFDA|\/api\/enrichment/);
    expect(page).not.toMatch(/cmsUtilization|cms-reimbursement/);
    const view = readFileSync(
      path.join(SRC_ROOT, "lib/deals/getDealDetailView.ts"),
      "utf8",
    );
    expect(view).toMatch(/keyedRegulatoryCitationsForTarget/);
    expect(page).toMatch(
      /regulatoryCitations\.length > 0 &&\s*getAssayRecord\(deal\.target\.id\)\s*\?/,
    );
    expect(view).not.toMatch(/enrichCompanyFromPublicApis/);
  });

  it("deal economics never fall back to lastKnownValuation as a second price", () => {
    const economics = readFileSync(
      path.join(SRC_ROOT, "components/DealEconomicsCard.tsx"),
      "utf8",
    );
    expect(economics).not.toMatch(/lastKnownValuation/);
    expect(economics).toMatch(/INSUFFICIENT_DISCLOSED_DATA/);
    expect(economics).not.toMatch(/dealValue \?\?|dealValue \|\|/);
    const page = readFileSync(
      path.join(SRC_ROOT, "app/sections/DealDetailPage.tsx"),
      "utf8",
    );
    expect(page).not.toMatch(/deal\.target\.lastKnownValuation/);
    expect(page).toMatch(/targetLastKnownValuation/);
  });

  it("deal dossier leaves strategicRationale as curated JSON copy", () => {
    const page = readFileSync(
      path.join(SRC_ROOT, "app/sections/DealDetailPage.tsx"),
      "utf8",
    );
    expect(page).toMatch(/acq\.strategicRationale/);
    expect(page).toMatch(/Curated copy from the verified dataset/);
    expect(page).toMatch(/not an 8-K LLM summary/);
    const draft = readFileSync(
      path.join(SRC_ROOT, "lib/ingestion/buildPromotionDraft.ts"),
      "utf8",
    );
    expect(draft).not.toMatch(
      /strategicRationale:\s*buildStrategicRationale\(deal\)/,
    );
    expect(draft).toMatch(/resolveStrategicRationale\(reviewer\)/);
    expect(draft).not.toMatch(
      /item201Excerpt[\s\S]{0,80}strategicRationale/,
    );
  });

  it("deal economics, comps, and dual-source do not import research heuristics", () => {
    const files = [
      "components/DealEconomicsCard.tsx",
      "components/DealComparableTables.tsx",
      "components/EvidenceLadder.tsx",
      "lib/deals/evidenceLadder.ts",
      "lib/deals/listComparableDeals.ts",
      "lib/deals/listAcquirerDeals.ts",
      "lib/deals/dealTiming.ts",
      "lib/deals/dealMetricModels.ts",
      "lib/deals/getDealDetailView.ts",
      "lib/gamma/formatDealBrief.ts",
      "components/ValuationMatrix.tsx",
      "components/ValuationMatrixGrid.tsx",
      "components/QuantValuationPanel.tsx",
    ];
    const forbidden = [
      /patientEmpowermentPipeline/,
      /buildPatientEmpowermentSnapshot/,
      /acquirer-prediction-engine/,
      /cms-reimbursement-connector/,
      /burdenCapitalGap/,
      /classifyEvidence/,
      /matchKeywords/,
      /selectVerifiedComparables/,
      /analyzeCompetitiveDynamics/,
      /heuristicProvenance/,
      /gapScoreForSector/,
      /heartDiligence/,
      /HeartDiligencePanel/,
      /catalyticVehicles/,
      /CatalyticVehiclesPanel/,
      /gallupPivotalSurvey/,
      /GallupPivotalSurveyPanel/,
    ];
    const violations: string[] = [];
    for (const relative of files) {
      const content = readFileSync(path.join(SRC_ROOT, relative), "utf8");
      for (const pattern of forbidden) {
        if (pattern.test(content)) {
          violations.push(`${relative} matched ${pattern}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("does not map lastKnownValuation onto revenue as a TAM fallback", () => {
    const mapper = readFileSync(
      path.join(SRC_ROOT, "lib/data/companyProfileMapper.ts"),
      "utf8",
    );
    expect(mapper).not.toMatch(/revenue:\s*company\.lastKnownValuation/);
    const reimbursement = readFileSync(
      path.join(SRC_ROOT, "components/ReimbursementIntelligenceDashboard.tsx"),
      "utf8",
    );
    expect(reimbursement).not.toMatch(/revenue:\s*company\.lastKnownValuation/);
  });

  it("deals-page similarity does not use research affinity language", () => {
    const similarity = readFileSync(
      path.join(SRC_ROOT, "components/CompanySimilarity.tsx"),
      "utf8",
    );
    expect(similarity).not.toMatch(/Sector affinity/);
    expect(similarity).toMatch(/Sector overlap/);
    expect(similarity).toMatch(/not a valuation peer set/);
  });

  it("withholds invented TAM multiples, editorial stage medians, and synthetic ML scores", () => {
    const engine = readFileSync(
      path.join(SRC_ROOT, "lib/quant/valuationEngine.ts"),
      "utf8",
    );
    expect(engine).not.toMatch(/TAM_PENETRATION/);
    expect(engine).toMatch(/HEURISTIC_WITHHELD/);
    const gap = readFileSync(
      path.join(SRC_ROOT, "lib/valuation/burdenCapitalGap.ts"),
      "utf8",
    );
    expect(gap).not.toMatch(/STAGE_MEDIANS_M/);
    expect(gap).toMatch(/return null/);
    const acquirer = readFileSync(
      path.join(SRC_ROOT, "data/acquirer-prediction-engine.ts"),
      "utf8",
    );
    expect(acquirer).not.toMatch(
      /estimatedBiddingWarPremium = competitiveThreatLevel/,
    );
    expect(acquirer).toMatch(/estimatedBiddingWarPremium: null/);
    const tracker = readFileSync(
      path.join(SRC_ROOT, "components/ClinicalTrialTracker.tsx"),
      "utf8",
    );
    expect(tracker).not.toMatch(
      /scoreClinicalTrial|areClinicalTrialMlScoresReleased/,
    );
    expect(tracker).toMatch(/Model-derived trial scores are not displayed/);
    const predictor = readFileSync(
      path.join(SRC_ROOT, "lib/quant/predictionEngines.ts"),
      "utf8",
    );
    expect(predictor).not.toMatch(/UNCALIBRATED_BASE_RATE/);
  });
});

describe("DataPipelineStatus is not fabricated", () => {
  it("contains no hardcoded durations, error counts, or 0.7× heuristics", () => {
    const source = readFileSync(
      path.join(SRC_ROOT, "components/DataPipelineStatus.tsx"),
      "utf8",
    );
    expect(source).not.toMatch(/durationMs:\s*\d+/);
    expect(source).not.toMatch(/errorCount:\s*[1-9]/);
    expect(source).not.toMatch(/\*\s*0\.\d/);
    expect(source).not.toMatch(/Success Rate/);
  });
});

describe("test fixtures use verified JSON slice", () => {
  it("minimalVerifiedDataset references real verified company names", async () => {
    const { minimalVerifiedDataset } = await import("../../helpers/fixtures");
    expect(
      minimalVerifiedDataset.companies.some((c) =>
        c.name === "Biotheranostics"
      ),
    ).toBe(true);
    expect(minimalVerifiedDataset.acquisitions[0].targetName).toBe(
      "Biotheranostics",
    );
    expect(minimalVerifiedDataset.provenance.sources.length).toBeGreaterThan(0);
  });
});

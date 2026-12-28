/**
 * Acquisition, health-impact, and portfolio engines.
 */

import {
  composeAcquisitionIndex,
  sectorShareAdjustment,
} from "./acquisitionIndex";
import type { EmpiricalPriors } from "./empiricalPriors";
import { getSectorPrior } from "./empiricalPriors";
import {
  isSufficient,
  missingInput,
  numericOrNull,
  pointEstimate,
} from "./estimators";
import { type ExitRateBasis, indexExitRate } from "./leaveOneOutExitRate";
import { acquisitionModelCaveats, portfolioCaveats } from "./presentation";
import { classifyValuationType, DRIVER_WEIGHTS } from "./priors";
import type {
  AcquisitionPredictionResult,
  HealthImpactProjection,
  PortfolioRecommendation,
  QuantCompany,
  QuantValue,
  ScoredQuantCompany,
} from "./types";
import { ValuationEngine } from "./valuationEngine";

export class AcquisitionPredictor {
  constructor(private readonly priors?: EmpiricalPriors) {}

  private scoreClinicalValidation(company: QuantCompany): number {
    if (!company.clinicalStage) return 0;
    const stageScores = {
      preclinical: 1,
      phase2: 4,
      phase3: 7,
      fda_approved: 10,
    } as const;
    let score = stageScores[company.clinicalStage];
    if (company.clinicalEfficacy) {
      if (company.clinicalEfficacy.africanRepresentation > 0.2) score += 2;
      if (company.clinicalEfficacy.populationDiversity > 0.7) score += 1;
    }
    return Math.min(score, 10);
  }

  private scoreMarketTiming(company: QuantCompany): number {
    let score = 5;
    if (typeof company.raisedToDate === "number" && company.raisedToDate < 10) {
      score += 1;
    }
    if (typeof company.raisedToDate === "number" && company.raisedToDate > 50) {
      score -= 2;
    }
    if (company.annualRevenue && company.annualRevenue > 10) score += 2;
    if ((company.targetMarketSize ?? 0) > 1000) score += 2;
    if (company.geographicFocus.length > 2) score += 1;
    return Math.max(1, Math.min(score, 10));
  }

  private scoreTeam(company: QuantCompany): number {
    let score = 5;
    if (company.teamMetrics) {
      if (company.teamMetrics.founderSerialEntrepreneur) score += 3;
      score += company.teamMetrics.advisorStrength;
      score -= company.teamMetrics.retentionRisk * 0.5;
    }
    return Math.max(1, Math.min(score, 10));
  }

  private scoreStrategicFit(company: QuantCompany): number {
    let score = 5;
    score += 2;
    if (classifyValuationType(company.sector) === "biotech") score += 2;
    if (company.geographicFocus.includes("Africa")) score += 1;
    return Math.min(score, 10);
  }

  /**
   * Null when no headquarters was recorded. A known region that matches
   * neither the US nor Africa scores 0 and keeps its weight.
   */
  private scoreGeographicArbitrage(company: QuantCompany): number | null {
    if (company.geographicFocus.length === 0) return null;
    let score = 0;
    if (company.geographicFocus.includes("Africa")) {
      score += 5;
      if (company.geographicFocus.includes("US")) score += 3;
    } else if (company.geographicFocus.includes("US")) {
      score += 2;
    }
    return score;
  }

  /**
   * Leave-one-out exit share for a catalog company. The in-sample sector or
   * overall share is used only when the company is outside the catalog or
   * membership was not recorded, and that case stays labeled `in_sample`.
   */
  private indexBaseRate(company: QuantCompany): {
    rate: QuantValue<number>;
    basis: ExitRateBasis;
  } {
    if (!this.priors) {
      return {
        basis: "in_sample",
        rate: missingInput("No empirical priors for exit-rate CI"),
      };
    }
    const result = indexExitRate(this.priors, company);
    return { rate: result.rate, basis: result.basis };
  }

  /**
   * Sector-share adjustment passed to `composeAcquisitionIndex`, which applies
   * it uniformly to the exit-rate point estimate and both interval bounds.
   * Delegates to `sectorShareAdjustment` (single source of the scale constant);
   * returns 1 when no sector prior exists.
   */
  private sectorMultiplier(company: QuantCompany): number {
    if (!this.priors || this.priors.dealCount <= 0) return 1;
    const sectorPrior = getSectorPrior(this.priors, company.sector);
    if (!sectorPrior) return 1;
    return sectorShareAdjustment(
      sectorPrior.dealCount / this.priors.dealCount,
    );
  }

  predictAcquisition(company: QuantCompany): AcquisitionPredictionResult {
    const driverScores = {
      clinicalValidation: this.scoreClinicalValidation(company),
      marketTiming: this.scoreMarketTiming(company),
      teamQuality: this.scoreTeam(company),
      strategicFit: this.scoreStrategicFit(company),
      geographicArbitrage: this.scoreGeographicArbitrage(company),
    };

    // A withheld driver is left out and the remaining weights are
    // renormalized. Scoring it as 0 would treat missing headquarters
    // as a known geography outside the US and Africa.
    let weighted = 0;
    let weightSum = 0;
    for (
      const key of Object.keys(DRIVER_WEIGHTS) as Array<
        keyof typeof DRIVER_WEIGHTS
      >
    ) {
      const score = driverScores[key];
      if (score === null) continue;
      weighted += score * DRIVER_WEIGHTS[key];
      weightSum += DRIVER_WEIGHTS[key];
    }
    const weightedScore = weightSum > 0 ? weighted / weightSum / 10 : 0;

    const { rate: exitRate, basis } = this.indexBaseRate(company);
    let probability: QuantValue<number>;
    if (!company.clinicalStage) {
      probability = missingInput(
        "Clinical stage unavailable — no pre-deal funding round is recorded, and outcome labels are not used as a stage proxy",
      );
    } else if (isSufficient(exitRate)) {
      probability = composeAcquisitionIndex({
        weightedScore,
        baseRate: exitRate.value,
        confidenceInterval: exitRate.confidenceInterval,
        sectorAdjustment: this.sectorMultiplier(company),
        sampleSize: exitRate.sampleSize,
        disclosedFraction: exitRate.disclosedFraction,
        selectionCaveat: exitRate.selectionCaveat,
      });
    } else {
      probability = missingInput(
        "Insufficient disclosed data — uncalibrated exit-rate priors are not used",
      );
    }

    const timelineMap = {
      preclinical: 60,
      phase2: 48,
      phase3: 24,
      fda_approved: 12,
    } as const;

    const riskFactors: string[] = [];
    if (driverScores.clinicalValidation < 5) {
      riskFactors.push("Early clinical stage");
    }
    if (driverScores.teamQuality < 5) riskFactors.push("Weak management team");
    if (
      company.geographicFocus.length > 0 &&
      !company.geographicFocus.includes("US")
    ) {
      riskFactors.push("Limited US presence");
    }
    if (
      driverScores.geographicArbitrage !== null &&
      driverScores.geographicArbitrage < 2
    ) {
      riskFactors.push("Geographic concentration risk");
    }

    return {
      probability,
      timelineMonths: company.clinicalStage
        ? timelineMap[company.clinicalStage]
        : 0,
      driverScores,
      riskFactors,
      modelCaveats: acquisitionModelCaveats(this.priors, exitRate, basis),
    };
  }
}

export class HealthImpactModeler {
  modelImpact(_company: QuantCompany): HealthImpactProjection {
    return {
      annualLivesSaved: [],
      cumulativeLivesSaved: 0,
      costPerLifeSaved: Infinity,
      revenueProjection: [],
      adoptionCurve: [],
      assumptions: [
        "Insufficient disclosed data — invented population, mortality, and price priors are not used.",
      ],
    };
  }
}

export class PortfolioOptimizer {
  optimizePortfolio(
    candidates: QuantCompany[],
    budget = 250,
    impactFloor = 100000,
  ): PortfolioRecommendation {
    const valuationEngine = new ValuationEngine();
    const predictor = new AcquisitionPredictor();
    const impactModeler = new HealthImpactModeler();

    const scoredCompanies: ScoredQuantCompany[] = candidates.map((company) => {
      const valuation = valuationEngine.valuateCompany(company);
      const impact = impactModeler.modelImpact(company);
      const prob = numericOrNull(
        predictor.predictAcquisition(company).probability,
      ) ?? 0;
      const acquisitionPrice = numericOrNull(valuation.consensus) ?? 0;
      const projectedExitValue = acquisitionPrice;
      const roi = acquisitionPrice > 0
        ? (projectedExitValue - acquisitionPrice) / acquisitionPrice
        : 0;

      return {
        ...company,
        acquisitionPrice,
        projectedExitValue,
        acquisitionProbability: prob,
        projectedLivesSaved: impact.cumulativeLivesSaved,
        projectedRevenue: 0,
        roi,
        riskAdjustedRoi: roi * prob,
      };
    });

    const sorted = [...scoredCompanies].sort((a, b) =>
      (b.riskAdjustedRoi / (b.acquisitionPrice || 1)) -
      (a.riskAdjustedRoi / (a.acquisitionPrice || 1))
    );

    const portfolio: ScoredQuantCompany[] = [];
    let remainingBudget = budget;
    let totalLivesSaved = 0;
    const conditionsUsed = new Set<QuantCompany["condition"]>();

    for (const company of sorted) {
      const price = company.acquisitionPrice || 0;
      if (price <= 0) continue;
      if (conditionsUsed.has(company.condition)) continue;
      if (price > remainingBudget) continue;
      portfolio.push(company);
      remainingBudget -= price;
      totalLivesSaved += company.projectedLivesSaved;
      conditionsUsed.add(company.condition);
      if (portfolio.length >= 5 || totalLivesSaved >= impactFloor) break;
    }

    const totalInvestment = portfolio.reduce(
      (s, c) => s + c.acquisitionPrice,
      0,
    );
    const projectedExitValue = portfolio.reduce(
      (s, c) => s + c.projectedExitValue,
      0,
    );
    const roiValue = totalInvestment > 0
      ? (projectedExitValue - totalInvestment) / totalInvestment
      : 0;
    const expectedROI: QuantValue<number> = totalInvestment > 0
      ? pointEstimate(roiValue, "Portfolio-level ROI — no BCa resample")
      : missingInput("Empty portfolio");

    return {
      companies: portfolio,
      totalInvestment,
      projectedExitValue,
      expectedROI,
      projectedLivesSaved: totalLivesSaved,
      synergiesValue: portfolio.length * 5 + (portfolio.length > 0 ? 15 : 0),
      diversificationScore: conditionsUsed.size /
        Math.min(conditionsUsed.size + 1, 5),
      caveats: portfolioCaveats(),
    };
  }
}

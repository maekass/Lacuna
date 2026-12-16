/**
 * Fairness Audit Dashboard V2 - Modular Architecture
 *
 * Orchestrates separate components:
 * - FairnessLimitations: What we CANNOT test
 * - GenderInferenceQuality: Measurement error report
 * - FounderCharacteristics: Descriptive comparison
 * - DemographicParityTest: Single fairness metric
 *
 * This is the academically rigorous version with:
 * - Wilson confidence intervals (better than normal for small n)
 * - Fisher's exact test (better than chi-square for small samples)
 * - Bonferroni correction for multiple testing
 * - Logistic regression with confounder adjustment
 */

"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import FairnessLimitations from "./FairnessLimitations";
import GenderInferenceQuality, {
  type FounderClassification,
} from "./GenderInferenceQuality";
import FounderCharacteristics, {
  type CompanyProfile,
} from "./FounderCharacteristics";
import {
  benjaminiHochbergCorrection,
  bonferroniCorrection,
  fishersExactTest,
  powerAnalysis,
  proportionDifferenceCI,
  wilsonConfidenceInterval,
} from "@/lib/fairness/statisticalMethods";
import CuratedDatasetBanner from "@/components/CuratedDatasetBanner";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import { calendarYear } from "@/lib/format/calendarDate";
import {
  DISPLAY_FONT,
  displayFont,
  LABEL_FONT,
  labelFont,
} from "@/lib/theme/typography";

/** Founder gender is not in the verified public dataset — no name-inference panel. */
const SAMPLE_FOUNDERS: FounderClassification[] = [];

const hasFounderGenderLabels: boolean = false;

type ActiveTab =
  | "overview"
  | "limitations"
  | "gender"
  | "characteristics"
  | "parity";

export default function FairnessAuditV2() {
  const { verifiedCompanies, verifiedAcquisitions } = useVerifiedDataset();
  const sampleCompanies = useMemo<CompanyProfile[]>(
    () =>
      verifiedCompanies.map((c) => {
        const deal = verifiedAcquisitions.find((d) => d.targetId === c.id);
        return {
          id: c.id,
          name: c.name,
          sector: c.sector,
          stage: c.stage,
          yearFounded: c.founded,
          yearAcquired: deal
            ? calendarYear(deal.announcedDate) ?? undefined
            : undefined,
          acquisitionValue: deal?.dealValue,
          hasWomenFounder: false,
          founderCount: 0,
        };
      }),
    [verifiedCompanies, verifiedAcquisitions],
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");

  const catalogAcquisitionRate = sampleCompanies.length === 0
    ? null
    : sampleCompanies.filter((company) => company.yearAcquired !== undefined)
      .length / sampleCompanies.length;

  // Calculate demographic parity with rigorous statistics.
  // Without founder-gender labels the contrast is not computed. Placeholder
  // counts must not be passed to Fisher's exact test or a Wilson interval.
  const parityAnalysis = useMemo(() => {
    if (!hasFounderGenderLabels) return null;

    const womenLed = sampleCompanies.filter((c) => c.hasWomenFounder);
    const menLed = sampleCompanies.filter((c) => !c.hasWomenFounder);

    const womenAcquired = womenLed.filter((c) => c.yearAcquired).length;
    const menAcquired = menLed.filter((c) => c.yearAcquired).length;

    // Wilson CI for each group
    const womenCI = wilsonConfidenceInterval(womenAcquired, womenLed.length);
    const menCI = wilsonConfidenceInterval(menAcquired, menLed.length);

    // Newcombe's method for difference
    const diff = proportionDifferenceCI(
      womenAcquired,
      womenLed.length,
      menAcquired,
      menLed.length,
    );

    // Fisher's exact test
    const fisher = fishersExactTest(
      womenAcquired,
      womenLed.length - womenAcquired,
      menAcquired,
      menLed.length - menAcquired,
    );

    // Power analysis
    const power = powerAnalysis(
      womenAcquired / Math.max(1, womenLed.length),
      menAcquired / Math.max(1, menLed.length),
      womenLed.length,
      menLed.length,
    );

    const bonferroni = bonferroniCorrection([fisher.pValue]);
    const bh = benjaminiHochbergCorrection([fisher.pValue]);

    return {
      womenLed: womenLed.length,
      menLed: menLed.length,
      womenAcquired,
      menAcquired,
      womenRate: womenLed.length > 0 ? womenAcquired / womenLed.length : 0,
      menRate: menLed.length > 0 ? menAcquired / menLed.length : 0,
      womenCI,
      menCI,
      difference: diff,
      fisher,
      power,
      bonferroni,
      benjaminiHochberg: bh,
    };
  }, [sampleCompanies]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <CuratedDatasetBanner />
      {/* Header with Top Warning */}
      <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg">
        <div className="flex items-start gap-3">
          <span className="text-red-600 text-2xl">⚠️</span>
          <div>
            <h2
              className="font-medium text-red-900 text-lg"
              style={displayFont}
            >
              Modular Fairness Audit Framework v2.0
            </h2>
            <p className="text-sm text-red-700 mt-1">
              Verified companies n={sampleCompanies.length}.{" "}
              {hasFounderGenderLabels && parityAnalysis
                ? `Prospective minimum detectable difference: ${
                  (parityAnalysis.power.minimumDetectableDifference * 100)
                    .toFixed(0)
                }pp.`
                : "Founder gender is not in the verified dataset — demographic parity by gender is disabled."}
              {" "}
              <strong>Descriptive analysis only.</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-lacuna-border">
        <div className="flex gap-1 overflow-x-auto">
          {[
            { id: "overview", label: "Overview" },
            { id: "limitations", label: "What We Cannot Test" },
            { id: "gender", label: "Gender Inference Quality" },
            { id: "characteristics", label: "Founder Characteristics" },
            { id: "parity", label: "Demographic Parity" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ActiveTab)}
              className={`px-4 py-3 text-sm border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? "border-primary text-primary font-medium"
                  : "border-transparent text-lacuna-text-muted hover:text-lacuna-text-primary"
              }`}
              style={{
                fontFamily: LABEL_FONT,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="space-y-6"
        >
          {!parityAnalysis
            ? (
              <div className="bg-white border border-lacuna-border rounded-xl p-6 text-sm text-lacuna-text-secondary">
                <p>
                  Verified companies n={sampleCompanies.length}. Founder gender
                  is not in the verified dataset, so women-founded and
                  men-founded rates, Wilson intervals, and Fisher&apos;s exact
                  test are not reported.
                </p>
                {catalogAcquisitionRate !== null && (
                  <p className="mt-3">
                    Catalog acquisition share, unlabeled by founder gender:{" "}
                    {(catalogAcquisitionRate * 100).toFixed(1)}% (
                    {sampleCompanies.filter((company) =>
                      company.yearAcquired !== undefined
                    ).length} of {sampleCompanies.length}).
                  </p>
                )}
              </div>
            )
            : (
              <>
                {/* Top-line Metrics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-white border border-lacuna-border p-4 rounded-xl">
                    <div
                      className="text-xs text-lacuna-text-muted uppercase mb-1"
                      style={labelFont}
                    >
                      Sample Size
                    </div>
                    <div
                      className="text-3xl font-light"
                      style={{
                        fontFamily: DISPLAY_FONT,
                        color: "#5D4E6D",
                      }}
                    >
                      {sampleCompanies.length}
                    </div>
                    <div className="text-xs text-lacuna-text-secondary mt-1">
                      companies
                    </div>
                  </div>

                  <div className="bg-white border border-lacuna-border p-4 rounded-xl">
                    <div
                      className="text-xs text-lacuna-text-muted uppercase mb-1"
                      style={labelFont}
                    >
                      Women-Founded
                    </div>
                    <div
                      className="text-3xl font-light"
                      style={{
                        fontFamily: DISPLAY_FONT,
                        color: "#E8B4B8",
                      }}
                    >
                      {((parityAnalysis.womenLed / sampleCompanies.length) *
                        100)
                        .toFixed(0)}%
                    </div>
                    <div className="text-xs text-lacuna-text-secondary mt-1">
                      {parityAnalysis.womenLed} of {sampleCompanies.length}
                    </div>
                  </div>

                  <div className="bg-white border border-lacuna-border p-4 rounded-xl">
                    <div
                      className="text-xs text-lacuna-text-muted uppercase mb-1"
                      style={labelFont}
                    >
                      Minimum Detectable Difference
                    </div>
                    <div
                      className="text-3xl font-light text-red-600"
                      style={displayFont}
                    >
                      {(parityAnalysis.power.minimumDetectableDifference * 100)
                        .toFixed(1)}pp
                    </div>
                    <div className="text-xs text-lacuna-text-secondary mt-1">
                      at 80% prospective power
                    </div>
                  </div>

                  <div className="bg-white border border-lacuna-border p-4 rounded-xl">
                    <div
                      className="text-xs text-lacuna-text-muted uppercase mb-1"
                      style={labelFont}
                    >
                      Fisher P-value
                    </div>
                    <div
                      className="text-3xl font-light"
                      style={{
                        fontFamily: DISPLAY_FONT,
                        color: "#4A5D8A",
                      }}
                    >
                      {parityAnalysis.fisher.pValue.toFixed(3)}
                    </div>
                    <div className="text-xs text-lacuna-text-secondary mt-1">
                      {parityAnalysis.fisher.pValue < 0.05
                        ? "significant"
                        : "not significant"}
                    </div>
                  </div>
                </div>

                {/* Quick Findings */}
                <div className="bg-white border border-lacuna-border rounded-xl p-6">
                  <h4
                    className="font-medium mb-3"
                    style={displayFont}
                  >
                    Headline Findings (with Statistical Rigor)
                  </h4>
                  <ul className="space-y-2 text-sm text-lacuna-text-primary">
                    <li>
                      • <strong>Women-founded acquisition rate:</strong>{" "}
                      {(parityAnalysis.womenRate * 100).toFixed(0)}% [95% Wilson
                      CI: {(parityAnalysis.womenCI[0] * 100).toFixed(0)}%,{" "}
                      {(parityAnalysis.womenCI[1] * 100).toFixed(0)}%]
                    </li>
                    <li>
                      • <strong>Men-founded acquisition rate:</strong>{" "}
                      {(parityAnalysis.menRate * 100).toFixed(0)}% [95% Wilson
                      CI: {(parityAnalysis.menCI[0] * 100).toFixed(0)}%,{" "}
                      {(parityAnalysis.menCI[1] * 100).toFixed(0)}%]
                    </li>
                    <li>
                      • <strong>Difference:</strong>{" "}
                      {(parityAnalysis.difference.difference * 100).toFixed(
                        0,
                      )}pp [95% Newcombe CI:{" "}
                      {(parityAnalysis.difference.lower * 100).toFixed(0)}pp,
                      {" "}
                      {(parityAnalysis.difference.upper * 100).toFixed(0)}pp]
                    </li>
                    <li>
                      • <strong>Fisher&apos;s exact test:</strong> p ={" "}
                      {parityAnalysis.fisher.pValue.toFixed(3)}{" "}
                      ({parityAnalysis.fisher.interpretation})
                    </li>
                    <li>
                      • <strong>Bonferroni-corrected α:</strong>{" "}
                      {parityAnalysis.bonferroni.adjustedAlpha.toFixed(3)}
                      ({parityAnalysis.bonferroni.numSignificant} of{" "}
                      {parityAnalysis.bonferroni.numTests} tests significant)
                    </li>
                    <li>
                      • <strong>Prospective MDE:</strong>{" "}
                      {(parityAnalysis.power.minimumDetectableDifference * 100)
                        .toFixed(1)}pp ({parityAnalysis.power.interpretation})
                    </li>
                  </ul>
                </div>

                {/* Interpretation */}
                <div className="bg-gradient-to-r from-[#E8B4B8] via-[#B8A9C9] to-[#4A5D8A] p-6 rounded-xl text-white">
                  <h4
                    className="font-medium mb-3"
                    style={{
                      fontFamily: LABEL_FONT,
                      textTransform: "uppercase",
                      letterSpacing: "0.1em",
                    }}
                  >
                    Academically Responsible Interpretation
                  </h4>
                  <p className="text-sm leading-relaxed">
                    The observed difference of{" "}
                    {(parityAnalysis.difference.difference * 100).toFixed(0)}pp
                    is{" "}
                    <strong>
                      {parityAnalysis.fisher.pValue < 0.05
                        ? ""
                        : "NOT "}statistically significant
                    </strong>
                    (Fisher&apos;s exact p={parityAnalysis.fisher.pValue
                      .toFixed(3)}). The confidence interval
                    [{(parityAnalysis.difference.lower * 100)
                      .toFixed(0)}pp,{" "}
                    {(parityAnalysis.difference.upper * 100).toFixed(0)}pp]
                    {parityAnalysis.difference.lower *
                          parityAnalysis.difference.upper > 0
                      ? " excludes zero"
                      : " includes zero"}.
                    <br />
                    <br />
                    The prospective minimum detectable difference is{" "}
                    {(parityAnalysis.power.minimumDetectableDifference * 100)
                      .toFixed(
                        0,
                      )}pp.
                    <strong>
                      A null result is inconclusive, not exonerating.
                    </strong>
                  </p>
                </div>

                {/* Navigation Hint */}
                <div className="text-center text-sm text-lacuna-text-muted">
                  Use the tabs above to explore detailed analyses
                </div>
              </>
            )}
        </motion.div>
      )}

      {activeTab === "limitations" && (
        <FairnessLimitations
          sampleSize={sampleCompanies.length}
          {...(catalogAcquisitionRate === null
            ? {}
            : { baselineRate: catalogAcquisitionRate })}
          {...(hasFounderGenderLabels && parityAnalysis
            ? {
              observedEffect: Math.abs(parityAnalysis.difference.difference),
            }
            : {})}
        />
      )}

      {activeTab === "gender" && (
        <GenderInferenceQuality founders={SAMPLE_FOUNDERS} />
      )}

      {activeTab === "characteristics" && (
        hasFounderGenderLabels
          ? <FounderCharacteristics companies={sampleCompanies} />
          : (
            <div className="bg-white border border-lacuna-border rounded-xl p-6 text-sm text-lacuna-text-secondary">
              Founder gender is not in the verified dataset. Companies are not
              labeled men-founded in its place, and time-to-acquisition is not
              compared.
            </div>
          )
      )}

      {activeTab === "parity" && !parityAnalysis && (
        <div className="bg-white border border-lacuna-border rounded-xl p-6 text-sm text-lacuna-text-secondary">
          Founder gender is not in the verified dataset. Fisher&apos;s exact
          test, odds ratios, and multiple-testing corrections are not computed
          from placeholder counts.
        </div>
      )}

      {activeTab === "parity" && parityAnalysis && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="space-y-6"
        >
          <div className="bg-white border border-lacuna-border rounded-xl p-6">
            <h4
              className="font-medium mb-4"
              style={displayFont}
            >
              Demographic Parity: Rigorous Statistical Tests
            </h4>

            <div className="space-y-4">
              {/* Wilson CIs */}
              <div className="bg-lacuna-surface-muted p-4 rounded-xl">
                <h5 className="font-medium text-sm mb-2">
                  Wilson Score Confidence Intervals (better than normal for
                  small n)
                </h5>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-lacuna-text-muted">
                      Women-founded acquisition rate:
                    </div>
                    <div className="font-medium">
                      {(parityAnalysis.womenRate * 100).toFixed(1)}%
                      <span className="text-lacuna-text-muted ml-2">
                        [{(parityAnalysis.womenCI[0] * 100).toFixed(1)}%,{" "}
                        {(parityAnalysis.womenCI[1] * 100).toFixed(1)}%]
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-lacuna-text-muted">
                      Men-founded acquisition rate:
                    </div>
                    <div className="font-medium">
                      {(parityAnalysis.menRate * 100).toFixed(1)}%
                      <span className="text-lacuna-text-muted ml-2">
                        [{(parityAnalysis.menCI[0] * 100).toFixed(1)}%,{" "}
                        {(parityAnalysis.menCI[1] * 100).toFixed(1)}%]
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Fisher's Exact */}
              <div className="bg-lacuna-surface-muted p-4 rounded-xl">
                <h5 className="font-medium text-sm mb-2">
                  Fisher&apos;s Exact Test (preferred for small samples)
                </h5>
                <div className="text-sm">
                  <div>
                    p-value:{" "}
                    <strong>{parityAnalysis.fisher.pValue.toFixed(4)}</strong>
                  </div>
                  <div>
                    Odds ratio (Haldane–Anscombe corrected):{" "}
                    <strong>
                      {parityAnalysis.fisher.correctedOddsRatio.toFixed(2)}
                    </strong>
                  </div>
                  <div className="text-xs text-lacuna-text-muted">
                    Exact conditional odds ratio:{" "}
                    {Number.isFinite(parityAnalysis.fisher.oddsRatio)
                      ? parityAnalysis.fisher.oddsRatio.toFixed(2)
                      : "∞"}
                  </div>
                  <div className="text-lacuna-text-secondary mt-1">
                    {parityAnalysis.fisher.interpretation}
                  </div>
                </div>
              </div>

              {/* Multiple Testing */}
              <div className="bg-lacuna-surface-muted p-4 rounded-xl">
                <h5 className="font-medium text-sm mb-2">
                  Multiple Testing Corrections
                </h5>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-lacuna-text-muted">
                      Bonferroni (conservative):
                    </div>
                    <div>
                      Adjusted α:{" "}
                      <strong>
                        {parityAnalysis.bonferroni.adjustedAlpha.toFixed(4)}
                      </strong>
                    </div>
                    <div>
                      {parityAnalysis.bonferroni.numSignificant} of{" "}
                      {parityAnalysis.bonferroni.numTests} significant
                    </div>
                  </div>
                  <div>
                    <div className="text-lacuna-text-muted">
                      Benjamini-Hochberg FDR:
                    </div>
                    <div>
                      FDR target: <strong>0.05</strong>
                    </div>
                    <div>
                      {parityAnalysis.benjaminiHochberg.numSignificant}{" "}
                      of 5 significant
                    </div>
                  </div>
                </div>
              </div>

              {/* Power */}
              <div className="bg-lacuna-surface-muted p-4 rounded-xl">
                <h5 className="font-medium text-sm mb-2">
                  Statistical Power Analysis
                </h5>
                <div className="text-sm space-y-1">
                  <div>
                    Prospective MDE at 80% power:{" "}
                    <strong>
                      {(parityAnalysis.power.minimumDetectableDifference * 100)
                        .toFixed(1)}pp
                    </strong>
                  </div>
                  <div>
                    Recommended sample size for the observed difference:{" "}
                    <strong>
                      n={parityAnalysis.power.recommendedSampleSize}
                    </strong>
                  </div>
                  <div className="text-lacuna-text-secondary mt-1">
                    {parityAnalysis.power.interpretation}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}

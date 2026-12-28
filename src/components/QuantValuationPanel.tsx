"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import CuratedDatasetBanner from "@/components/CuratedDatasetBanner";
import ValueBasisMark from "@/components/ValueBasisMark";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import {
  BASIS_NOT_RECORDED,
  ledgerBasisLabel,
} from "@/lib/data/valueBasisLabel";
import { adaptQuantCompanies } from "@/lib/quant/adaptQuantCompany";
import { deriveEmpiricalPriors } from "@/lib/quant/empiricalPriors";
import {
  AcquisitionPredictor,
  isSufficient,
  numericOrNull,
  ValuationEngine,
} from "@/lib/quant/quantEngine";
import { DETERMINISTIC_COMPARISON_BOUNDARY } from "@/lib/research/evidenceBoundaries";

type DriverKey = keyof ReturnType<
  AcquisitionPredictor["predictAcquisition"]
>["driverScores"];

const DRIVER_LABELS: Record<DriverKey, string> = {
  clinicalValidation: "Clinical",
  marketTiming: "Timing",
  teamQuality: "Team",
  strategicFit: "Strategic fit",
  geographicArbitrage: "Geography",
};

interface Row {
  id: string;
  name: string;
  sector: string;
  clinicalStageProxy?: string;
  disclosedValuation?: number;
  modelEstimate: number | null;
  /** True when the estimate includes the verified comparable-deals anchor. */
  hasComparableAnchor: boolean;
  similarityIndex: number | null;
  topDriver: string;
}

function formatM(value: number): string {
  if (value >= 1000) return `$${(value / 1000).toFixed(1)}B`;
  return `$${Math.round(value)}M`;
}

export default function QuantValuationPanel() {
  const {
    verifiedCompanies,
    verifiedAcquisitions,
    admitFundingDenominator,
  } = useVerifiedDataset();
  const [showAll, setShowAll] = useState(false);

  const { rows, anchoredCount, priors } = useMemo(() => {
    // Data retrieval: derive empirical priors from the verified deal history
    // so valuations and exit base rates are anchored on real transactions.
    const empiricalPriors = deriveEmpiricalPriors(
      verifiedCompanies,
      verifiedAcquisitions,
      { admitFundingDenominator },
    );
    const engine = new ValuationEngine(empiricalPriors);
    const predictor = new AcquisitionPredictor(empiricalPriors);
    const adapted = adaptQuantCompanies(
      verifiedCompanies,
      new Set(verifiedAcquisitions.map((deal) => deal.targetId)),
    );

    const built: Row[] = adapted.map(
      ({ company, disclosedValuation, hasValuationInput }) => {
        const valuation = engine.valuateCompany(company);
        const prediction = predictor.predictAcquisition(company);
        const topDriver = (Object.entries(prediction.driverScores) as [
          DriverKey,
          number | null,
        ][])
          .flatMap((entry) =>
            entry[1] === null ? [] : [[entry[0], entry[1]] as const]
          )
          .sort((a, b) => b[1] - a[1])[0]?.[0];
        const consensusValue = numericOrNull(valuation.consensus);
        const hasComparableAnchor = valuation.valuations.some(
          (v) => v.methodName === "Comparable Deals" && v.confidence > 0,
        );
        const modelEstimate =
          hasValuationInput || (consensusValue !== null && consensusValue > 0)
            ? consensusValue
            : null;

        return {
          id: company.id,
          name: company.name,
          sector: company.sector,
          clinicalStageProxy: company.clinicalStage,
          disclosedValuation,
          modelEstimate: modelEstimate && modelEstimate > 0
            ? modelEstimate
            : null,
          hasComparableAnchor,
          similarityIndex: numericOrNull(prediction.probability),
          topDriver: topDriver ? DRIVER_LABELS[topDriver] : "Unavailable",
        };
      },
    );

    built.sort((a, b) => {
      if ((a.modelEstimate === null) !== (b.modelEstimate === null)) {
        return a.modelEstimate === null ? 1 : -1;
      }
      return (b.modelEstimate ?? 0) - (a.modelEstimate ?? 0);
    });

    return {
      rows: built,
      anchoredCount: built.filter((r) => r.hasComparableAnchor).length,
      priors: empiricalPriors,
    };
  }, [verifiedCompanies, verifiedAcquisitions, admitFundingDenominator]);

  const visibleRows = showAll ? rows : rows.slice(0, 12);

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <CuratedDatasetBanner className="mb-4" />

      <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
        <div>
          <h3 className="text-lg font-semibold text-lacuna-plum">
            Comparable context &amp; historical acquisition-pattern similarity
          </h3>
          <p className="text-sm text-lacuna-blue">
            Deterministic context engine. Rule-based comparable context and a
            weighted historical acquisition-pattern similarity — not a trained
            model and not investment advice.
          </p>
        </div>
        <span className="text-xs text-lacuna-blue/80 px-2 py-1 bg-lacuna-pink/10 rounded shrink-0">
          {anchoredCount}/{rows.length} anchored on verified comparable deals
        </span>
      </div>

      <div
        className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 leading-relaxed"
        role="note"
      >
        <strong>Empirically anchored:</strong>{" "}
        valuations now include a comparable-deals method derived from{" "}
        {priors.dealCount} verified acquisitions ({priors.disclosedDealCount}
        {" "}
        with disclosed values,{" "}
        {isSufficient(priors.medianFundingMultipleAllEstimate)
          ? `median exit/funding multiple ${
            priors.medianFundingMultipleAllEstimate.value.toFixed(1)
          }x`
          : "no funding multiples available"}). The in-sample catalog share is
        {" "}
        {isSufficient(priors.overallExitRateEstimate)
          ? `${(priors.overallExitRateEstimate.value * 100).toFixed(0)}% (${
            priors.acquiredCompanyCount ?? "—"
          }/${priors.companyCount})`
          : "unavailable"}
        . It counts every catalog company, including the company in each row.
        The similarity index uses a leave-one-out share that removes that
        company from the count. Small-n and disclosure-biased — exploratory
        framing, not advice.
      </div>

      <p
        role="note"
        className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900"
      >
        {DETERMINISTIC_COMPARISON_BOUNDARY}
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[780px]">
          <thead>
            <tr className="text-left text-xs text-lacuna-blue/70 border-b border-border">
              <th className="py-2 pr-3 font-medium">Company</th>
              <th className="py-2 px-3 font-medium">Sector</th>
              <th className="py-2 px-3 font-medium">Stage (proxy)</th>
              <th className="py-2 px-3 font-medium text-right">Disclosed</th>
              <th className="py-2 px-3 font-medium text-right">
                Heuristic est.
              </th>
              <th className="py-2 px-3 font-medium text-right">
                Historical acquisition-pattern similarity
              </th>
              <th className="py-2 pl-3 font-medium">Top driver</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <motion.tr
                key={row.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="border-b border-lacuna-lavender/20 hover:bg-lacuna-pink/5"
              >
                <td className="py-2 pr-3 font-medium text-lacuna-plum">
                  {row.name}
                </td>
                <td className="py-2 px-3 text-lacuna-blue">{row.sector}</td>
                <td className="py-2 px-3 text-lacuna-blue/80">
                  {row.clinicalStageProxy ?? (
                    <span
                      className="text-xs text-lacuna-blue/40"
                      title="No pre-deal funding round is recorded for this company"
                    >
                      withheld
                    </span>
                  )}
                </td>
                <td className="py-2 px-3 text-right text-lacuna-blue">
                  {typeof row.disclosedValuation === "number"
                    ? (
                      <>
                        {formatM(row.disclosedValuation)}
                        <ValueBasisMark
                          label={ledgerBasisLabel(
                            row.id,
                            "lastKnownValuation",
                          )}
                        />
                      </>
                    )
                    : <span className="text-lacuna-blue/40">—</span>}
                </td>
                <td className="py-2 px-3 text-right font-semibold text-lacuna-plum">
                  {row.modelEstimate !== null
                    ? (
                      <span
                        title={row.hasComparableAnchor
                          ? "Includes verified comparable-deals anchor"
                          : "Heuristic methods only — no sector comparables"}
                      >
                        {formatM(row.modelEstimate)}
                        <ValueBasisMark label={BASIS_NOT_RECORDED} />
                        {row.hasComparableAnchor && (
                          <span
                            className="ml-1 text-emerald-600"
                            aria-label="anchored on verified deals"
                          >
                            ●
                          </span>
                        )}
                      </span>
                    )
                    : (
                      <span
                        className="text-xs font-normal text-lacuna-blue/40"
                        title="No verified inputs to anchor a valuation"
                      >
                        insufficient inputs
                      </span>
                    )}
                </td>
                <td className="py-2 px-3 text-right text-lacuna-plum">
                  {row.similarityIndex != null
                    ? Math.round(row.similarityIndex * 100)
                    : "—"}
                </td>
                <td className="py-2 pl-3 text-lacuna-blue/80">
                  {row.topDriver}
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.length > 12 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-4 text-sm font-medium text-lacuna-plum hover:text-lacuna-blue transition-colors"
        >
          {showAll ? "Show fewer" : `Show all ${rows.length} companies`}
        </button>
      )}

      <p className="mt-4 text-xs text-lacuna-blue/60 leading-relaxed">
        Heuristic estimate uses verified comparable-deals anchors only. Invented
        TAM, revenue/EBITDA multiple, and R&amp;D-cost methods are withheld. The
        {" "}
        <span className="text-emerald-600">●</span>{" "}
        marker means the estimate includes an anchor from verified sector deals
        (median exit/funding multiples or median disclosed deal values).
        Historical acquisition-pattern similarity uses a leave-one-out exit
        share: the company in that row is removed from the acquired count and
        from the company count. The in-sample catalog share above includes that
        company and is not the index base rate. Driver weights remain heuristic;
        disclosed valuations are point-in-time public figures. Burden–capital
        gap scores stay on /research and do not decorate this table. Exploratory
        framing only.
      </p>
    </div>
  );
}

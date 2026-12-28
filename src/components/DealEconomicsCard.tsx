"use client";

import Metric from "@/components/Metric";
import {
  DEAL_VALUE_MODEL,
  PRE_DEAL_VALUATION_MODEL,
  PREMIUM_MULTIPLE_MODEL,
  PREMIUM_PERCENT_MODEL,
} from "@/lib/deals/dealMetricModels";
import type { DealDetailView } from "@/lib/deals";
import {
  considerationCaption,
  considerationLabel,
  INSUFFICIENT_DISCLOSED_DATA,
} from "@/lib/deals/dealDossierCopy";
import { BASIS_NOT_RECORDED, withBasisLabel } from "@/lib/data/valueBasisLabel";

const metricClass = "align-baseline font-semibold text-lacuna-plum";

function preDealAsOfLabel(
  date: string,
  precision?: "day" | "month" | "quarter" | "year",
): string {
  if (precision === "year") return `${date.slice(0, 4)}, year precision`;
  if (precision === "quarter") return `${date.slice(0, 7)}, quarter precision`;
  if (precision === "month") return `${date.slice(0, 7)}, month precision`;
  if (precision === "day") return `${date}, day precision`;
  return date;
}

function roundingGridLabel(gridM: number): string {
  return ` · rounding grid ±$${gridM}M`;
}

/** Price and premium for a deal dossier (one grid cell). */
export default function DealEconomicsCard({
  view,
  flush = false,
}: {
  view: DealDetailView;
  /** Parent panel owns the border. */
  flush?: boolean;
}) {
  const acq = view.deal.acquisition;
  return (
    <div
      className={flush
        ? "h-full bg-background p-4 sm:p-5"
        : "rounded-xl border border-border bg-card p-4 sm:p-5"}
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-lacuna-plum/80">
        Consideration
      </h2>
      <p className="mt-1 text-xs font-medium text-lacuna-blue/70">
        {typeof acq.dealValue === "number"
          ? considerationCaption(true, acq.dealValueNote)
          : "No estimate is substituted"}
      </p>
      <p className="mt-2 text-xl font-bold text-lacuna-plum sm:text-2xl">
        {typeof acq.dealValue === "number"
          ? (
            <Metric
              label={considerationLabel(acq.dealValue, acq.dealValueNote)}
              className="text-xl font-bold text-lacuna-plum sm:text-2xl"
              provenance={{
                kind: "proxy",
                value: acq.dealValue,
                model: DEAL_VALUE_MODEL,
                caveat: acq.dealValueNote,
              }}
              formatValue={(millions) =>
                withBasisLabel(
                  `$${millions.toLocaleString()}M`,
                  BASIS_NOT_RECORDED,
                )}
            />
          )
          : INSUFFICIENT_DISCLOSED_DATA}
      </p>
      {typeof acq.dealValue !== "number" && acq.dealValueNote?.trim()
        ? (
          <p className="mt-2 text-sm text-lacuna-blue">
            {acq.dealValueNote.trim()}
          </p>
        )
        : null}
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm text-lacuna-blue">
        {acq.dealStructure ? <span>{acq.dealStructure}</span> : null}
        {typeof view.premiumPercent === "number" &&
            typeof view.premiumMultiple === "number"
          ? (
            <>
              {acq.dealStructure ? <span aria-hidden>·</span> : null}
              <Metric
                label="Acquisition premium"
                className={metricClass}
                provenance={{
                  kind: "proxy",
                  value: view.premiumPercent,
                  model: PREMIUM_PERCENT_MODEL,
                  caveat: view.premiumAdmission.dayLevelReplay === "withheld"
                    ? "Catalog ratio of the recorded amounts. The pre-deal date is coarser than a day, so this is not a day-level replay."
                    : "Percent premium vs the cited pre-deal amount. Not a forecast.",
                }}
                formatValue={(pct) =>
                  `${pct >= 0 ? "+" : ""}${pct.toFixed(0)}% premium`}
              />
              <span>
                (
                <Metric
                  label="Price / pre-deal multiple"
                  className={metricClass}
                  provenance={{
                    kind: "proxy",
                    value: view.premiumMultiple,
                    model: PREMIUM_MULTIPLE_MODEL,
                    caveat:
                      "Disclosed dealValue ÷ preDealValuation after the numerator and denominator pass admission.",
                  }}
                  formatValue={(multiple) => `${multiple.toFixed(2)}×`}
                />
                )
              </span>
            </>
          )
          : null}
      </p>
      {view.premiumAdmission.detail
        ? (
          <p className="mt-2 text-xs leading-relaxed text-lacuna-blue/80">
            {view.premiumAdmission.detail}
          </p>
        )
        : null}
      {typeof acq.preDealValuation === "number"
        ? (
          <p className="mt-2 text-xs text-lacuna-blue/80">
            Pre-deal{" "}
            <Metric
              label="Pre-deal valuation"
              className={metricClass}
              provenance={{
                kind: "proxy",
                value: acq.preDealValuation,
                model: PRE_DEAL_VALUATION_MODEL,
                caveat: acq.preDealValuationSource,
              }}
              formatValue={(millions) =>
                withBasisLabel(
                  `~$${millions.toLocaleString()}M`,
                  BASIS_NOT_RECORDED,
                )}
            />
            {acq.preDealValuationDate
              ? ` · pre-deal mark: ${
                preDealAsOfLabel(
                  acq.preDealValuationDate,
                  acq.preDealValuationDatePrecision,
                )
              }`
              : ""}
            {typeof acq.preDealValuationRoundingGridM === "number"
              ? roundingGridLabel(acq.preDealValuationRoundingGridM)
              : ""}
            {acq.preDealValuationSource
              ? ` · ${acq.preDealValuationSource}`
              : ""}
          </p>
        )
        : null}
      {typeof acq.dealValue === "number" && acq.dealValueNote
        ? (
          <p className="mt-2 text-xs text-lacuna-blue/70">
            {acq.dealValueNote}
          </p>
        )
        : null}
    </div>
  );
}

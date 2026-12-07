"use client";

import Link from "next/link";
import { CitedSourceFooter } from "@/components/research/CitedSourceFooter";
import {
  HEART_INSTRUMENTS,
  HEART_RUBRIC_LABEL,
  type HeartCaseStudy,
  heartCitations,
  type HeartInstrumentId,
  heartInstrumentOpened,
} from "@/lib/research/heartDiligence";
import { cn } from "@/lib/utils/cn";

interface HeartInstrumentMapProps {
  caseStudy: HeartCaseStudy;
  instrumentId: HeartInstrumentId;
  onSelect: (id: HeartInstrumentId) => void;
  dealsHref: string;
  portfolioHref: string;
}

const LABEL =
  "font-label text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-lacuna-plum";

/**
 * Lifecycle Capital comparison. Selecting a row shows the evidence tag,
 * the uncertainty note, and whether the open case actually raises that question.
 */
export default function HeartInstrumentMap({
  caseStudy,
  instrumentId,
  onSelect,
  dealsHref,
  portfolioHref,
}: HeartInstrumentMapProps) {
  const selected = HEART_INSTRUMENTS.find((item) => item.id === instrumentId) ??
    HEART_INSTRUMENTS[0];
  const opened = heartInstrumentOpened(caseStudy, selected.id);
  const note = caseStudy.instrumentNotes[selected.id];

  return (
    <div className="grid gap-4">
      <div className="hide-scrollbar overflow-x-auto">
        <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
          <caption className="mb-3 text-left">
            <span className={LABEL}>Lifecycle Capital toolkit</span>
            <span className="mt-1 block text-lacuna-blue">
              Stage and unit-economics questions beside the published tools.
              {" "}
              {HEART_RUBRIC_LABEL}.
            </span>
          </caption>
          <thead>
            <tr className="border-b border-lacuna-plum/20 text-lacuna-plum">
              <th className={cn(LABEL, "py-2 pr-3 font-semibold")} scope="col">
                Instrument
              </th>
              <th className={cn(LABEL, "py-2 pr-3 font-semibold")} scope="col">
                Published use
              </th>
              <th className={cn(LABEL, "py-2 pr-3 font-semibold")} scope="col">
                Stage and unit economics
              </th>
              <th className={cn(LABEL, "py-2 pr-3 font-semibold")} scope="col">
                Required Evidence
              </th>
              <th className={cn(LABEL, "py-2 font-semibold")} scope="col">
                Explicit Uncertainty
              </th>
            </tr>
          </thead>
          <tbody>
            {HEART_INSTRUMENTS.map((instrument) => {
              const isSelected = instrument.id === selected.id;
              const isOpened = heartInstrumentOpened(
                caseStudy,
                instrument.id,
              );
              return (
                <tr
                  key={instrument.id}
                  className={cn(
                    "border-b border-lacuna-plum/10 align-top",
                    isSelected && "bg-[#f7f6f8]",
                  )}
                >
                  <th className="py-3 pr-3 font-normal" scope="row">
                    <label className="grid cursor-pointer gap-1">
                      <span className="inline-flex items-center gap-2">
                        <input
                          checked={isSelected}
                          className="accent-lacuna-plum"
                          name="heart-instrument"
                          type="radio"
                          value={instrument.id}
                          onChange={() => onSelect(instrument.id)}
                        />
                        <span className="font-display text-base text-lacuna-plum">
                          {instrument.name}
                        </span>
                      </span>
                      {isOpened
                        ? (
                          <span className={LABEL}>
                            Open question for {caseStudy.name}
                          </span>
                        )
                        : (
                          <span className="text-xs text-lacuna-text-muted">
                            Comparison row
                          </span>
                        )}
                    </label>
                  </th>
                  <td className="py-3 pr-3 text-lacuna-blue">
                    {instrument.publishedUse}
                  </td>
                  <td className="py-3 pr-3 text-lacuna-blue">
                    <p>{instrument.stageQuestion}</p>
                    <p className="mt-2">{instrument.unitEconomicsQuestion}</p>
                  </td>
                  <td className="py-3 pr-3">
                    <Badge>{instrument.evidenceRequired}</Badge>
                  </td>
                  <td className="py-3">
                    <Badge>{instrument.explicitUncertainty}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <aside
        aria-live="polite"
        className="rounded-2xl border border-lacuna-plum/30 border-l-[3px] bg-[#f4f2f5] p-4"
      >
        <p className={LABEL}>
          {opened ? "Instrument question" : "Comparison only"}
        </p>
        <h3 className="mt-1 text-2xl text-lacuna-plum">{selected.name}</h3>
        {opened && note
          ? (
            <p className="mt-2 text-sm leading-relaxed text-lacuna-blue">
              {note}
            </p>
          )
          : (
            <p className="mt-2 text-sm leading-relaxed text-lacuna-blue">
              {caseStudy.name}{" "}
              does not open this instrument question. No matching instrument is
              disclosed for this case.
            </p>
          )}
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className={LABEL}>Required Evidence</dt>
            <dd className="mt-1">
              <Badge>{selected.evidenceRequired}</Badge>
            </dd>
          </div>
          <div>
            <dt className={LABEL}>Explicit Uncertainty</dt>
            <dd className="mt-1">
              <Badge>{selected.explicitUncertainty}</Badge>
            </dd>
          </div>
        </dl>
        {selected.id === "catalyzing-equity"
          ? (
            <p className="mt-3 text-sm leading-relaxed text-lacuna-blue">
              <Link
                className="font-semibold text-lacuna-plum underline"
                href={dealsHref}
              >
                Historical transactions in Deals
              </Link>{" "}
              and the{" "}
              <Link
                className="font-semibold text-lacuna-plum underline"
                href={portfolioHref}
              >
                RH Capital portfolio notes
              </Link>{" "}
              are the catalog context. They are not an acquisition prediction.
            </p>
          )
          : null}
        <div className="mt-4">
          <CitedSourceFooter
            sources={heartCitations(selected.citationIds).map((source) => ({
              label: source.label,
              reference: source.supports,
              url: source.href,
            }))}
          />
        </div>
      </aside>
    </div>
  );
}

function Badge({ children }: { children: string }) {
  return (
    <span className="inline-block rounded-md border border-lacuna-plum/30 bg-white px-2 py-1 leading-snug text-lacuna-blue">
      {children}
    </span>
  );
}

"use client";

import Link from "next/link";
import { CitedSourceFooter } from "@/components/research/CitedSourceFooter";
import CitedFindingCard from "@/components/ui/CitedFindingCard";
import {
  HEART_INSTRUMENTS,
  type HeartCaseStudy,
  heartCitations,
  type HeartInstrumentId,
  heartInstrumentOpened,
} from "@/lib/research/heartDiligence";
import { investorPortfolio } from "@/lib/data/portfolios";
import { cn } from "@/lib/utils/cn";

const foregroundInvestor = investorPortfolio("foreground");

interface HeartInstrumentMapProps {
  caseStudy: HeartCaseStudy;
  instrumentId: HeartInstrumentId;
  onSelect: (id: HeartInstrumentId) => void;
  dealsHref: string;
  portfolioHref: string;
}

/**
 * One Lifecycle Capital tool at a time.
 * The list marks which tools the case opens. The card is that tool's record.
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
      <div>
        <h3 className="text-xl text-lacuna-plum">Lifecycle Capital toolkit</h3>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-lacuna-blue">
          Choose one published tool. The card is that tool&apos;s record: what
          the fact sheet says, the question this case asks, and what the record
          still leaves unverified.
        </p>
      </div>

      <fieldset className="grid gap-1.5 border-0 p-0">
        <legend className="sr-only">Published Lifecycle Capital tools</legend>
        {HEART_INSTRUMENTS.map((instrument) => {
          const isSelected = instrument.id === selected.id;
          const isOpened = heartInstrumentOpened(caseStudy, instrument.id);
          return (
            <label
              key={instrument.id}
              className={cn(
                "flex min-h-11 cursor-pointer flex-col gap-1 rounded-xl border px-3 py-2 sm:flex-row sm:items-center sm:justify-between",
                isSelected
                  ? "border-lacuna-plum bg-white"
                  : "border-lacuna-lavender/35 bg-white/60",
              )}
            >
              <span className="inline-flex items-center gap-2">
                <input
                  checked={isSelected}
                  className="accent-lacuna-plum"
                  name="heart-instrument"
                  type="radio"
                  value={instrument.id}
                  onChange={() => onSelect(instrument.id)}
                />
                <span className="text-sm font-medium text-lacuna-plum">
                  {instrument.name}
                </span>
              </span>
              <span className="text-xs text-lacuna-blue sm:text-right">
                {isOpened
                  ? `Open question for ${caseStudy.name}`
                  : `Not opened for ${caseStudy.name}`}
              </span>
            </label>
          );
        })}
      </fieldset>

      <div aria-live="polite" data-heart-instrument={selected.id}>
        <CitedFindingCard
          title={selected.name}
          badge={opened
            ? `Open question for ${caseStudy.name}`
            : `Not opened for ${caseStudy.name}`}
          note={opened
            ? note
            : `${caseStudy.name} does not open this instrument question. No matching instrument is disclosed for this case.`}
          rows={[
            {
              id: "published-use",
              label: "Published use",
              source: "Fact sheet",
              detail: selected.publishedUse,
            },
            {
              id: "stage",
              label: "Stage question",
              source: "Lacuna reading",
              detail: selected.stageQuestion,
            },
            {
              id: "unit",
              label: "Unit economics",
              source: "Lacuna reading",
              detail: selected.unitEconomicsQuestion,
            },
            {
              id: "evidence",
              label: "Required evidence",
              source: "Record needed",
              detail: selected.evidenceRequired,
            },
            {
              id: "uncertainty",
              label: "Explicit uncertainty",
              source: "Unverified",
              detail: selected.explicitUncertainty,
            },
          ]}
          footer={
            <>
              {selected.id === "catalyzing-equity"
                ? (
                  <p className="mt-3 text-sm leading-relaxed text-lacuna-blue">
                    <Link
                      className="font-semibold text-lacuna-plum underline underline-offset-2"
                      href={dealsHref}
                    >
                      Historical transactions in Deals
                    </Link>{" "}
                    and the{" "}
                    <Link
                      className="font-semibold text-lacuna-plum underline underline-offset-2"
                      href={portfolioHref}
                    >
                      {foregroundInvestor.investorName} portfolio notes
                    </Link>{" "}
                    are the catalog context. They are not an acquisition
                    prediction.
                  </p>
                )
                : null}
              <div className="mt-4">
                <CitedSourceFooter
                  sources={heartCitations(selected.citationIds).map((
                    source,
                  ) => ({
                    label: source.label,
                    reference: source.supports,
                    url: source.href,
                  }))}
                />
              </div>
            </>
          }
        />
      </div>
    </div>
  );
}

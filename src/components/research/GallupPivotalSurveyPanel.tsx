import { ChevronDown } from "lucide-react";

import { CitedSourceFooter } from "@/components/research/CitedSourceFooter";
import HeuristicTierBadge from "@/components/research/HeuristicTierBadge";
import {
  GALLUP_PIVOTAL_DESIGN,
  GALLUP_PIVOTAL_FIELD_END,
  GALLUP_PIVOTAL_FIELD_START,
  GALLUP_PIVOTAL_FIGURES,
  GALLUP_PIVOTAL_LABEL,
  GALLUP_PIVOTAL_READ_AT,
  GALLUP_PIVOTAL_REPORT_URL,
  GALLUP_PIVOTAL_TIER,
} from "@/lib/research/gallupPivotalSurvey";

const LABEL =
  "font-label text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-lacuna-plum";

/**
 * Cited Gallup–Pivotal survey figures. The link is the full report.
 * Figures stay in a closed disclosure and scroll inside it when opened.
 * This panel does not reproduce the report's charts or long passages.
 */
export default function GallupPivotalSurveyPanel() {
  return (
    <div className="grid gap-4" data-gallup-survey={GALLUP_PIVOTAL_TIER}>
      <div className="flex flex-wrap items-center gap-2">
        <HeuristicTierBadge
          tier={GALLUP_PIVOTAL_TIER}
          label={GALLUP_PIVOTAL_LABEL}
        />
        <span className="text-xs text-lacuna-blue">
          Read {GALLUP_PIVOTAL_READ_AT}
        </span>
      </div>

      <details className="group rounded-2xl border border-border bg-muted/40">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
          <span>Cited figures</span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-lacuna-plum transition-transform group-open:rotate-180"
          />
        </summary>
        <div
          className="max-h-80 overflow-y-auto overscroll-contain border-t border-border px-4 py-3"
          data-gallup-figures
        >
          <p className="text-sm leading-relaxed text-lacuna-blue">
            {GALLUP_PIVOTAL_DESIGN.mode} Field dates{" "}
            {GALLUP_PIVOTAL_FIELD_START} through {GALLUP_PIVOTAL_FIELD_END}.
            {" "}
            {GALLUP_PIVOTAL_DESIGN.sample} {GALLUP_PIVOTAL_DESIGN.women}{" "}
            {GALLUP_PIVOTAL_DESIGN.men} {GALLUP_PIVOTAL_DESIGN.remainder}{" "}
            {GALLUP_PIVOTAL_DESIGN.weighting}{" "}
            Sample size and weighting are on printed page{" "}
            {GALLUP_PIVOTAL_DESIGN.introductionPage}. The methodology, including
            sampling-error margins, is on printed page{" "}
            {GALLUP_PIVOTAL_DESIGN.methodologyPage}.{" "}
            {GALLUP_PIVOTAL_DESIGN.margins}
          </p>

          <ul className="mt-4 grid gap-4">
            {GALLUP_PIVOTAL_FIGURES.map((figure) => (
              <li
                key={figure.id}
                className="rounded-2xl border border-border bg-background px-4 py-3"
                data-gallup-figure={figure.id}
              >
                <p className="text-sm leading-relaxed text-foreground">
                  {figure.statement}
                </p>
                <dl className="mt-3 grid gap-2 text-xs leading-relaxed text-lacuna-blue sm:grid-cols-2">
                  <div>
                    <dt className={LABEL}>Population</dt>
                    <dd>{figure.population}</dd>
                  </div>
                  <div>
                    <dt className={LABEL}>Comparison</dt>
                    <dd>{figure.comparison}</dd>
                  </div>
                  <div>
                    <dt className={LABEL}>Printed page</dt>
                    <dd>
                      {figure.printedPage}
                      {figure.alsoPrintedOn ? `. ${figure.alsoPrintedOn}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className={LABEL}>Field dates</dt>
                    <dd>
                      {figure.fieldStart} through {figure.fieldEnd}.{" "}
                      Self-reported survey answer, not clinical prevalence.
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </div>
      </details>

      <CitedSourceFooter
        sources={[
          {
            label: "Gallup–Pivotal Women’s Health Survey (full report)",
            reference:
              "Fielded July 14–22, 2026. Read December 8, 2026. Link is the report in full. These rows are self-reported survey answers, not clinical prevalence, and they are not deal inputs.",
            url: GALLUP_PIVOTAL_REPORT_URL,
          },
        ]}
      />
    </div>
  );
}

import Link from "next/link";
import {
  HEART_CONTINUUM,
  HEART_PILLARS,
  HEART_PLACEMENT_RULE,
  HEART_RUBRIC_LABEL,
  type HeartCaseStudy,
  heartContinuumStep,
} from "@/lib/research/heartDiligence";

interface HeartPillarRubricProps {
  caseStudy: HeartCaseStudy;
  payerOpsHref: string;
}

const PATH_LABEL =
  "font-label text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-lacuna-plum";

/**
 * Four-pillar descriptive placement for the selected case.
 * The number is a continuum mark, not a measured outcome.
 */
export default function HeartPillarRubric({
  caseStudy,
  payerOpsHref,
}: HeartPillarRubricProps) {
  return (
    <div className="grid gap-4">
      <div className="rounded-2xl border border-lacuna-plum/30 bg-[#f7f6f8] p-4 sm:p-5">
        <p className="lacuna-eyebrow text-xs text-lacuna-plum">
          {HEART_RUBRIC_LABEL}
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-lacuna-blue">
          {HEART_PLACEMENT_RULE}
        </p>
        <ol className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {HEART_CONTINUUM.map((step) => (
            <li
              key={step.label}
              className="rounded-xl border border-lacuna-plum/20 bg-white p-3"
            >
              <p className={PATH_LABEL}>
                {step.placement} · {step.label}
              </p>
              <p className="mt-1 text-sm leading-snug text-lacuna-blue">
                {step.meaning}
              </p>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {caseStudy.pillars.map((pillar) => {
          const definition = HEART_PILLARS.find((item) =>
            item.id === pillar.pillarId
          );
          if (!definition) return null;
          const step = heartContinuumStep(pillar.placement);
          const headingId = `heart-pillar-${caseStudy.id}-${pillar.pillarId}`;
          return (
            <article
              key={pillar.pillarId}
              aria-labelledby={headingId}
              className="flex flex-col rounded-2xl border border-lacuna-plum/30 bg-[#fffcfd] p-4 sm:p-5"
              data-heart-pillar={pillar.pillarId}
              data-heart-placement={String(pillar.placement)}
            >
              <p className={PATH_LABEL}>
                HEART · {definition.heartIndicator}
              </p>
              <h3
                className="mt-1 text-xl text-lacuna-plum"
                id={headingId}
              >
                {definition.title}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-lacuna-blue">
                {definition.evaluates}
              </p>

              <div className="mt-4 flex items-end justify-between gap-3">
                <p className="font-display text-5xl font-light leading-none tabular-nums text-lacuna-plum">
                  <span className="sr-only">Descriptive placement</span>
                  {pillar.placement}
                  <span className="sr-only">of 4. {HEART_RUBRIC_LABEL}.</span>
                </p>
                <p className="text-right text-sm text-lacuna-blue">
                  <span className={PATH_LABEL}>{step.label}</span>
                  <span className="mt-1 block">{step.meaning}</span>
                </p>
              </div>
              <ol
                aria-hidden="true"
                className="mt-3 grid grid-cols-4 gap-1"
              >
                {HEART_CONTINUUM.map((item) => (
                  <li
                    key={item.label}
                    className={item.placement === pillar.placement
                      ? "h-1.5 rounded-full bg-lacuna-plum"
                      : "h-1.5 rounded-full bg-lacuna-lavender/40"}
                  />
                ))}
              </ol>

              <dl className="mt-4 grid gap-0 border-t border-lacuna-plum/15 text-sm">
                <PathRow label="Question" value={pillar.question} />
                <PathRow label="Evidence" value={pillar.observed} />
                <PathRow
                  label="Required Evidence"
                  value={pillar.requiredEvidence}
                  badge
                />
                <PathRow
                  label="Explicit Uncertainty"
                  value={pillar.explicitUncertainty}
                  badge
                />
                <PathRow label="Decision" value={pillar.decision} />
              </dl>

              {pillar.pillarId === "affordability"
                ? (
                  <p className="mt-3 text-sm leading-relaxed text-lacuna-blue">
                    Prior-authorization friction is a Payer Ops question.{" "}
                    <Link
                      className="font-semibold text-lacuna-plum underline"
                      href={payerOpsHref}
                    >
                      Cited prior-authorization benchmarks
                    </Link>{" "}
                    are not this company&apos;s rate and do not enter the
                    placement.
                  </p>
                )
                : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function PathRow({
  label,
  value,
  badge = false,
}: {
  label: string;
  value: string;
  badge?: boolean;
}) {
  return (
    <div className="grid gap-1 border-b border-lacuna-plum/10 py-2.5 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:gap-3">
      <dt className={PATH_LABEL}>{label}</dt>
      <dd className="text-lacuna-blue">
        {badge
          ? (
            <span className="inline-block rounded-md border border-lacuna-plum/30 bg-[#f7f6f8] px-2 py-1 leading-snug">
              {value}
            </span>
          )
          : value}
      </dd>
    </div>
  );
}

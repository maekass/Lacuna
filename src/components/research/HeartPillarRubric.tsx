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
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      <div className="p-4 sm:p-5">
        <p className="lacuna-eyebrow text-xs text-lacuna-plum">
          {HEART_RUBRIC_LABEL}
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-lacuna-blue">
          {HEART_PLACEMENT_RULE}
        </p>
      </div>
      <ol className="grid grid-cols-1 gap-px border-t border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
        {HEART_CONTINUUM.map((step) => (
          <li key={step.label} className="bg-background p-3">
            <p className={PATH_LABEL}>
              {step.placement} · {step.label}
            </p>
            <p className="mt-1 text-sm leading-snug text-lacuna-blue">
              {step.meaning}
            </p>
          </li>
        ))}
      </ol>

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
            className="border-t border-border bg-background p-4 sm:p-5"
            data-heart-pillar={pillar.pillarId}
            data-heart-placement={String(pillar.placement)}
          >
            <p className={PATH_LABEL}>
              HEART · {definition.heartIndicator}
            </p>
            <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
              <h3 className="text-xl text-lacuna-plum" id={headingId}>
                {definition.title}
              </h3>
              <p className="text-right text-sm text-lacuna-blue">
                <span className="sr-only">Descriptive placement</span>
                <span className="font-display text-3xl font-light tabular-nums text-lacuna-plum">
                  {pillar.placement}
                </span>
                <span className="sr-only">of 4. {HEART_RUBRIC_LABEL}.</span>
                <span className="mt-1 block">{step.label}</span>
              </p>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-lacuna-blue">
              {definition.evaluates}
            </p>

            <dl className="mt-4 grid gap-0 border-t border-border text-sm">
              <PathRow label="Question" value={pillar.question} />
              <PathRow label="Evidence" value={pillar.observed} />
              <PathRow
                label="Required Evidence"
                value={pillar.requiredEvidence}
              />
              <PathRow
                label="Explicit Uncertainty"
                value={pillar.explicitUncertainty}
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
  );
}

function PathRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="grid gap-1 border-b border-border py-2.5 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:gap-3">
      <dt className={PATH_LABEL}>{label}</dt>
      <dd className="leading-relaxed text-lacuna-blue">{value}</dd>
    </div>
  );
}

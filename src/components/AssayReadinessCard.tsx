import { ASSAY_RECORD_MISSING, getAssayRecord } from "@/lib/assayReadiness";

interface AssayReadinessCardProps {
  companyIdentifier: string;
}

function BlockLabel({ children }: { children: string }) {
  return (
    <p className="lacuna-kicker text-[10px] text-lacuna-plum/80">
      {children}
    </p>
  );
}

/**
 * Assay readiness for one company. A missing record stays a one-line gap.
 * The three blocks keep the public record, the reading, and the gaps apart.
 */
export default function AssayReadinessCard(
  { companyIdentifier }: AssayReadinessCardProps,
) {
  const record = getAssayRecord(companyIdentifier);

  if (!record) {
    return (
      <p className="rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-950/90">
        {ASSAY_RECORD_MISSING}
      </p>
    );
  }

  return (
    <section
      aria-label="Assay and analytical readiness"
      className="rounded-xl border border-lacuna-lavender/40 bg-white/90 p-4 sm:p-5"
    >
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-lacuna-plum/80">
          Assay &amp; Analytical Readiness
        </h3>
        <div className="flex min-w-0 flex-wrap gap-1.5 sm:max-w-[28rem] sm:justify-end">
          <span className="rounded-full border border-lacuna-lavender/50 bg-lacuna-lavender/15 px-2.5 py-0.5 text-[11px] font-medium leading-snug text-lacuna-plum">
            {record.stage}
          </span>
          <span className="rounded-full border border-lacuna-lavender/40 px-2.5 py-0.5 text-[11px] leading-snug text-lacuna-blue">
            {record.format}
          </span>
        </div>
      </header>

      <div className="mt-4 space-y-4">
        <div className="border-l-2 border-lacuna-plum pl-3">
          <BlockLabel>Observed evidence</BlockLabel>
          <p className="mt-1 text-sm leading-relaxed text-lacuna-blue">
            {record.observedEvidence}
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-lacuna-text-muted">
            <span className="lacuna-kicker text-[10px] text-lacuna-plum/70">
              Source
            </span>{" "}
            {record.sourceLabel}
          </p>
        </div>

        <div className="border-l-2 border-lacuna-blue pl-3">
          <BlockLabel>Analytical interpretation</BlockLabel>
          <p className="mt-1 text-sm leading-relaxed text-lacuna-blue">
            {record.interpretation}
          </p>
        </div>

        <aside className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
          <p className="lacuna-kicker text-[10px] text-amber-900">
            Explicit uncertainty
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-amber-950">
            {record.uncertaintyFlags.map((flag) => <li key={flag}>{flag}</li>)}
          </ul>
        </aside>
      </div>
    </section>
  );
}

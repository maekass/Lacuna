function BlockLabel({ children }: { children: string }) {
  return (
    <p className="lacuna-kicker text-[10px] text-lacuna-plum/80">{children}</p>
  );
}

function EvidenceList({ items }: { items: readonly string[] }) {
  return (
    <ul className="mt-2 list-disc space-y-1 pl-4 text-sm leading-relaxed text-lacuna-blue">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

interface WatchlistEpistemicProps {
  observedEvidence: readonly string[];
  analyticalInterpretation: readonly string[];
  explicitUncertainty: readonly string[];
}

/**
 * Same three-block split as the assay readiness card:
 * what the note records, how it is read, and what is still open.
 */
export default function WatchlistEpistemic({
  observedEvidence,
  analyticalInterpretation,
  explicitUncertainty,
}: WatchlistEpistemicProps) {
  return (
    <section aria-label="Epistemic guardrails" className="space-y-4">
      <div className="border-l-2 border-lacuna-plum pl-3">
        <BlockLabel>Observed evidence</BlockLabel>
        <EvidenceList items={observedEvidence} />
      </div>
      <div className="border-l-2 border-lacuna-blue pl-3">
        <BlockLabel>Analytical interpretation</BlockLabel>
        <EvidenceList items={analyticalInterpretation} />
      </div>
      <aside className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
        <p className="lacuna-kicker text-[10px] text-amber-900">
          Explicit uncertainty
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-amber-950">
          {explicitUncertainty.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </aside>
    </section>
  );
}

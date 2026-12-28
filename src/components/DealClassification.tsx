import type { DealClassification as Classification } from "@/lib/deals/dealClassification";

/** Scope, close status, and company-versus-asset kind for a dossier. */
export default function DealClassification(
  { classification }: { classification: Classification },
) {
  const rows = [
    {
      term: "Scope",
      label: classification.scopeLabel,
      detail: classification.scopeDetail,
    },
    {
      term: "Close status",
      label: classification.statusLabel,
      detail: classification.statusDetail,
    },
    {
      term: "Transaction",
      label: classification.kindLabel,
      detail: classification.kindDetail,
    },
  ];

  return (
    <dl
      aria-label="Deal classification"
      className="mt-4 grid max-w-4xl grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3"
    >
      {rows.map((row) => (
        <div key={row.term} className="min-w-0 bg-background p-3 sm:p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {row.term}
          </dt>
          <dd className="mt-1 text-sm font-semibold text-primary">
            {row.label}
          </dd>
          <dd className="mt-1 break-words text-xs leading-relaxed text-foreground/80">
            {row.detail}
          </dd>
        </div>
      ))}
    </dl>
  );
}

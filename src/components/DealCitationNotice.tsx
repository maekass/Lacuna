import ExternalLink from "@/components/ui/ExternalLink";
import type { UnresolvedCitation } from "@/lib/deals/citationSidecar";

/** Warning shown when no public source confirms a stored deal. */
export default function DealCitationNotice(
  { unresolved }: { unresolved?: UnresolvedCitation },
) {
  if (!unresolved) return null;
  return (
    <div
      role="note"
      className="mt-4 max-w-4xl rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-foreground"
    >
      <p className="font-semibold text-destructive">
        Source unresolved. Treat this record as unconfirmed.
      </p>
      <p className="mt-1 leading-relaxed">{unresolved.note}</p>
      {unresolved.relatedUrl
        ? (
          <ExternalLink
            href={unresolved.relatedUrl}
            className="mt-1 inline-block text-xs font-medium underline underline-offset-2"
          >
            Related source: {unresolved.relatedTitle ?? unresolved.relatedUrl}
          </ExternalLink>
        )
        : null}
    </div>
  );
}

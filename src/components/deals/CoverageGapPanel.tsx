import ExternalLink from "@/components/ui/ExternalLink";
import type { CoverageGapList } from "@/lib/deals/coverageGaps";

const linkClass =
  "font-medium text-primary underline underline-offset-2 hover:text-foreground";

/** Daily coverage-gap list. Candidates are informational until reviewed. */
export default function CoverageGapPanel({ gaps }: { gaps: CoverageGapList }) {
  return (
    <div className="mt-4 space-y-5">
      <p className="text-xs text-muted-foreground">
        Published{" "}
        {gaps.publishedLabel}. Frame counts are cited research and stay separate
        from deal economics.{" "}
        <a href="/api/dataset/coverage-gaps" className={linkClass}>JSON</a>
      </p>
      <ul className="grid gap-3 lg:grid-cols-3">
        {gaps.frames.map((frame) => (
          <li
            key={frame.id}
            className="min-w-0 rounded-xl border border-border bg-card p-4"
          >
            <h3 className="text-sm font-semibold">
              <ExternalLink href={frame.url} className={linkClass}>
                {frame.name}
              </ExternalLink>
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {frame.scope}. As of {frame.asOfLabel}.
            </p>
            <p className="mt-3 text-sm font-semibold text-foreground">
              {frame.gapLabel}
            </p>
            <p className="text-sm text-foreground/80">
              {frame.lacunaLabel} against {frame.referenceLabel}.
            </p>
            {frame.context
              ? (
                <p className="mt-1 text-xs text-foreground/80">
                  {frame.context}.
                </p>
              )
              : null}
            <p className="mt-2 text-xs text-muted-foreground">
              {frame.comparisonNote}
            </p>
          </li>
        ))}
      </ul>
      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="text-sm font-semibold text-primary">
          Candidates for review
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Found in public announcements. A candidate enters the verified dataset
          only when a person imports, reviews, and promotes it in the{" "}
          <a href="#review" className={linkClass}>review console</a>.
        </p>
        {gaps.candidates.length === 0
          ? <p className="mt-3 text-sm">No open candidates.</p>
          : (
            <ul className="mt-3 divide-y divide-border">
              {gaps.candidates.map((candidate) => (
                <li key={candidate.url} className="break-words py-2 text-sm">
                  <p className="font-semibold text-foreground">
                    {candidate.acquirer} / {candidate.target}{" "}
                    <span className="font-normal text-muted-foreground">
                      · {candidate.announcedLabel}
                    </span>
                  </p>
                  <ExternalLink
                    href={candidate.url}
                    className={`text-xs ${linkClass}`}
                  >
                    {candidate.title}
                  </ExternalLink>
                  {candidate.windows
                    ? (
                      <p className="text-xs text-muted-foreground">
                        {candidate.windows}.
                      </p>
                    )
                    : null}
                </li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
}

import Link from "next/link";
import ExternalLink from "@/components/ui/ExternalLink";
import {
  type CitationCoverage,
  citationCoverageSentence,
  type CompanySourceEntry,
} from "@/lib/deals/citationCoverage";
import { formatDealDate } from "@/lib/deals/formatDealDate";

const linkClass =
  "font-medium text-primary underline underline-offset-2 hover:text-foreground";

function CompanyRow({ entry }: { entry: CompanySourceEntry }) {
  return (
    <li className="break-words border-b border-border py-2 text-xs">
      <p className="font-semibold text-foreground">{entry.name}</p>
      {entry.link
        ? (
          <ExternalLink href={entry.link.url} className={linkClass}>
            {entry.link.title}
          </ExternalLink>
        )
        : <p className="text-muted-foreground">No public URL recorded.</p>}
      {entry.unresolved
        ? <p className="text-destructive">{entry.unresolved}</p>
        : null}
      <p className="mt-0.5 text-muted-foreground">
        {entry.coverage}
        {entry.linkedFields.map((row) => (
          <span key={row.field}>
            {" · "}
            <ExternalLink href={row.url} className={linkClass}>
              {row.label}
            </ExternalLink>
          </span>
        ))}
      </p>
    </li>
  );
}

/** Public URL coverage across the dataset, with sources for companies outside dossiers. */
export default function CitationCoveragePanel({
  coverage,
  unresolvedDeals,
  companies,
}: {
  coverage: CitationCoverage;
  unresolvedDeals: readonly { id: string; label: string }[];
  companies: readonly CompanySourceEntry[];
}) {
  return (
    <div className="mt-4 rounded-xl border border-border bg-card p-4 text-sm">
      <h3 className="font-semibold text-primary">Source URL coverage</h3>
      <p className="mt-1 text-foreground/80">
        {citationCoverageSentence(coverage)} Checked{" "}
        {formatDealDate(coverage.checkedOn)}.
      </p>
      {unresolvedDeals.length > 0
        ? (
          <p className="mt-2 text-xs text-foreground/80">
            Unresolved deals:{" "}
            {unresolvedDeals.map((deal, index) => (
              <span key={deal.id}>
                {index > 0 ? ", " : ""}
                <Link href={`/deals/${deal.id}`} className={linkClass}>
                  {deal.label}
                </Link>
              </span>
            ))}
          </p>
        )
        : null}
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-medium text-primary">
          Sources for companies without a deal dossier
        </summary>
        <ul className="mt-2 grid gap-x-6 md:grid-cols-2">
          {companies.map((entry) => (
            <CompanyRow
              key={entry.id}
              entry={entry}
            />
          ))}
        </ul>
      </details>
    </div>
  );
}

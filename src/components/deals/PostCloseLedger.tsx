import Link from "next/link";
import ExternalLink from "@/components/ui/ExternalLink";
import type {
  PostCloseLedgerRow,
  PostCloseLedgerView,
} from "@/lib/deals/postCloseLedger";

const linkClass =
  "font-medium text-primary underline underline-offset-2 hover:text-foreground";

/** The four ledger categories for one deal. */
export function PostCloseLedgerSections({ row }: { row: PostCloseLedgerRow }) {
  return (
    <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-2 xl:grid-cols-4">
      {row.sections.map((section) => (
        <div key={section.category} className="min-w-0 bg-card p-3">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {section.label}
          </dt>
          {section.entries.length === 0
            ? (
              <dd className="mt-1 text-xs text-muted-foreground">
                No sourced event recorded.
              </dd>
            )
            : section.entries.map((item) => (
              <dd
                key={`${item.date}-${item.event}`}
                className="mt-2 break-words text-sm"
              >
                <p className="font-semibold text-primary">{item.dateLabel}</p>
                <p className="text-foreground/85">{item.event}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.url
                    ? (
                      <ExternalLink href={item.url} className={linkClass}>
                        {item.sourceTitle}
                      </ExternalLink>
                    )
                    : `${item.sourceTitle} (no field URL recorded)`}
                </p>
              </dd>
            ))}
        </div>
      ))}
    </dl>
  );
}

/** Sourced post-close events across closed deals. */
export default function PostCloseLedger(
  { ledger }: { ledger: PostCloseLedgerView },
) {
  return (
    <div className="mt-4 space-y-6">
      <p className="text-sm text-foreground/80">{ledger.summary}</p>
      {ledger.rows.map((row) => (
        <article key={row.dealId} aria-label={row.title}>
          <h3 className="mb-2 text-sm font-semibold">
            <Link
              href={`/deals/${row.dealId}#post-close`}
              className={linkClass}
            >
              {row.title}
            </Link>
          </h3>
          <PostCloseLedgerSections row={row} />
        </article>
      ))}
    </div>
  );
}

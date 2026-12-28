import ExternalLink from "@/components/ui/ExternalLink";
import type {
  FieldCitationLedger,
  FieldCitationRow,
  ResolvedLink,
} from "@/lib/deals/fieldCitations";

const linkClass =
  "text-xs font-medium text-primary underline underline-offset-2 hover:text-foreground";

function LinkList(
  { heading, links }: { heading: string; links: readonly ResolvedLink[] },
) {
  return (
    <div className="min-w-0">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {heading}
      </h3>
      {links.length === 0
        ? (
          <p className="mt-1 text-sm text-foreground/80">
            No public URL recorded.
          </p>
        )
        : (
          <ul className="mt-1 space-y-1">
            {links.map((item) => (
              <li key={item.url} className="break-words text-sm">
                <ExternalLink href={item.url} className={linkClass}>
                  {item.title}
                </ExternalLink>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}

function FieldTable(
  { caption, rows }: { caption: string; rows: readonly FieldCitationRow[] },
) {
  return (
    <table className="block w-full border-collapse text-left text-sm sm:table sm:table-fixed">
      <caption className="mb-2 block text-left text-sm font-semibold text-primary sm:table-caption">
        {caption}
      </caption>
      <thead className="hidden text-xs uppercase tracking-wide text-muted-foreground sm:table-header-group">
        <tr className="border-b border-border">
          <th scope="col" className="w-1/4 py-2 pr-3 font-medium">Field</th>
          <th scope="col" className="py-2 pr-3 font-medium">Recorded value</th>
          <th scope="col" className="w-1/3 py-2 font-medium sm:w-1/4">
            Source
          </th>
        </tr>
      </thead>
      <tbody className="block sm:table-row-group">
        {rows.map((item) => (
          <tr
            key={item.field}
            className="flex flex-col gap-0.5 border-b border-border py-3 align-top sm:table-row"
          >
            <th
              scope="row"
              className="font-medium text-foreground sm:break-words sm:py-2 sm:pr-3"
            >
              {item.label}
            </th>
            <td className="break-words text-foreground/80 sm:py-2 sm:pr-3">
              {item.value}
            </td>
            <td className="break-words sm:py-2">
              {item.link
                ? (
                  <ExternalLink
                    href={item.link.url}
                    title={item.link.title}
                    className={linkClass}
                  >
                    {item.link.host}
                  </ExternalLink>
                )
                : (
                  <span className="text-xs text-muted-foreground">
                    No field URL recorded
                  </span>
                )}
              {item.discrepancy
                ? (
                  <p className="mt-1 text-xs text-destructive">
                    Differs from source: {item.discrepancy.note}{" "}
                    <ExternalLink
                      href={item.discrepancy.url}
                      className="font-medium underline underline-offset-2"
                    >
                      Open source
                    </ExternalLink>
                  </p>
                )
                : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Per-field source URLs for a deal and its target company. */
export default function DealFieldCitations(
  { ledger }: { ledger: FieldCitationLedger },
) {
  return (
    <section
      aria-labelledby="field-citations-heading"
      className="rounded-xl border border-border bg-card p-4 sm:p-5"
    >
      <h2
        id="field-citations-heading"
        className="text-lg font-semibold text-primary"
      >
        Field sources
      </h2>
      <p className="mt-1 max-w-3xl text-sm text-foreground/80">
        {ledger.summary}{" "}
        A field link opens a page that states the recorded value. Fields without
        one are still awaiting a check.
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <LinkList heading="Deal sources" links={ledger.dealLinks} />
        <div className="min-w-0">
          <LinkList heading="Company sources" links={ledger.companyLinks} />
          {ledger.companyUnresolved
            ? (
              <p className="mt-2 text-xs text-destructive">
                {ledger.companyUnresolved.note}{" "}
                {ledger.companyUnresolved.relatedUrl
                  ? (
                    <ExternalLink
                      href={ledger.companyUnresolved.relatedUrl}
                      className="font-medium underline underline-offset-2"
                    >
                      {ledger.companyUnresolved.relatedTitle ?? "Open source"}
                    </ExternalLink>
                  )
                  : null}
              </p>
            )
            : null}
        </div>
      </div>
      <details className="mt-4 rounded-xl border border-border px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium text-primary">
          Show sources for each field
        </summary>
        <div className="mt-4 space-y-8">
          <FieldTable caption="Deal fields" rows={ledger.dealFields} />
          <FieldTable caption="Company fields" rows={ledger.companyFields} />
        </div>
      </details>
    </section>
  );
}

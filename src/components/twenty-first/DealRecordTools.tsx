import Link from "next/link";
import { Home } from "lucide-react";
import { panelClass, PatternSources, Tf } from "@/components/twenty-first/ui";

export interface DealRecordSlice {
  targetName: string;
  acquirerName: string;
  sector: string;
  dealType: string;
  announcedLabel: string;
  closedLabel: string | null;
  source: string;
  amountLabel: string;
  valueText: string;
  comparableCount: number;
  acquirerDealCount: number;
  datasetUpdated: string;
  otherDeals: readonly {
    href: string;
    title: string;
    announcedLabel: string;
  }[];
}

function hostLabel(source: string): string {
  try {
    return new URL(source).hostname.replace(/^www\./, "");
  } catch {
    return "Source text";
  }
}

/** Dossier tools for one verified deal. */
export default function DealRecordTools({ slice }: { slice: DealRecordSlice }) {
  const sourceIsUrl = slice.source.startsWith("http://") ||
    slice.source.startsWith("https://");
  const steps = [
    `Announced ${slice.announcedLabel}`,
    slice.closedLabel
      ? `Closed ${slice.closedLabel}`
      : "Close date is not recorded.",
    slice.amountLabel,
  ];
  return (
    <section
      className={`${panelClass} mb-8 space-y-3`}
      aria-label="Deal record"
    >
      <Tf
        id="breadcrumb"
        label="Breadcrumb"
        className="flex flex-wrap gap-1 text-sm"
      >
        <Link href="/" className="text-primary underline">Hub</Link>
        <span>/</span>
        <Link href="/deals" className="text-primary underline">Deals</Link>
        <span>/</span>
        <span>{slice.targetName}</span>
      </Tf>
      <Tf
        id="icon-breadcrumb"
        label="Icon Breadcrumb"
        className="flex items-center gap-2 text-sm"
      >
        <Home aria-hidden="true" className="size-4" />
        <Link href="/deals" className="text-primary underline">All deals</Link>
      </Tf>
      <Tf id="status-badge" label="Status Badge">
        <span className="rounded-full bg-muted px-2 py-1 text-xs">
          {slice.dealType}
        </span>
      </Tf>
      <Tf id="badge-tag" label="Badge Tag">
        <span className="rounded-md border border-border px-2 py-1 text-xs">
          {slice.sector}
        </span>
      </Tf>
      <Tf id="stamp" label="Stamp">
        <p className="text-xs text-muted-foreground">
          {`Dataset updated ${slice.datasetUpdated}`}
        </p>
      </Tf>
      <Tf id="status" label="Status">
        <p className="text-sm">
          {slice.closedLabel
            ? `Closed ${slice.closedLabel}`
            : "Close date is not recorded."}
        </p>
      </Tf>
      <Tf id="alert-badge" label="Alert Badge">
        <p className="text-sm">{slice.amountLabel}</p>
      </Tf>
      <Tf id="count-badge" label="Count Badge">
        <p className="text-sm">
          {`${slice.comparableCount} comparable rows on this dossier`}
        </p>
      </Tf>
      <Tf id="base-badge" label="Base Badge">
        <p className="text-sm">
          {`${slice.acquirerDealCount} other rows for this acquirer on the dossier`}
        </p>
      </Tf>
      <Tf id="incident-timeline" label="Incident Status Timeline">
        <ol className="list-decimal pl-5 text-sm">
          <li>{`Announced ${slice.announcedLabel}`}</li>
          <li>
            {slice.closedLabel
              ? `Closed ${slice.closedLabel}`
              : "Close date is not recorded."}
          </li>
        </ol>
      </Tf>
      <Tf id="progress-stepper" label="Progress Bar Stepper">
        <ol className="flex flex-wrap gap-2 text-xs">
          {steps.map((step) => (
            <li
              key={step}
              className="rounded-full border border-border px-2 py-1"
            >
              {step}
            </li>
          ))}
        </ol>
      </Tf>
      <Tf id="facts-hero" label="Facts Hero">
        <h2 className="text-lg font-semibold">{slice.targetName}</h2>
        <p className="text-sm text-muted-foreground">
          {`${slice.acquirerName} · ${slice.dealType}`}
        </p>
      </Tf>
      <Tf id="favicon-badge" label="Favicon Badge">
        <p className="text-sm">{hostLabel(slice.source)}</p>
      </Tf>
      <Tf id="table-with-dialog" label="Table With Dialog">
        <details>
          <summary className="cursor-pointer text-sm">Source record</summary>
          {sourceIsUrl
            ? (
              <a
                href={slice.source}
                className="text-sm text-primary underline"
                target="_blank"
                rel="noreferrer"
              >
                {slice.source}
              </a>
            )
            : <p className="text-sm">{slice.source}</p>}
        </details>
      </Tf>
      <Tf id="origin-table" label="Table">
        <table className="w-full text-left text-sm">
          <tbody>
            <tr>
              <th className="py-1 font-medium">Target</th>
              <td>{slice.targetName}</td>
            </tr>
            <tr>
              <th className="py-1 font-medium">Acquirer</th>
              <td>{slice.acquirerName}</td>
            </tr>
            <tr>
              <th className="py-1 font-medium">Amount</th>
              <td>{slice.valueText}</td>
            </tr>
          </tbody>
        </table>
      </Tf>
      <Tf id="data-grid" label="Data Grid Table">
        {slice.otherDeals.length === 0
          ? (
            <p className="text-sm text-muted-foreground">
              No other acquirer rows are listed on this dossier.
            </p>
          )
          : (
            <ul className="text-sm">
              {slice.otherDeals.map((deal) => (
                <li key={deal.href}>
                  <Link href={deal.href} className="text-primary underline">
                    {deal.title}
                  </Link>
                  {` · ${deal.announcedLabel}`}
                </li>
              ))}
            </ul>
          )}
      </Tf>
      <PatternSources surface="deal" />
    </section>
  );
}

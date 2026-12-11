"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { panelClass, PatternSources, Tf } from "@/components/twenty-first/ui";
import { useTwentyFirstFacts } from "@/components/twenty-first/useTwentyFirstFacts";
import {
  type TwentyFirstFacts,
  WORKSPACE_ROUTES,
} from "@/lib/ui/twentyFirstFacts";

const SNIPPET = "src/data/dataset.verified.json";

export function ResearchRecordToolsView(
  { facts }: { facts: TwentyFirstFacts },
) {
  const [query, setQuery] = useState("");
  const [routeQuery, setRouteQuery] = useState("");
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [copied, setCopied] = useState(false);
  const deals = facts.deals.filter((deal) =>
    deal.title.toLowerCase().includes(query.trim().toLowerCase())
  ).slice(0, 8);
  const routes = WORKSPACE_ROUTES.filter((route) =>
    route.label.toLowerCase().includes(routeQuery.trim().toLowerCase())
  );
  const selectedRows = useMemo(
    () => facts.sectorRows.filter((row) => selected.includes(row.label)),
    [facts.sectorRows, selected],
  );
  const selectedCompanies = selectedRows.reduce(
    (sum, row) => sum + row.count,
    0,
  );
  return (
    <section
      className={`${panelClass} mb-10 space-y-3`}
      aria-label="Research record"
    >
      <Tf id="header-with-search" label="Header with Search">
        <h2 className="text-lg font-semibold">Verified announcements</h2>
        <label className="mt-2 block text-sm">
          Search announcements
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2"
          />
        </label>
      </Tf>
      <Tf id="news-search" label="News Search">
        <p className="text-xs text-muted-foreground">
          These are verified transactions, not a news feed.
        </p>
        <ul className="text-sm">
          {deals.map((deal) => (
            <li key={deal.id}>
              <Link className="text-primary underline" href={deal.href}>
                {deal.title}
              </Link>
              {` · ${deal.announcedLabel}`}
            </li>
          ))}
        </ul>
      </Tf>
      <Tf id="tool-web-search" label="Tool Web Search">
        <p className="text-sm">Public pages in this app:</p>
        <ul className="text-sm">
          <li>
            <Link className="text-primary underline" href="/methods">
              Methods
            </Link>
          </li>
          <li>
            <Link className="text-primary underline" href="/research/evidence">
              Evidence
            </Link>
          </li>
        </ul>
      </Tf>
      <Tf id="kbd-input" label="Kbd Input Group">
        <label className="text-sm">
          <kbd className="mr-2 rounded border border-border px-1 text-xs">
            Find
          </kbd>
          Workspace
          <input
            value={routeQuery}
            onChange={(event) => setRouteQuery(event.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2"
          />
        </label>
      </Tf>
      <Tf id="component-search" label="Component Search">
        <ul className="text-sm">
          {routes.map((route) => (
            <li key={route.href}>
              <Link className="text-primary underline" href={route.href}>
                {route.label}
              </Link>
            </li>
          ))}
        </ul>
      </Tf>
      <Tf id="toolbar" label="Toolbar" className="flex flex-wrap gap-2 text-sm">
        <Link
          href="/research"
          className="rounded-md border border-border px-2 py-1"
        >
          Research
        </Link>
        <Link
          href="/research/evidence"
          className="rounded-md border border-border px-2 py-1"
        >
          Evidence
        </Link>
        <Link
          href="/methods"
          className="rounded-md border border-border px-2 py-1"
        >
          Methods
        </Link>
      </Tf>
      <Tf id="multiple-selector" label="Multiple Selector">
        <fieldset>
          <legend className="text-sm">Sectors</legend>
          <ul className="mt-1 max-h-40 overflow-auto text-sm">
            {facts.sectorRows.map((row) => (
              <li key={row.key}>
                <label>
                  <input
                    type="checkbox"
                    checked={selected.includes(row.label)}
                    onChange={() => {
                      setSelected((current) =>
                        current.includes(row.label)
                          ? current.filter((label) => label !== row.label)
                          : [...current, row.label]
                      );
                    }}
                  />
                  {` ${row.label} (${row.count})`}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      </Tf>
      <Tf id="library-empty" label="Empty State">
        <p className="text-sm text-muted-foreground">
          {selected.length === 0
            ? "No sector is selected."
            : `${selectedCompanies} companies in the selected sectors.`}
        </p>
      </Tf>
      <Tf id="code-snippet" label="Code Snippet Library">
        <p className="font-mono text-xs">
          {`${SNIPPET} · version ${facts.datasetVersion}`}
        </p>
        <button
          type="button"
          className="mt-1 text-sm text-primary underline"
          onClick={() => {
            void navigator.clipboard.writeText(SNIPPET).then(() =>
              setCopied(true)
            );
          }}
        >
          {copied ? "Copied path" : "Copy dataset path"}
        </button>
      </Tf>
      <Tf id="running-order" label="Running Order Timeline">
        <ol className="list-decimal pl-5 text-sm">
          {facts.deals.slice(0, 5).map((deal) => (
            <li key={deal.id}>{`${deal.announcedLabel} · ${deal.title}`}</li>
          ))}
        </ol>
      </Tf>
      <PatternSources surface="research" />
    </section>
  );
}

export default function ResearchRecordTools() {
  return <ResearchRecordToolsView facts={useTwentyFirstFacts()} />;
}

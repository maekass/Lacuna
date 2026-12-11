"use client";

import { useState } from "react";
import Link from "next/link";
import { panelClass, PatternSources, Tf } from "@/components/twenty-first/ui";
import { useTwentyFirstFacts } from "@/components/twenty-first/useTwentyFirstFacts";
import {
  type TwentyFirstFacts,
  WORKSPACE_ROUTES,
} from "@/lib/ui/twentyFirstFacts";

export function IntelligenceRecordToolsView(
  { facts }: { facts: TwentyFirstFacts },
) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [routeQuery, setRouteQuery] = useState("");
  const acquirers = facts.acquirerRows.filter((row) =>
    row.label.toLowerCase().includes(query.trim().toLowerCase())
  );
  const selectedRow = facts.acquirerRows.find((row) => row.key === selected);
  const selectedDeals = selected === null
    ? []
    : facts.deals.filter((deal) => deal.acquirerId === selected);
  const routes = WORKSPACE_ROUTES.filter((route) =>
    route.label.toLowerCase().includes(routeQuery.trim().toLowerCase())
  );
  const years = [...facts.yearRows].sort((a, b) =>
    a.label.localeCompare(b.label)
  );
  return (
    <section
      className={`${panelClass} mb-10 space-y-3`}
      aria-label="Intelligence record"
    >
      <h2 className="text-lg font-semibold">Workspace links and acquirers</h2>
      <Tf
        id="button-breadcrumb"
        label="Button Breadcrumb"
        className="flex flex-wrap gap-2"
      >
        <Link
          href="/"
          className="rounded-md border border-border px-2 py-1 text-sm"
        >
          Hub
        </Link>
        <Link
          href="/deals"
          className="rounded-md border border-border px-2 py-1 text-sm"
        >
          Deals
        </Link>
        <span className="rounded-md bg-muted px-2 py-1 text-sm">
          Intelligence
        </span>
      </Tf>
      <Tf id="pill-breadcrumb" label="Pill Breadcrumb" className="text-sm">
        <Link href="/intelligence" className="rounded-full bg-muted px-2 py-1">
          Intelligence
        </Link>
      </Tf>
      <Tf id="nested-dashboard-menu" label="Nested Dashboard Menu">
        <ul className="text-sm">
          <li>
            Workspaces
            <ul className="ml-4 list-disc">
              {WORKSPACE_ROUTES.slice(0, 4).map((route) => (
                <li key={route.href}>
                  <Link className="text-primary underline" href={route.href}>
                    {route.label}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        </ul>
      </Tf>
      <Tf
        id="tabs-bookmark"
        label="Tabs like bookmark"
        className="flex gap-2 text-sm"
      >
        <Link href="/deals" className="border-b-2 border-primary px-2 py-1">
          Deals
        </Link>
        <Link href="/methods" className="px-2 py-1">Methods</Link>
        <Link href="/research" className="px-2 py-1">Research</Link>
      </Tf>
      <Tf id="command-palette" label="Command Palette">
        <label className="text-sm">
          Find a workspace
          <input
            value={routeQuery}
            onChange={(event) => setRouteQuery(event.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2"
          />
        </label>
        <ul className="mt-2 text-sm">
          {routes.map((route) => (
            <li key={route.href}>
              <Link className="text-primary underline" href={route.href}>
                {route.label}
              </Link>
            </li>
          ))}
        </ul>
      </Tf>
      <Tf id="input-group" label="Input Group">
        <label className="text-sm">
          Acquirer
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2"
          />
        </label>
      </Tf>
      <Tf
        id="fixed-header-table"
        label="Fixed Header Footer Table"
        className="max-h-48 overflow-auto"
      >
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card">
            <tr>
              <th className="text-left">Acquirer</th>
              <th className="text-left">Deals</th>
            </tr>
          </thead>
          <tbody>
            {acquirers.map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td>{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tf>
      <Tf id="row-selection" label="Data Table Row Selection">
        <ul className="text-sm">
          {acquirers.slice(0, 8).map((row) => (
            <li key={row.key}>
              <button
                type="button"
                className="underline"
                onClick={() => setSelected(row.key)}
              >
                {row.label}
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          {selectedRow
            ? `Showing deals for ${selectedRow.label}`
            : "Select an acquirer."}
        </p>
        <ul className="text-sm">
          {selectedDeals.map((deal) => (
            <li key={deal.id}>
              <Link className="text-primary underline" href={deal.href}>
                {deal.title}
              </Link>
            </li>
          ))}
        </ul>
      </Tf>
      <Tf id="data-table-04" label="Data Table 04">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-left">Year</th>
              <th className="text-left">Deals</th>
            </tr>
          </thead>
          <tbody>
            {years.map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td>{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tf>
      <Tf id="shadcn-table" label="Table">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-left">Sector</th>
              <th className="text-left">Companies</th>
            </tr>
          </thead>
          <tbody>
            {facts.sectorRows.slice(0, 8).map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td>{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tf>
      <PatternSources surface="intelligence" />
    </section>
  );
}

export default function IntelligenceRecordTools() {
  return <IntelligenceRecordToolsView facts={useTwentyFirstFacts()} />;
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { panelClass, PatternSources, Tf } from "@/components/twenty-first/ui";
import { useTwentyFirstFacts } from "@/components/twenty-first/useTwentyFirstFacts";
import {
  type TwentyFirstFacts,
  WORKSPACE_ROUTES,
} from "@/lib/ui/twentyFirstFacts";

export function MethodsRecordToolsView({ facts }: { facts: TwentyFirstFacts }) {
  const [tab, setTab] = useState<"numeric" | "missing" | "all">("all");
  const shown = tab === "numeric"
    ? facts.numericAmountCount
    : tab === "missing"
    ? facts.missingAmountCount
    : facts.dealCount;
  return (
    <section
      className={`${panelClass} mb-10 space-y-3`}
      aria-label="Methods record"
    >
      <h2 className="text-lg font-semibold">How these counts are defined</h2>
      <Tf id="feature-sections" label="Feature Sections">
        <ul className="list-disc pl-5 text-sm">
          {(facts.notes.length > 0 ? facts.notes : [facts.purpose]).map((
            note,
            index,
          ) => <li key={`${index}-${note.slice(0, 32)}`}>{note}</li>)}
        </ul>
      </Tf>
      <Tf
        id="about-bento"
        label="About Bento"
        className="grid gap-3 sm:grid-cols-2"
      >
        <p className="text-sm">{facts.purpose}</p>
        <p className="text-sm text-muted-foreground">
          {`${facts.companyCount} companies · ${facts.dealCount} deals`}
        </p>
      </Tf>
      <Tf id="stats-2" label="Stats 2" className="flex gap-6">
        <p className="text-sm">
          {`${facts.datasetSources.length} file-level sources`}
        </p>
        <p className="text-sm">{`Updated ${facts.lastUpdated}`}</p>
      </Tf>
      <Tf id="origin-tooltip" label="Tooltip">
        <p className="text-sm" title={facts.disclaimer}>
          Dataset disclaimer (hover or focus the next line).
        </p>
        <p className="text-xs text-muted-foreground">{facts.disclaimer}</p>
      </Tf>
      <Tf
        id="compare-section"
        label="Compare Section"
        className="grid gap-3 sm:grid-cols-2"
      >
        <p className="text-sm">
          {`${facts.numericAmountCount} deals with a numeric amount`}
        </p>
        <p className="text-sm">
          {`${facts.missingAmountCount} deals without a numeric amount`}
        </p>
      </Tf>
      <Tf id="category-list" label="Category List">
        <ul className="text-sm">
          {facts.sectorRows.slice(0, 12).map((row) => (
            <li key={row.key}>{`${row.label} · ${row.count} companies`}</li>
          ))}
        </ul>
      </Tf>
      <Tf id="badge-tabs" label="Badge Tabs" className="flex flex-wrap gap-2">
        {(["all", "numeric", "missing"] as const).map((key) => (
          <button
            key={key}
            type="button"
            className="rounded-full border border-border px-2 py-1 text-xs"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {key === "all"
              ? "All deals"
              : key === "numeric"
              ? "Numeric amount"
              : "No numeric amount"}
          </button>
        ))}
        <p className="text-sm">{shown}</p>
      </Tf>
      <Tf
        id="dock-tabs"
        label="Dock Tabs"
        className="flex flex-wrap gap-2 text-sm"
      >
        {WORKSPACE_ROUTES.slice(0, 5).map((route) => (
          <Link
            key={route.href}
            href={route.href}
            className="rounded-full bg-muted px-3 py-1"
          >
            {route.label}
          </Link>
        ))}
      </Tf>
      <Tf id="badge-delta" label="Badge Delta">
        <p className="text-sm text-muted-foreground">
          No period-over-period change is stored on the verified file. The share
          with a numeric amount is {facts.numericAmountRateLabel}.
        </p>
      </Tf>
      <Tf id="members-table" label="Members Table Block">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-left">File-level source</th>
            </tr>
          </thead>
          <tbody>
            {facts.datasetSources.length === 0
              ? (
                <tr>
                  <td>No file-level source string is recorded.</td>
                </tr>
              )
              : facts.datasetSources.map((source) => (
                <tr key={source}>
                  <td>{source}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </Tf>
      <PatternSources surface="methods" />
    </section>
  );
}

export default function MethodsRecordTools() {
  return <MethodsRecordToolsView facts={useTwentyFirstFacts()} />;
}

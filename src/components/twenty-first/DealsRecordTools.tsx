"use client";

import { useMemo, useState } from "react";
import { DealCountBrowsers } from "@/components/twenty-first/DealCountBrowsers";
import { DealResultList } from "@/components/twenty-first/DealResultList";
import {
  pageSlice,
  panelClass,
  PatternSources,
  Tf,
} from "@/components/twenty-first/ui";
import { useTwentyFirstFacts } from "@/components/twenty-first/useTwentyFirstFacts";
import {
  type TwentyFirstDealRow,
  type TwentyFirstFacts,
} from "@/lib/ui/twentyFirstFacts";

type SearchCategory = "any" | "target" | "acquirer" | "sector" | "year";

function matches(
  deal: TwentyFirstDealRow,
  query: string,
  category: SearchCategory,
  year: string,
  sector: string,
): boolean {
  if (year !== "all" && deal.year !== year) return false;
  if (sector !== "all" && deal.sector !== sector) return false;
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = category === "target"
    ? deal.targetName
    : category === "acquirer"
    ? deal.acquirerName
    : category === "sector"
    ? deal.sector
    : category === "year"
    ? deal.year
    : `${deal.title} ${deal.sector} ${deal.year}`;
  return haystack.toLowerCase().includes(needle);
}

export function DealsRecordToolsView({ facts }: { facts: TwentyFirstFacts }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SearchCategory>("any");
  const [year, setYear] = useState("all");
  const [sector, setSector] = useState("all");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState(true);

  const filtered = useMemo(
    () =>
      facts.deals.filter((deal) =>
        matches(deal, query, category, year, sector)
      ),
    [facts.deals, query, category, year, sector],
  );
  const view = pageSlice(filtered, page, 6);
  const suggestions = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const names = new Set<string>();
    for (const deal of facts.deals) {
      if (deal.acquirerName.toLowerCase().includes(needle)) {
        names.add(deal.acquirerName);
      }
      if (deal.targetName.toLowerCase().includes(needle)) {
        names.add(deal.targetName);
      }
      if (names.size >= 6) break;
    }
    return [...names];
  }, [facts.deals, query]);
  const years = [...facts.yearRows].sort((a, b) =>
    a.label.localeCompare(b.label)
  );

  return (
    <section
      className={`${panelClass} mb-10 space-y-4`}
      aria-label="Search verified transactions"
    >
      <h2 className="text-lg font-semibold">Search verified transactions</h2>
      <Tf id="expandable-search" label="Expanding search">
        <button
          type="button"
          className="text-sm text-primary underline"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Hide search" : "Show search"}
        </button>
      </Tf>
      {open
        ? (
          <Tf id="search-field" label="Search Field">
            <label className="block text-sm">
              Search
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(0);
                }}
                className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2"
              />
            </label>
          </Tf>
        )
        : (
          <Tf id="search-field" label="Search Field">
            <p className="text-sm text-muted-foreground">Search is hidden.</p>
          </Tf>
        )}
      <Tf id="kbd" label="Kbd">
        <p className="text-xs text-muted-foreground">
          Filter this list from the search field.{" "}
          <kbd className="rounded border border-border px-1">Type</kbd>
        </p>
      </Tf>
      <Tf
        id="search-with-category"
        label="Search With Category"
        className="flex flex-wrap gap-2"
      >
        <label className="text-sm">
          Field
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value as SearchCategory);
              setPage(0);
            }}
            className="ml-2 rounded-md border border-border bg-background px-2 py-1"
          >
            <option value="any">Any</option>
            <option value="target">Target</option>
            <option value="acquirer">Acquirer</option>
            <option value="sector">Sector</option>
            <option value="year">Year</option>
          </select>
        </label>
      </Tf>
      <Tf id="suggestive-search" label="Suggestive Search">
        {suggestions.length === 0
          ? (
            <p className="text-xs text-muted-foreground">
              Suggestions appear after you type a name.
            </p>
          )
          : (
            <ul className="flex flex-wrap gap-2">
              {suggestions.map((name) => (
                <li key={name}>
                  <button
                    type="button"
                    className="rounded-full border border-border px-2 py-1 text-xs"
                    onClick={() => setQuery(name)}
                  >
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          )}
      </Tf>
      <Tf id="autocomplete" label="Autocomplete">
        <p className="text-xs text-muted-foreground">
          {suggestions.length === 0
            ? "No name matches yet."
            : suggestions.join(", ")}
        </p>
      </Tf>
      <Tf
        id="task-filters"
        label="Task Filters"
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          className="rounded-full border border-border px-2 py-1 text-xs"
          onClick={() => {
            setYear("all");
            setPage(0);
          }}
        >
          All years
        </button>
        {years.map((row) => (
          <button
            key={row.key}
            type="button"
            className="rounded-full border border-border px-2 py-1 text-xs"
            onClick={() => {
              setYear(row.label);
              setPage(0);
            }}
          >
            {row.label}
          </button>
        ))}
      </Tf>
      <Tf id="combobox" label="Combobox">
        <label className="text-sm">
          Sector
          <select
            value={sector}
            onChange={(event) => {
              setSector(event.target.value);
              setPage(0);
            }}
            className="ml-2 rounded-md border border-border bg-background px-2 py-1"
          >
            <option value="all">All sectors</option>
            {facts.sectorRows.map((row) => (
              <option key={row.key} value={row.label}>{row.label}</option>
            ))}
          </select>
        </label>
      </Tf>
      <Tf
        id="filter-toolbar"
        label="Filter Toolbar"
        className="flex flex-wrap items-center gap-2 text-sm"
      >
        <span>{`${filtered.length} match`}</span>
        <button
          type="button"
          className="underline"
          onClick={() => {
            setQuery("");
            setYear("all");
            setSector("all");
            setCategory("any");
            setPage(0);
          }}
        >
          Clear filters
        </button>
      </Tf>
      <Tf
        id="filter-badge"
        label="Filter Badge"
        className="flex flex-wrap gap-2 text-xs"
      >
        <span className="rounded-full bg-muted px-2 py-1">
          {year === "all" ? "All years" : year}
        </span>
        <span className="rounded-full bg-muted px-2 py-1">
          {sector === "all" ? "All sectors" : sector}
        </span>
      </Tf>
      <Tf id="empty-state" label="Empty State">
        <p className="text-sm text-muted-foreground">
          {filtered.length === 0
            ? "No verified transaction matches that text."
            : `${filtered.length} verified transactions match.`}
        </p>
      </Tf>
      <Tf id="file-search-empty" label="File Search Empty State">
        <p className="text-sm text-muted-foreground">
          {year === "all"
            ? "No announcement year is excluded."
            : facts.deals.some((deal) => deal.year === year)
            ? `${year} is in this workspace.`
            : `${year} has no verified deals here.`}
        </p>
      </Tf>
      <DealResultList
        rows={view.slice}
        page={view.page}
        pages={view.pages}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onPage={setPage}
      />
      <DealCountBrowsers facts={facts} />
      <PatternSources surface="deals" />
    </section>
  );
}

export default function DealsRecordTools() {
  const facts = useTwentyFirstFacts();
  return <DealsRecordToolsView facts={facts} />;
}

"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageSlice, Tf } from "@/components/twenty-first/ui";
import type { CountRow, TwentyFirstFacts } from "@/lib/ui/twentyFirstFacts";

function Pager(
  { id, label, page, pages, total, onPage, mode }: {
    id: string;
    label: string;
    page: number;
    pages: number;
    total: number;
    onPage: (page: number) => void;
    mode: "numbers" | "ellipsis" | "icon" | "text";
  },
) {
  const items = mode === "ellipsis"
    ? [0, page - 1, page, page + 1, pages - 1].filter((n, index, all) =>
      n >= 0 && n < pages && all.indexOf(n) === index
    )
    : mode === "numbers"
    ? Array.from({ length: pages }, (_, index) => index)
    : [];
  return (
    <Tf
      id={id}
      label={label}
      className="flex flex-wrap items-center gap-2 text-sm"
    >
      <button
        type="button"
        className="rounded-md border border-border px-2 py-1"
        onClick={() => onPage(page - 1)}
        disabled={page === 0}
      >
        {mode === "icon"
          ? <ChevronLeft aria-hidden="true" className="size-4" />
          : "Previous"}
        {mode === "icon" ? <span className="sr-only">Previous</span> : null}
      </button>
      {items.map((item) => (
        <button
          key={item}
          type="button"
          className="rounded-md border border-border px-2 py-1"
          aria-current={item === page ? "page" : undefined}
          onClick={() => onPage(item)}
        >
          {item + 1}
        </button>
      ))}
      <button
        type="button"
        className="rounded-md border border-border px-2 py-1"
        onClick={() => onPage(page + 1)}
        disabled={page >= pages - 1}
      >
        {mode === "icon"
          ? <ChevronRight aria-hidden="true" className="size-4" />
          : "Next"}
        {mode === "icon" ? <span className="sr-only">Next</span> : null}
      </button>
      <span className="text-muted-foreground">{`${total} rows`}</span>
    </Tf>
  );
}

function CountList(
  { rows, page, onPage, pagerId, pagerLabel, mode }: {
    rows: readonly CountRow[];
    page: number;
    onPage: (page: number) => void;
    pagerId: string;
    pagerLabel: string;
    mode: "numbers" | "ellipsis" | "icon" | "text";
  },
) {
  const view = pageSlice(rows, page, 6);
  return (
    <div>
      <ul className="text-sm">
        {view.slice.map((row) => (
          <li
            key={row.key}
            className="flex justify-between gap-3 border-b border-border py-1"
          >
            <span>{row.label}</span>
            <span>{row.count}</span>
          </li>
        ))}
      </ul>
      <Pager
        id={pagerId}
        label={pagerLabel}
        page={view.page}
        pages={view.pages}
        total={view.total}
        onPage={onPage}
        mode={mode}
      />
    </div>
  );
}

/** Sector, year, and acquirer counts for the deals workspace. */
export function DealCountBrowsers({ facts }: { facts: TwentyFirstFacts }) {
  const [sectorPage, setSectorPage] = useState(0);
  const [yearPage, setYearPage] = useState(0);
  const [acquirerPage, setAcquirerPage] = useState(0);
  const compared = useMemo(
    () =>
      [...facts.yearRows].sort((a, b) => a.label.localeCompare(b.label)).slice(
        0,
        2,
      ),
    [facts.yearRows],
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Tf id="comparison-table" label="Comparison Table">
        <p className="text-xs text-muted-foreground">
          Announcement years, deal counts only.
        </p>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr>
              <th className="text-left font-medium">Year</th>
              <th className="text-left font-medium">Deals</th>
            </tr>
          </thead>
          <tbody>
            {compared.map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td>{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tf>
      <div>
        <p className="text-sm font-medium">Companies by sector</p>
        <CountList
          rows={facts.sectorRows}
          page={sectorPage}
          onPage={setSectorPage}
          pagerId="pagination-ellipsis"
          pagerLabel="Pagination with Ellipsis"
          mode="ellipsis"
        />
      </div>
      <div>
        <p className="text-sm font-medium">Deals by announcement year</p>
        <CountList
          rows={[...facts.yearRows].sort((a, b) =>
            a.label.localeCompare(b.label)
          )}
          page={yearPage}
          onPage={setYearPage}
          pagerId="pagination-icon-label"
          pagerLabel="Pagination with Icon and Label"
          mode="icon"
        />
      </div>
      <div>
        <p className="text-sm font-medium">Acquirers of workspace deals</p>
        <CountList
          rows={facts.acquirerRows}
          page={acquirerPage}
          onPage={setAcquirerPage}
          pagerId="numberless-pagination"
          pagerLabel="Numberless Pagination"
          mode="text"
        />
      </div>
    </div>
  );
}

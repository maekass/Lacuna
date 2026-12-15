"use client";

import { useMemo, useState } from "react";
import VerifiedDealDirectory, {
  type VerifiedDealDirectoryProps,
} from "@/components/deals/VerifiedDealDirectory";
import {
  type DealLinkOrder,
  filterDealLinks,
  orderDealLinks,
} from "@/lib/deals/filterDealLinks";

/**
 * Text and order controls for a verified transaction list.
 * The first render lists every row that was passed in, so the table is in
 * the page HTML before anyone types.
 */
export default function DealDirectoryBrowser(
  props: VerifiedDealDirectoryProps,
) {
  const { links, id = "verified-transactions", emptyMessage, ...rest } = props;
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<DealLinkOrder>("newest");
  const needle = query.trim();
  const visible = useMemo(
    () => orderDealLinks(filterDealLinks(links, query), order),
    [links, query, order],
  );

  if (links.length === 0) {
    return (
      <VerifiedDealDirectory
        {...rest}
        id={id}
        links={links}
        emptyMessage={emptyMessage}
      />
    );
  }

  const status = needle
    ? `${visible.length} of ${links.length} match that text.`
    : `${links.length} records, ${
      order === "newest" ? "newest" : "oldest"
    } announcement first.`;
  const noMatch = needle.length > 0 && visible.length === 0;

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label
            htmlFor={`${id}-find`}
            className="block text-xs font-medium text-lacuna-plum"
          >
            Find in these rows
          </label>
          <input
            id={`${id}-find`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Target, acquirer, date, or status"
            autoComplete="off"
            spellCheck={false}
            className="mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-lacuna-plum placeholder:text-lacuna-blue/40"
          />
        </div>
        <div>
          <label
            htmlFor={`${id}-order`}
            className="block text-xs font-medium text-lacuna-plum"
          >
            Announcement order
          </label>
          <select
            id={`${id}-order`}
            value={order}
            onChange={(event) => {
              const next = event.target.value;
              if (next === "newest" || next === "oldest") setOrder(next);
            }}
            className="mt-1 min-h-11 rounded-xl border border-border bg-background px-3 text-sm text-lacuna-plum"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
        {needle
          ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="min-h-11 rounded-xl border border-border px-3 text-sm font-medium text-lacuna-plum hover:bg-lacuna-lavender/20"
            >
              Clear text
            </button>
          )
          : null}
      </div>
      <p className="mb-3 text-sm text-lacuna-blue" aria-live="polite">
        {status}
      </p>
      <VerifiedDealDirectory
        {...rest}
        id={id}
        links={visible}
        emptyMessage={noMatch
          ? "No row in this list matches that text. The curated file is unchanged."
          : emptyMessage}
      />
    </div>
  );
}

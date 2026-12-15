"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { PRECISION_WATCHLIST } from "@/data/precisionWatchlist";
import { useWatchlistCommit } from "@/lib/watchlist/useWatchlistCommit";
import { watchlistNoteCountLabel } from "@/lib/watchlist/watchlistProvenance";
import {
  candidateFromSearchParams,
  filtersFromSearchParams,
  filterWatchlistCandidates,
  isWatchlistView,
  panelFromSearchParams,
  pathWithQuery,
  WATCHLIST_QUERY,
  watchlistCandidateHref,
  type WatchlistPanel,
} from "@/lib/watchlist/watchlistQuery";
import WatchlistCard from "./WatchlistCard";
import WatchlistDrawer from "./WatchlistDrawer";
import WatchlistFilters from "./WatchlistFilters";

interface PrecisionWatchlistProps {
  v11AcquirerNames: readonly string[];
  /** Finished sentence. The deal count is interpolated outside this component. */
  provenance: string;
}

function ProvenanceBanner({ provenance }: { provenance: string }) {
  return (
    <p className="mt-3 rounded-xl border border-dashed border-border bg-muted px-3 py-2 text-sm leading-relaxed text-muted-foreground">
      {provenance}
    </p>
  );
}

/** Static card list for the Suspense fallback. No search-param hook. */
export function PrecisionWatchlistFallback(
  { provenance }: { provenance: string },
) {
  return (
    <div>
      <h2 className="font-heading text-2xl text-foreground">
        Precision Watchlist
      </h2>
      <ProvenanceBanner provenance={provenance} />
      <ul className="mt-4 space-y-3">
        {PRECISION_WATCHLIST.map((candidate) => (
          <li key={candidate.id}>
            <WatchlistCard
              candidate={candidate}
              href={`${
                watchlistCandidateHref(candidate.id)
              }#precision-watchlist`}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function PrecisionWatchlist({
  v11AcquirerNames,
  provenance,
}: PrecisionWatchlistProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const commit = useWatchlistCommit();
  const filters = filtersFromSearchParams(searchParams);
  const panel = panelFromSearchParams(searchParams);
  const visible = filterWatchlistCandidates(PRECISION_WATCHLIST, filters);
  const selected = isWatchlistView(searchParams)
    ? candidateFromSearchParams(searchParams, PRECISION_WATCHLIST)
    : null;
  const sharePath = pathWithQuery(
    pathname,
    new URLSearchParams(searchParams.toString()),
  );
  const noteCountLabel = watchlistNoteCountLabel(
    visible.length,
    PRECISION_WATCHLIST.length,
  );

  function selectPanel(next: WatchlistPanel) {
    commit({
      [WATCHLIST_QUERY.panel]: next === "clinical" ? null : next,
    });
  }

  return (
    <div>
      <h2 className="font-heading text-2xl text-foreground">
        Precision Watchlist
      </h2>
      <ProvenanceBanner provenance={provenance} />
      <div className="mt-4">
        <WatchlistFilters
          filters={filters}
          noteCountLabel={noteCountLabel}
          onChange={(key, value) => commit({ [key]: value })}
        />
      </div>
      {visible.length === 0
        ? (
          <div className="mt-4 rounded-xl border border-dashed border-border px-4 py-6 text-center">
            <p className="text-sm text-muted-foreground">
              No notes match these filters.
              {selected ? " The open note is still available." : ""}
            </p>
            <button
              type="button"
              className="mt-3 text-sm font-medium text-primary underline"
              onClick={() =>
                commit({
                  [WATCHLIST_QUERY.indication]: null,
                  [WATCHLIST_QUERY.stage]: null,
                  [WATCHLIST_QUERY.regulatory]: null,
                })}
            >
              Clear filters
            </button>
          </div>
        )
        : (
          <ul className="mt-4 space-y-3">
            {visible.map((candidate) => (
              <li key={candidate.id}>
                <WatchlistCard
                  candidate={candidate}
                  selected={candidate.id === selected?.id}
                  onSelect={() =>
                    commit({
                      [WATCHLIST_QUERY.view]: "watchlist",
                      [WATCHLIST_QUERY.candidate]: candidate.id,
                      [WATCHLIST_QUERY.panel]: null,
                    })}
                />
              </li>
            ))}
          </ul>
        )}
      {selected
        ? (
          <WatchlistDrawer
            key={selected.id}
            candidate={selected}
            panel={panel}
            sharePath={sharePath}
            v11AcquirerNames={v11AcquirerNames}
            onPanel={selectPanel}
            onClose={() =>
              commit({
                [WATCHLIST_QUERY.candidate]: null,
                [WATCHLIST_QUERY.panel]: null,
              })}
          />
        )
        : null}
    </div>
  );
}

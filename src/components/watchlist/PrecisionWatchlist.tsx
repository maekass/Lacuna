"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { PRECISION_WATCHLIST } from "@/data/precisionWatchlist";
import { useWatchlistCommit } from "@/lib/watchlist/useWatchlistCommit";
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
  verifiedDealCount: number;
  datasetVersion: string;
}

const PROVENANCE =
  "Analytical Watchlist · Institutionally incubated & precision-medicine pre-Series A assets · Public grant/disclosure data only · Excluded from";

function ProvenanceBanner(
  { datasetVersion, verifiedDealCount }: {
    datasetVersion: string;
    verifiedDealCount: number;
  },
) {
  return (
    <p className="mt-3 rounded-lg border border-dashed border-border bg-muted px-3 py-2 text-sm leading-relaxed text-muted-foreground">
      {`${PROVENANCE} ${datasetVersion} verified M&A counts (n=${verifiedDealCount}).`}
    </p>
  );
}

/** Static card list for the Suspense fallback. No search-param hook. */
export function PrecisionWatchlistFallback(
  { datasetVersion, verifiedDealCount }: {
    datasetVersion: string;
    verifiedDealCount: number;
  },
) {
  return (
    <div>
      <h2 className="font-heading text-2xl text-foreground">
        Precision Watchlist
      </h2>
      <ProvenanceBanner
        datasetVersion={datasetVersion}
        verifiedDealCount={verifiedDealCount}
      />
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
  verifiedDealCount,
  datasetVersion,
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
      <ProvenanceBanner
        datasetVersion={datasetVersion}
        verifiedDealCount={verifiedDealCount}
      />
      <div className="mt-4">
        <WatchlistFilters
          filters={filters}
          shown={visible.length}
          total={PRECISION_WATCHLIST.length}
          onChange={(key, value) => commit({ [key]: value })}
        />
      </div>
      {visible.length === 0
        ? (
          <div className="mt-4 rounded-xl border border-dashed border-border px-4 py-6 text-center">
            <p className="text-sm text-muted-foreground">
              No notes match these filters.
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

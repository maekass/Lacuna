"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { WATCHLIST_QUERY } from "@/lib/watchlist/watchlistQuery";
import { useWatchlistCommit } from "@/lib/watchlist/useWatchlistCommit";

export type IntelligenceView = "intelligence" | "watchlist";

const IntelViewContext = createContext<
  (view: IntelligenceView) => void
>(() => {});

export function IntelligenceViewState(
  { children }: { children: (view: IntelligenceView) => ReactNode },
) {
  const [view, setView] = useState<IntelligenceView>("intelligence");
  const set = useCallback((next: IntelligenceView) => {
    setView(next);
  }, []);
  return (
    <IntelViewContext.Provider value={set}>
      {children(view)}
    </IntelViewContext.Provider>
  );
}

function pill(active: boolean): string {
  return active
    ? "rounded-xl bg-lacuna-plum px-3 py-2 text-left text-sm font-medium text-primary-foreground"
    : "rounded-xl bg-muted px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-secondary";
}

function WatchlistLabel() {
  return (
    <>
      <span className="block">Precision Watchlist</span>
      <span className="block text-xs font-normal opacity-80">
        Analytical · Pre-M&A
      </span>
    </>
  );
}

/** Link version for the static shell. Does not read the query string. */
export function IntelligenceViewFallback() {
  return (
    <nav aria-label="Intelligence views" className="mb-8 flex flex-wrap gap-2">
      <Link
        href="/intelligence"
        className={pill(true)}
        aria-current="page"
      >
        Acquirer & Payer Intelligence
      </Link>
      <Link href="/intelligence?view=watchlist" className={pill(false)}>
        <WatchlistLabel />
      </Link>
    </nav>
  );
}

/** Button version. Switching back to acquirer intelligence drops watchlist params. */
export function IntelligenceViewToggle() {
  const searchParams = useSearchParams();
  const setView = useContext(IntelViewContext);
  const commit = useWatchlistCommit();
  const watchlist = searchParams.get(WATCHLIST_QUERY.view) === "watchlist";

  useLayoutEffect(() => {
    setView(watchlist ? "watchlist" : "intelligence");
  }, [setView, watchlist]);

  useEffect(() => {
    function onHash() {
      const id = location.hash.replace(/^#/, "");
      if (!watchlist || id.length === 0 || id === "precision-watchlist") {
        return;
      }
      commit({
        [WATCHLIST_QUERY.view]: null,
        [WATCHLIST_QUERY.candidate]: null,
        [WATCHLIST_QUERY.panel]: null,
        [WATCHLIST_QUERY.indication]: null,
        [WATCHLIST_QUERY.stage]: null,
        [WATCHLIST_QUERY.regulatory]: null,
      }, { hash: id, scroll: true });
    }
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [commit, watchlist]);

  return (
    <nav aria-label="Intelligence views" className="mb-8 flex flex-wrap gap-2">
      <button
        type="button"
        className={pill(!watchlist)}
        aria-pressed={!watchlist}
        onClick={() =>
          commit({
            [WATCHLIST_QUERY.view]: null,
            [WATCHLIST_QUERY.candidate]: null,
            [WATCHLIST_QUERY.panel]: null,
            [WATCHLIST_QUERY.indication]: null,
            [WATCHLIST_QUERY.stage]: null,
            [WATCHLIST_QUERY.regulatory]: null,
          })}
      >
        Acquirer & Payer Intelligence
      </button>
      <button
        type="button"
        className={pill(watchlist)}
        aria-pressed={watchlist}
        onClick={() =>
          commit({ [WATCHLIST_QUERY.view]: "watchlist" })}
      >
        <WatchlistLabel />
      </button>
    </nav>
  );
}

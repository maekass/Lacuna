"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { applyWatchlistParams } from "@/lib/watchlist/watchlistQuery";

/**
 * Replace the query string without a trailing `?` or a scroll jump.
 * Rapid clicks stack on the latest local params, and an older router echo
 * does not wipe a newer click. A URL this hook did not write is adopted.
 */
interface CommitOptions {
  /** Keep this hash on the URL and scroll to it. */
  hash?: string;
  scroll?: boolean;
}

export function useWatchlistCommit(): (
  updates: Readonly<Record<string, string | null>>,
  options?: CommitOptions,
) => void {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const paramsRef = useRef(new URLSearchParams(searchParams.toString()));
  const issuedRef = useRef<string[]>([]);

  useEffect(() => {
    const incoming = searchParams.toString();
    const index = issuedRef.current.lastIndexOf(incoming);
    if (index === -1) {
      issuedRef.current = [];
      paramsRef.current = new URLSearchParams(incoming);
      return;
    }
    issuedRef.current = issuedRef.current.slice(index + 1);
    if (issuedRef.current.length === 0) {
      paramsRef.current = new URLSearchParams(incoming);
    }
  }, [searchParams]);

  return useCallback((
    updates: Readonly<Record<string, string | null>>,
    options?: CommitOptions,
  ) => {
    const params = applyWatchlistParams(paramsRef.current, updates);
    paramsRef.current = params;
    const qs = params.toString();
    issuedRef.current = [...issuedRef.current, qs];
    const hash = options?.hash ? `#${options.hash.replace(/^#/, "")}` : "";
    const path = qs ? `${pathname}?${qs}` : pathname;
    router.replace(`${path}${hash}`, { scroll: options?.scroll ?? false });
  }, [pathname, router]);
}

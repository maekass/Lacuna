import type { VerifiedDealLink } from "@/lib/deals/verifiedDealLinks";

/** Sort already-built directory rows. Does not add or drop a row. */
export type DealLinkOrder = "newest" | "oldest";

/** One acquirer name that appears on the rows being listed. */
export interface AcquirerOption {
  name: string;
  count: number;
}

function haystack(link: VerifiedDealLink): string {
  return [
    link.title,
    link.acquirerName,
    link.canonicalAcquirerName,
    link.announcedLabel,
    link.announcedDate,
    link.status,
    link.id,
  ].join(" ").toLowerCase();
}

/**
 * Keep rows whose title, acquirer, date, status, or id contains the query.
 * An empty query returns every row. Matching is case-insensitive and does
 * not score or rank beyond inclusion.
 */
export function filterDealLinks(
  links: readonly VerifiedDealLink[],
  query: string,
): VerifiedDealLink[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...links];
  return links.filter((link) => haystack(link).includes(needle));
}

/**
 * Order directory rows by announcement date.
 * Equal dates keep the smaller id first, matching `workspaceDealLinks`.
 */
export function orderDealLinks(
  links: readonly VerifiedDealLink[],
  order: DealLinkOrder,
): VerifiedDealLink[] {
  const copy = [...links];
  copy.sort((a, b) => {
    const date = order === "oldest"
      ? a.announcedDate.localeCompare(b.announcedDate)
      : b.announcedDate.localeCompare(a.announcedDate);
    if (date !== 0) return date;
    return a.id.localeCompare(b.id);
  });
  return copy;
}

/**
 * Acquirer names on these rows, most frequent first.
 * Uses the acquirer record name, which is what the exact-name filter matches.
 */
export function acquirerOptions(
  links: readonly VerifiedDealLink[],
): AcquirerOption[] {
  const counts = new Map<string, number>();
  for (const link of links) {
    const name = link.canonicalAcquirerName;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

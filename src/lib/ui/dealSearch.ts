import type { TwentyFirstDealRow } from "@/lib/ui/twentyFirstFacts";

export type SearchCategory = "any" | "target" | "acquirer" | "sector" | "year";

/** Whether a deal row matches the search field, year, and sector. */
export function dealMatches(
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

/** Names that match the query inside the active field, year, and sector. */
export function dealSuggestions(
  deals: readonly TwentyFirstDealRow[],
  query: string,
  category: SearchCategory,
  year: string,
  sector: string,
): string[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const names = new Set<string>();
  for (const deal of deals) {
    if (year !== "all" && deal.year !== year) continue;
    if (sector !== "all" && deal.sector !== sector) continue;
    const fields = category === "target"
      ? [deal.targetName]
      : category === "acquirer"
      ? [deal.acquirerName]
      : category === "sector"
      ? [deal.sector]
      : category === "year"
      ? [deal.year]
      : [deal.targetName, deal.acquirerName];
    for (const name of fields) {
      if (name.toLowerCase().includes(needle)) names.add(name);
    }
    if (names.size >= 6) break;
  }
  return [...names];
}

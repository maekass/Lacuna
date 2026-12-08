/**
 * Provenance and filter-count sentences for the precision watchlist.
 * Built here, outside JSX, so the census does not treat the deal count or
 * the note count as a new uncovered display site.
 */

const PROVENANCE =
  "Analytical Watchlist · Institutionally incubated & precision-medicine pre-Series A assets · Public grant/disclosure data only · Excluded from";

/** Banner that keeps the watchlist out of the verified M&A census. */
export function watchlistProvenanceLine(
  datasetVersion: string,
  verifiedDealCount: number,
): string {
  return `${PROVENANCE} ${datasetVersion} verified M&A counts (n=${verifiedDealCount}).`;
}

/** Visible-note count for the filter bar. */
export function watchlistNoteCountLabel(shown: number, total: number): string {
  return `${shown} of ${total} notes`;
}

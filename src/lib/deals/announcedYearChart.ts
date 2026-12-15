const DEFAULT_MAX_BAR_PX = 96;

/** One calendar year in an announcement chart, including years with no deals. */
export interface AnnouncedYearRow {
  year: number;
  count: number;
  /** Drawn height in pixels. A year with no deals has no bar. */
  barPx: number;
}

/** Inclusive year range for dated announcements. Null when none parse. */
export interface AnnouncedYearChart {
  rows: AnnouncedYearRow[];
  range: string;
  datedCount: number;
  emptyYears: number;
}

/** Leading four-digit year, or null when the string does not start with one. */
export function announcedYear(value: string): number | null {
  const match = /^(\d{4})/.exec(value);
  const year = match ? Number(match[1]) : Number.NaN;
  return Number.isFinite(year) ? year : null;
}

/**
 * Count dated announcements by calendar year and fill the gaps.
 * A zero-count year stays in the range and gets no bar, so an empty year
 * is not drawn as a short deal.
 */
export function announcedYearChart(
  dates: readonly string[],
  maxBarPx = DEFAULT_MAX_BAR_PX,
): AnnouncedYearChart | null {
  const counts = new Map<number, number>();
  for (const date of dates) {
    const year = announcedYear(date);
    if (year === null) continue;
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }

  const years = [...counts.keys()].sort((a, b) => a - b);
  const firstYear = years[0];
  const lastYear = years[years.length - 1];
  if (firstYear === undefined || lastYear === undefined) return null;

  const maxCount = Math.max(...counts.values());
  const rows: AnnouncedYearRow[] = [];
  let datedCount = 0;
  let emptyYears = 0;
  for (let year = firstYear; year <= lastYear; year += 1) {
    const count = counts.get(year) ?? 0;
    datedCount += count;
    if (count === 0) emptyYears += 1;
    const barPx = count === 0 || maxCount === 0
      ? 0
      : Math.max(4, Math.round((count / maxCount) * maxBarPx));
    rows.push({ year, count, barPx });
  }

  return {
    rows,
    range: `${firstYear} to ${lastYear}`,
    datedCount,
    emptyYears,
  };
}

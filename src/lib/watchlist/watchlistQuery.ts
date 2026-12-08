import {
  WATCHLIST_STAGES,
  type WatchlistCandidate,
  type WatchlistIndication,
  type WatchlistStage,
} from "@/types/watchlist";

export const WATCHLIST_QUERY = {
  view: "view",
  candidate: "candidate",
  panel: "panel",
  indication: "indication",
  stage: "stage",
  regulatory: "regulatory",
} as const;

export const WATCHLIST_VIEW = "watchlist";

/** Grouped indication pills. Individual indications stay on the note, not the bar. */
export const WATCHLIST_FILTER_INDICATIONS = [
  "Gyn & Breast Oncology",
  "Endometriosis",
  "Maternal & Endocrine",
  "Autoimmune & Exposome",
] as const;

export type WatchlistIndicationFilter =
  (typeof WATCHLIST_FILTER_INDICATIONS)[number];

const INDICATION_FILTER_MEMBERS: Record<
  WatchlistIndicationFilter,
  readonly WatchlistIndication[]
> = {
  "Gyn & Breast Oncology": [
    "Endometrial Cancer",
    "Ovarian Cancer",
    "Cervical Cancer",
    "Breast Cancer",
    "Urologic Oncology",
  ],
  "Endometriosis": ["Endometriosis"],
  "Maternal & Endocrine": ["Maternal-Fetal", "Menopause & Endocrine"],
  "Autoimmune & Exposome": [
    "Autoimmune & Metabolic",
    "Multi-System Exposome & Aging",
  ],
};

export const REGULATORY_PATH_FILTERS = [
  "CLIA LDT First",
  "FDA Device / Imaging",
  "RUO / Companion-Dx",
] as const;

export type RegulatoryPathFilter = (typeof REGULATORY_PATH_FILTERS)[number];

export type WatchlistPanel = "clinical" | "payer" | "overlap";

export const WATCHLIST_PANELS: readonly {
  id: WatchlistPanel;
  label: string;
}[] = [
  { id: "clinical", label: "Clinical & Biology" },
  { id: "payer", label: "Payer & Regulatory" },
  { id: "overlap", label: "Acquirer Overlap" },
];

export interface WatchlistFilters {
  indication: WatchlistIndicationFilter | null;
  stage: WatchlistStage | null;
  regulatory: RegulatoryPathFilter | null;
}

/**
 * Path plus query, or the path alone when the query is empty.
 * An empty `URLSearchParams` does not leave a trailing `?`.
 */
export function pathWithQuery(
  pathname: string,
  params: URLSearchParams,
): string {
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

interface SearchParamReader {
  get(name: string): string | null;
  toString(): string;
}

/**
 * Copy `current`, then set or delete each update.
 * A null or empty value deletes the key.
 */
export function applyWatchlistParams(
  current: SearchParamReader,
  updates: Readonly<Record<string, string | null>>,
): URLSearchParams {
  const params = new URLSearchParams(current.toString());
  for (const [key, value] of Object.entries(updates)) {
    if (value == null || value.length === 0) params.delete(key);
    else params.set(key, value);
  }
  return params;
}

function knownValue<T extends string>(
  value: string | null,
  allowed: readonly T[],
): T | null {
  if (value == null) return null;
  return allowed.find((item) => item === value) ?? null;
}

/** Copied links from before the pill rename. Not shown on the filter bar. */
const LEGACY_REGULATORY_FILTERS: Record<string, RegulatoryPathFilter> = {
  "FDA Device (POC)": "FDA Device / Imaging",
};

function regulatoryFromSearchParam(
  value: string | null,
): RegulatoryPathFilter | null {
  if (value == null) return null;
  return knownValue(
    LEGACY_REGULATORY_FILTERS[value] ?? value,
    REGULATORY_PATH_FILTERS,
  );
}

/**
 * "CLIA LDT First" matches pathways that start with "CLIA LDT".
 * "FDA Device / Imaging" matches 510(k)/De Novo device, imaging, and Class II/III diagnostic pathways.
 * "RUO / Companion-Dx" matches the pharma companion-diagnostic pathway.
 */
export function pathwayMatchesRegulatoryFilter(
  pathway: string,
  filter: RegulatoryPathFilter,
): boolean {
  if (filter === "CLIA LDT First") return pathway.startsWith("CLIA LDT");
  if (filter === "RUO / Companion-Dx") {
    return pathway.startsWith("RUO / Pharma Companion-Dx");
  }
  return pathway.startsWith("FDA 510(k) / De Novo") ||
    pathway.startsWith("FDA PMA / De Novo");
}

/** True when a note's indication sits in the selected pill group. */
export function indicationMatchesFilter(
  indication: WatchlistIndication,
  filter: WatchlistIndicationFilter,
): boolean {
  return INDICATION_FILTER_MEMBERS[filter].some((item) => item === indication);
}

/**
 * Known pill values only. An unknown query value is treated as no filter.
 * `FDA Device (POC)` is the previous device pill and still selects FDA Device / Imaging.
 */
export function filtersFromSearchParams(
  params: SearchParamReader,
): WatchlistFilters {
  return {
    indication: knownValue(
      params.get(WATCHLIST_QUERY.indication),
      WATCHLIST_FILTER_INDICATIONS,
    ),
    stage: knownValue(params.get(WATCHLIST_QUERY.stage), WATCHLIST_STAGES),
    regulatory: regulatoryFromSearchParam(
      params.get(WATCHLIST_QUERY.regulatory),
    ),
  };
}

/**
 * Resolve the open note from the full list.
 * A filter that hides the row does not close it. An unknown id stays closed.
 */
export function candidateFromSearchParams(
  params: SearchParamReader,
  rows: readonly WatchlistCandidate[],
): WatchlistCandidate | null {
  const id = params.get(WATCHLIST_QUERY.candidate);
  if (id == null || id.length === 0) return null;
  return rows.find((row) => row.id === id) ?? null;
}

export function isWatchlistView(params: SearchParamReader): boolean {
  return params.get(WATCHLIST_QUERY.view) === WATCHLIST_VIEW;
}

/** Unknown or missing panel values stay on the biology tab. */
export function panelFromSearchParams(
  params: SearchParamReader,
): WatchlistPanel {
  const panel = params.get(WATCHLIST_QUERY.panel);
  if (panel === "payer" || panel === "overlap") return panel;
  return "clinical";
}

/**
 * Keep rows that match every active filter.
 * A null filter does not remove rows.
 */
export function filterWatchlistCandidates(
  rows: readonly WatchlistCandidate[],
  filters: WatchlistFilters,
): readonly WatchlistCandidate[] {
  return rows.filter((row) => {
    if (
      filters.indication &&
      !indicationMatchesFilter(row.indication, filters.indication)
    ) {
      return false;
    }
    if (filters.stage && row.stage !== filters.stage) return false;
    if (
      filters.regulatory &&
      !pathwayMatchesRegulatoryFilter(
        row.payerAndRegulatory.regulatoryPathway,
        filters.regulatory,
      )
    ) {
      return false;
    }
    return true;
  });
}

/** Deep link for one note. The hash is added only when copying. */
export function watchlistCandidateHref(id: string): string {
  const params = new URLSearchParams();
  params.set(WATCHLIST_QUERY.view, WATCHLIST_VIEW);
  params.set(WATCHLIST_QUERY.candidate, id);
  return `/intelligence?${params.toString()}`;
}

/**
 * Return an http(s) citation URL, or null when the field is absent or not a web URL.
 * Does not invent a URL.
 */
export function citationHref(sourceUrl: string | undefined): string | null {
  if (sourceUrl == null) return null;
  const trimmed = sourceUrl.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return null;
}

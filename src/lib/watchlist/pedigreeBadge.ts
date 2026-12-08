import type { WatchlistCandidate } from "@/types/watchlist";

/** One short pedigree badge per note. The card shows this and the indication only. */
const PEDIGREE_BADGES: Readonly<Record<string, string>> = {
  endoguard: "UArizona · $250K Award",
  detelladx: "UW CoMotion · $0 VC",
  curiva: "Gyn-Onc · Angel-backed",
  "duke-lynch-endometrial": "Duke · ECRF Seed",
  "femsmaht-wyss": "Wyss · Harvard",
  "menosense-wyss": "Wyss · OVPR",
  "wyss-pas-diagnostic": "Wyss · Catalyst",
  "homescope-mgb": "MGB · HMS",
  "avant-genomics": "UVA · LVG",
  "mosaic-uva": "UVA · NIH",
  "calidar-duke": "Duke · RTP",
  "callascope-duke": "Duke · GWHT",
  "stanford-biodesign-poc-biomarker": "Stanford · Biodesign",
  "iollo-stanford": "Stanford",
  "trudiagnostic-womens-epigenetics": "BWH · Duke",
};

/** Institutional pedigree, shortened for the collapsed row. */
export function pedigreeBadge(candidate: WatchlistCandidate): string {
  return PEDIGREE_BADGES[candidate.id] ??
    candidate.institutionalPedigree.institution;
}

/** Muted profile line. Not a badge and not a Deals link. */
export function profileFitLabel(names: readonly string[]): string {
  if (names.length === 0) return "Profile fit: none on the verified list";
  return `Profile fit: ${names.join(", ")}`;
}

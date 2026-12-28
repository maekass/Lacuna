/** Copy for generated Open Graph cards. Route files render these; they do not invent figures. */

export interface WorkspaceSocialCard {
  title: string;
  subtitle: string;
  tags: readonly string[];
  eyebrow?: string;
  alt: string;
}

export const HOME_SOCIAL_CARD: WorkspaceSocialCard = {
  title: "Women's Health M&A Intelligence",
  subtitle: "Clinical diligence on a curated acquisition file",
  tags: ["curated", "sourced", "descriptive"],
  eyebrow: "Public research",
  alt: "Lacuna card for women's health M&A intelligence and clinical diligence",
};

/**
 * Stable preview for routes that have no `opengraph-image` file.
 * Raster of the homepage card. Facebook and X do not accept the SVG.
 */
export const SHARED_SOCIAL_IMAGE = {
  url: "/lacuna-og.png",
  width: 1200,
  height: 630,
  alt: HOME_SOCIAL_CARD.alt,
  type: "image/png",
} as const;

export const DEALS_SOCIAL_CARD: WorkspaceSocialCard = {
  title: "Deals",
  subtitle: "Curated medicine and biotech acquisitions",
  tags: ["sources", "network", "descriptive"],
  alt: "Lacuna deals workspace for curated medicine and biotech acquisitions",
};

export const RESEARCH_SOCIAL_CARD: WorkspaceSocialCard = {
  title: "Research",
  subtitle: "Trials, genomics, health equity, and HLTH baselines",
  tags: ["trials", "genomics", "equity"],
  alt:
    "Lacuna research workspace for trials, genomics, health equity, and cited baselines",
};

export const METHODS_SOCIAL_CARD: WorkspaceSocialCard = {
  title: "Methods",
  subtitle: "Record quality, observed counts, and announcement timing",
  tags: ["quality", "counts", "timing"],
  alt:
    "Lacuna methods workspace for record quality, observed counts, and announcement timing",
};

export const METHODS_EVALS_SOCIAL_CARD: WorkspaceSocialCard = {
  title: "Output checks",
  subtitle: "Offline similarity and judge bands for human spot-checks",
  tags: ["offline", "judge", "spot-check"],
  eyebrow: "Methods",
  alt: "Lacuna model-output checks for offline similarity and judge bands",
};

export const OPERATIONS_SOCIAL_CARD: WorkspaceSocialCard = {
  title: "Operations",
  subtitle: "Coverage queries, a pilot queue, and a spreadsheet model",
  tags: ["SQL", "pilot", "spreadsheet"],
  eyebrow: "Methods",
  alt:
    "Lacuna operating picture for coverage queries, a review pilot, and a spreadsheet model",
};

export const INTELLIGENCE_SOCIAL_CARD: WorkspaceSocialCard = {
  title: "Intelligence",
  subtitle: "Reimbursement, overlap, and a separate watchlist",
  tags: ["reimbursement", "overlap", "watchlist"],
  alt:
    "Lacuna intelligence workspace for reimbursement questions, acquirer-profile overlap, and a separate watchlist",
};

export const CONSUMER_SOCIAL_CARD: WorkspaceSocialCard = {
  title: "Consumer health",
  subtitle: "Separate curated track from medicine and biotech",
  tags: ["curated", "wearables", "wellness"],
  alt: "Lacuna consumer health workspace, a separate curated acquisition track",
};

export const PAYER_OPS_SOCIAL_CARD: WorkspaceSocialCard = {
  title: "Payer ops",
  subtitle: "Portfolio case study with cited CAQH, KFF, and CMS benchmarks",
  tags: ["CAQH", "KFF", "CMS"],
  eyebrow: "Case study",
  alt:
    "Lacuna payer-operations case study using cited CAQH, KFF, and CMS benchmarks",
};

export const BIOTHERANOSTICS_SOCIAL_CARD: WorkspaceSocialCard = {
  title: "Biotheranostics",
  subtitle: "Cited filings and clinical counterevidence. Review pending.",
  tags: ["cited", "filings", "review pending"],
  eyebrow: "Evidence dossier",
  alt:
    "Lacuna Biotheranostics evidence dossier. Human specialist review is pending.",
};

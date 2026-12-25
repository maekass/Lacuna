import {
  BIOTHERANOSTICS_DOSSIER,
  BIOTHERANOSTICS_DOSSIER_PATH,
} from "@/lib/research/biotheranosticsDossier";
import type { PublicPageMetadataInput } from "./publicMetadata";

/**
 * Shared public-page copy. Indexable routes use these objects so the
 * document title, canonical path, and social card cannot drift apart.
 * The transaction file is described as curated. Nothing here is a forecast
 * or an investment recommendation.
 */

/**
 * Fallback title for routes that do not set one.
 * The root template appends " | Lacuna"; this string does not.
 */
export const DEFAULT_TITLE = "Healthcare Investment Research & Evidence";

/** Applied to child document titles and to Open Graph and Twitter titles. */
export const TITLE_TEMPLATE = "%s | Lacuna";

export const SITE_DESCRIPTION =
  "Connect public clinical, regulatory, financing, and transaction evidence for healthcare investment research, starting with women's health. The women's-health acquisition file is curated, not a market census, forecast, or investment recommendation.";

export const HOME_PAGE: PublicPageMetadataInput = {
  title: DEFAULT_TITLE,
  socialTitle: DEFAULT_TITLE,
  description: SITE_DESCRIPTION,
  path: "/",
};

export const DEALS_PAGE: PublicPageMetadataInput = {
  title: "Women's Health M&A & Acquisition Research",
  socialTitle: "Women's Health M&A & Acquisition Research",
  description:
    "Explore verified women's health acquisitions, disclosed deal values, acquirers, and source-linked transaction dossiers. A curated research sample, not a complete market census.",
  path: "/deals",
};

export const RESEARCH_PAGE: PublicPageMetadataInput = {
  title: "Clinical Trials, Genomics, and Health Equity",
  socialTitle: "Clinical Trials, Genomics, and Health Equity",
  description:
    "Clinical trials, registry fields, genomics, health equity, and cited HLTH Foundation patient-empowerment baselines. Heuristics stay on this page and do not feed deal economics. Not a forecast or an investment recommendation.",
  path: "/research",
};

export const METHODS_PAGE: PublicPageMetadataInput = {
  title: "Record Quality and Announcement Timing",
  socialTitle: "Record Quality and Announcement Timing",
  description:
    "How a row enters the curated acquisition file, then record-quality grades, observed sector composition, and announcement timing. Not a market census.",
  path: "/methods",
};

export const METHODS_EVALS_PAGE: PublicPageMetadataInput = {
  title: "Model Output Checks",
  socialTitle: "Model Output Checks",
  description:
    "Offline similarity and judge bands for Lacuna answers, plus in-process traces for human spot-checks.",
  path: "/methods/evals",
};

export const OPERATIONS_PAGE: PublicPageMetadataInput = {
  title: "Operating Picture of the Verified File",
  socialTitle: "Operating Picture of the Verified File",
  description:
    "SQL coverage of the verified acquisition file, a repeat-acquirer pilot, a spreadsheet model, and a stakeholder brief. Counts and disclosed medians from that file.",
  path: "/methods/operations",
};

export const INTELLIGENCE_PAGE: PublicPageMetadataInput = {
  title: "Reimbursement Context and Acquirer Overlap",
  socialTitle: "Reimbursement Context and Acquirer Overlap",
  description:
    "Reimbursement questions, historical acquirer-profile overlap, and a separate pre-Series A precision watchlist. The watchlist is not part of the verified transaction file. Verified transactions are listed on the Deals workspace. Overlap indexes are descriptive heuristics, not an acquisition forecast or an investment recommendation.",
  path: "/intelligence",
};

export const CONSUMER_PAGE: PublicPageMetadataInput = {
  title: "Consumer Health Acquisitions",
  socialTitle: "Consumer Health Acquisitions",
  description:
    "Wearables, wellness apps, and consumer digital-health acquisitions. A separate curated track from medicine and biotech, not a complete market census.",
  path: "/consumer",
};

export const PAYER_OPS_PAGE: PublicPageMetadataInput = {
  title: "Payer Operations Case Study",
  socialTitle: "Payer Operations Case Study",
  description:
    "Portfolio case study for payer operations, using cited CAQH, KFF, and CMS benchmarks. Not a live health-plan deployment or an investment recommendation.",
  path: "/payer-ops",
};

/** Workspaces listed in the sitemap. Deal dossiers and the evidence dossier are added beside these. */
export const INDEXABLE_WORKSPACE_PAGES = [
  HOME_PAGE,
  DEALS_PAGE,
  RESEARCH_PAGE,
  METHODS_PAGE,
  INTELLIGENCE_PAGE,
  CONSUMER_PAGE,
  PAYER_OPS_PAGE,
] as const;

/** Dossier copy, plus the recorded review status so the snippet does not read as finished. */
export function biotheranosticsPageInput(): PublicPageMetadataInput {
  return {
    title: BIOTHERANOSTICS_DOSSIER.title,
    socialTitle: BIOTHERANOSTICS_DOSSIER.title,
    description:
      `${BIOTHERANOSTICS_DOSSIER.description} ${BIOTHERANOSTICS_DOSSIER.reviewStatus}.`,
    path: BIOTHERANOSTICS_DOSSIER_PATH,
    openGraphType: "article",
  };
}

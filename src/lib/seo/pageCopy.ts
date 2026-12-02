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

export const SITE_DESCRIPTION =
  "Public-source research workspace for healthcare evidence, financing, and strategic outcomes. The women's-health acquisition file is curated, not a market census, forecast, or investment recommendation.";

export const HOME_PAGE: PublicPageMetadataInput = {
  title: "Lacuna · Women's health acquisition research",
  socialTitle: "Women's health acquisition research",
  description: SITE_DESCRIPTION,
  path: "/",
};

export const DEALS_PAGE: PublicPageMetadataInput = {
  title: "Lacuna · Deals",
  socialTitle: "Deals",
  description:
    "Medicine and biotech acquisitions from the curated public dataset: therapeutics, diagnostics, medtech, and clinical women's health. Descriptive analytics only. Not a complete market census or a forecast.",
  path: "/deals",
};

export const RESEARCH_PAGE: PublicPageMetadataInput = {
  title: "Lacuna · Research",
  socialTitle: "Research",
  description:
    "Clinical trials, registry fields, genomics, health equity, and cited HLTH Foundation patient-empowerment baselines. Heuristics stay on this page and do not feed deal economics. Not a forecast or an investment recommendation.",
  path: "/research",
};

export const METHODS_PAGE: PublicPageMetadataInput = {
  title: "Lacuna · Methods",
  socialTitle: "Methods",
  description:
    "Record-quality grades, observed sector composition, and announcement timing from the curated public-source acquisition dataset. Not a market census.",
  path: "/methods",
};

export const METHODS_EVALS_PAGE: PublicPageMetadataInput = {
  title: "Lacuna · Model output checks",
  socialTitle: "Model output checks",
  description:
    "Offline similarity and judge bands for Lacuna answers, plus in-process traces for human spot-checks.",
  path: "/methods/evals",
};

export const INTELLIGENCE_PAGE: PublicPageMetadataInput = {
  title: "Lacuna · Intelligence",
  socialTitle: "Intelligence",
  description:
    "Reimbursement context, historical acquirer-profile overlap, and dataset export. Overlap indexes are descriptive heuristics, not an acquisition forecast or an investment recommendation.",
  path: "/intelligence",
};

export const CONSUMER_PAGE: PublicPageMetadataInput = {
  title: "Lacuna · Consumer health",
  socialTitle: "Consumer health",
  description:
    "Wearables, wellness apps, and consumer digital-health acquisitions. A separate curated track from medicine and biotech, not a complete market census.",
  path: "/consumer",
};

export const PAYER_OPS_PAGE: PublicPageMetadataInput = {
  title: "Lacuna · Payer operations",
  socialTitle: "Payer operations",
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
    title: `${BIOTHERANOSTICS_DOSSIER.title} · Lacuna`,
    socialTitle: BIOTHERANOSTICS_DOSSIER.title,
    description:
      `${BIOTHERANOSTICS_DOSSIER.description} ${BIOTHERANOSTICS_DOSSIER.reviewStatus}.`,
    path: BIOTHERANOSTICS_DOSSIER_PATH,
    openGraphType: "article",
  };
}

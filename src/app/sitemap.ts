import type { MetadataRoute } from "next";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { INDEXABLE_WORKSPACE_PAGES } from "@/lib/seo/pageCopy";
import { absoluteUrl } from "@/lib/seo/siteUrl";
import {
  BIOTHERANOSTICS_DOSSIER,
  BIOTHERANOSTICS_DOSSIER_PATH,
} from "@/lib/research/biotheranosticsDossier";

export const revalidate = 86_400;

/**
 * Indexable URLs only: workspace roots, every bundled verified dossier, and
 * the Biotheranostics evidence page.
 * Noindex prototypes, staging, API routes, and `/methods/evals` stay out.
 * `/methods/evals` remains a public page linked from Methods. It is not a
 * workspace root, so it is not listed here.
 *
 * `lastModified` is the recorded dataset publication date, or the dossier
 * check date. It is not the clock time when this file is generated.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const dataset = getStaticVerifiedDataset();
  const datasetUpdated = dataset.provenance.lastUpdated;
  const entries: MetadataRoute.Sitemap = INDEXABLE_WORKSPACE_PAGES.map((
    page,
  ) => ({
    url: absoluteUrl(page.path),
    lastModified: datasetUpdated,
    changeFrequency: "weekly",
    priority: page.path === "/" ? 1 : 0.8,
  }));

  for (const deal of dataset.acquisitions) {
    entries.push({
      url: absoluteUrl(`/deals/${deal.id}`),
      lastModified: datasetUpdated,
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }

  entries.push({
    url: absoluteUrl(BIOTHERANOSTICS_DOSSIER_PATH),
    lastModified: BIOTHERANOSTICS_DOSSIER.checkedAt,
    changeFrequency: "monthly",
    priority: 0.7,
  });
  return entries;
}

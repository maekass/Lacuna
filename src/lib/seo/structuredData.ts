import type { DatasetScope } from "@/lib/data/medBiotechFilters";
import { pluralize } from "@/lib/data/datasetCoverage";
import type { PublicDatasetCensus } from "@/lib/data/publicDatasetCensus";
import { dealMetadataTitle } from "@/lib/deals/dealDossierCopy";
import type { DealDetail } from "@/lib/deals/dealTypes";
import {
  BIOTHERANOSTICS_DOSSIER,
  BIOTHERANOSTICS_DOSSIER_PATH,
} from "@/lib/research/biotheranosticsDossier";
import {
  SITE_ATTRIBUTION,
  SITE_AUTHOR_NAME,
  SITE_BRAND,
  SITE_DESCRIPTION,
  SITE_FULL_NAME,
} from "@/lib/site";
import { CONSUMER_PAGE, DEALS_PAGE } from "./pageCopy";
import { describeVerifiedDeal, explicitCitationUrl } from "./publicMetadata";
import {
  absoluteUrl,
  GITHUB_REPOSITORY_URL,
  SITE_ORIGIN,
  SOURCE_LICENSE_URL,
} from "./siteUrl";

/** Stable ids so a page can point at the root graph instead of repeating it. */
export const ORGANIZATION_ID = `${SITE_ORIGIN}/#organization`;
export const WEBSITE_ID = `${SITE_ORIGIN}/#website`;
export const WEB_APP_ID = `${SITE_ORIGIN}/#webapp`;
export const AUTHOR_ID = `${SITE_ORIGIN}/#author`;

/**
 * JSON-LD text for a script tag.
 * Replaces `<` so a source string cannot close the script element, and
 * replaces line separators that are legal in JSON but not in a script.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Independent author of the research platform. */
function author(): Record<string, unknown> {
  return {
    "@type": "Person",
    "@id": AUTHOR_ID,
    name: SITE_AUTHOR_NAME,
  };
}

/**
 * The public project, not a legal person.
 * The license file's "Your Legal Name" placeholder is not copied here.
 */
function organization(): Record<string, unknown> {
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE_BRAND,
    alternateName: SITE_FULL_NAME,
    url: SITE_ORIGIN,
    sameAs: GITHUB_REPOSITORY_URL,
    founder: { "@id": AUTHOR_ID },
  };
}

function website(): Record<string, unknown> {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_BRAND,
    alternateName: SITE_FULL_NAME,
    url: SITE_ORIGIN,
    description: SITE_DESCRIPTION,
    publisher: { "@id": ORGANIZATION_ID },
    author: { "@id": AUTHOR_ID },
    creator: { "@id": AUTHOR_ID },
  };
}

/**
 * Site graph for the root layout.
 * The application is free to open. `license` is the software license, not a
 * license for the cited filings or the curated records.
 */
export function buildSiteJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": [
      author(),
      organization(),
      website(),
      {
        "@type": "WebApplication",
        "@id": WEB_APP_ID,
        name: SITE_BRAND,
        alternateName: SITE_FULL_NAME,
        url: SITE_ORIGIN,
        description: `${SITE_DESCRIPTION} ${SITE_ATTRIBUTION}`,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web",
        isAccessibleForFree: true,
        creator: { "@id": AUTHOR_ID },
        author: { "@id": AUTHOR_ID },
        publisher: { "@id": ORGANIZATION_ID },
        license: SOURCE_LICENSE_URL,
        about: [
          { "@type": "Thing", name: "Women's health acquisitions" },
          { "@type": "Thing", name: "Healthcare evidence" },
          { "@type": "Thing", name: "Clinical trials" },
          { "@type": "Thing", name: "Health equity" },
        ],
      },
    ],
  };
}

function population(
  census: PublicDatasetCensus,
  scope: DatasetScope,
): PublicDatasetCensus["medBiotech"] {
  return scope === "med_biotech" ? census.medBiotech : census.consumerHealth;
}

/**
 * Collection page for one workspace partition.
 * Counts come from the census. The curated total is named so the workspace
 * figure is not read as the whole file or the whole market.
 */
export function buildWorkspaceCollectionJsonLd(
  census: PublicDatasetCensus,
  scope: DatasetScope,
  path: string,
): Record<string, unknown> {
  const current = population(census, scope);
  const other = population(
    census,
    scope === "med_biotech" ? "consumer_health" : "med_biotech",
  );
  const unassigned = census.unassignedAcquisitionCount;
  const outside = unassigned > 0
    ? ` ${unassigned} verified ${pluralize(unassigned, "deal")} ${
      pluralize(unassigned, "has", "have")
    } a target outside both workspaces and ${
      pluralize(unassigned, "is", "are")
    } counted only in the curated total.`
    : "";
  const description =
    `${current.label} workspace: ${current.acquisitionCount} verified ${
      pluralize(current.acquisitionCount, "deal")
    } and ${current.companyCount} ${
      pluralize(current.companyCount, "company", "companies")
    }. The curated file has ${census.curated.acquisitionCount} verified ${
      pluralize(census.curated.acquisitionCount, "deal")
    }, including ${other.acquisitionCount} in the separate ${other.label} workspace.${outside} Not a complete market census or a forecast.`;

  const pageName = scope === "med_biotech"
    ? DEALS_PAGE.title
    : CONSUMER_PAGE.title;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: pageName,
    description,
    url: absoluteUrl(path),
    isPartOf: { "@id": WEBSITE_ID },
    mainEntity: {
      "@type": "Dataset",
      name: `${SITE_BRAND} ${current.label} acquisition records`,
      description,
      url: absoluteUrl(path),
      creator: { "@id": AUTHOR_ID },
      isAccessibleForFree: true,
      ...(census.lastUpdated ? { dateModified: census.lastUpdated } : {}),
    },
  };
}

/**
 * Article for one verified dossier, plus a breadcrumb.
 * The description repeats the recorded amount and its value note.
 * No monetary node is emitted. The target is a Thing because the catalog
 * does not record whether that row is a company or an asset bundle.
 */
export function buildDealJsonLd(
  deal: DealDetail,
  dateModified: string,
): Record<string, unknown> {
  const acq = deal.acquisition;
  const url = absoluteUrl(`/deals/${acq.id}`);
  const headline = dealMetadataTitle(deal);
  const citation = explicitCitationUrl(acq.source);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline,
        description: describeVerifiedDeal(deal),
        url,
        dateModified,
        isAccessibleForFree: true,
        author: { "@id": AUTHOR_ID },
        creator: { "@id": AUTHOR_ID },
        publisher: { "@id": ORGANIZATION_ID },
        isPartOf: { "@id": WEBSITE_ID },
        about: [
          { "@type": "Thing", name: acq.targetName },
          { "@type": "Organization", name: acq.acquirerName },
        ],
        ...(citation ? { citation } : {}),
        mainEntity: {
          "@type": "Event",
          name: `${acq.dealType}: ${acq.targetName} and ${acq.acquirerName}`,
          startDate: acq.announcedDate,
          ...(acq.closedDate ? { endDate: acq.closedDate } : {}),
          description:
            "Announcement date recorded in the curated public dataset.",
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: SITE_BRAND,
            item: absoluteUrl("/"),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Deals",
            item: absoluteUrl("/deals"),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: headline,
            item: url,
          },
        ],
      },
    ],
  };
}

/** Article for the Biotheranostics dossier, including its recorded review status. */
export function buildBiotheranosticsJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: BIOTHERANOSTICS_DOSSIER.title,
    description:
      `${BIOTHERANOSTICS_DOSSIER.description} ${BIOTHERANOSTICS_DOSSIER.reviewStatus}.`,
    url: absoluteUrl(BIOTHERANOSTICS_DOSSIER_PATH),
    dateModified: BIOTHERANOSTICS_DOSSIER.checkedAt,
    creativeWorkStatus: BIOTHERANOSTICS_DOSSIER.reviewStatus,
    isAccessibleForFree: true,
    author: { "@id": AUTHOR_ID },
    creator: { "@id": AUTHOR_ID },
    publisher: { "@id": ORGANIZATION_ID },
    isPartOf: { "@id": WEBSITE_ID },
  };
}

import type { Metadata } from "next";
import { dealMetadataTitle } from "@/lib/deals/dealDossierCopy";
import type { DealDetail } from "@/lib/deals/dealTypes";
import { SITE_BRAND } from "@/lib/site";
import { SHARED_SOCIAL_IMAGE } from "./socialCards";
import { absoluteUrl } from "./siteUrl";

/**
 * Robots policy for research prototypes and review routes.
 * Replaces the root policy entirely, including the Googlebot block.
 */
export const NOINDEX_ROBOTS: Metadata["robots"] = {
  index: false,
  follow: false,
  googleBot: {
    index: false,
    follow: false,
  },
};

export interface PublicPageMetadataInput {
  /**
   * Document title without a brand suffix.
   * The root layout template appends " | Lacuna" to this string, and Next
   * applies that same template to Open Graph and Twitter titles.
   */
  title: string;
  /** Social title without a brand suffix. Defaults to `title`. */
  socialTitle?: string;
  description: string;
  /** App path used as the canonical URL, such as `/deals`. */
  path: string;
  openGraphType?: "website" | "article";
  /**
   * When true, the title already includes the brand and must ignore
   * `title.template`. Used by the homepage.
   */
  absoluteTitle?: boolean;
}

/**
 * Metadata for one indexable public page.
 * Sets the canonical path and replaces the root social card, which otherwise
 * stays on the homepage title for every route that omits `openGraph`.
 * Leaves `images` unset so the segment's `opengraph-image` file stays the
 * preview. Setting `images` here would replace that file.
 */
export function publicPageMetadata(
  input: PublicPageMetadataInput,
): Metadata {
  const socialTitle = input.socialTitle ?? input.title;
  const url = absoluteUrl(input.path);
  const documentTitle = input.absoluteTitle
    ? { absolute: input.title }
    : input.title;
  const resolvedSocialTitle = input.absoluteTitle
    ? { absolute: socialTitle }
    : socialTitle;
  return {
    title: documentTitle,
    description: input.description,
    alternates: { canonical: url },
    openGraph: {
      title: resolvedSocialTitle,
      description: input.description,
      url,
      siteName: SITE_BRAND,
      type: input.openGraphType ?? "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: resolvedSocialTitle,
      description: input.description,
    },
  };
}

/**
 * Sentence for the stored consideration.
 * A number is a recorded amount. The value note, when present, is the
 * qualification — including estimates and contingent terms. Absence of a
 * number is not described as an official "undisclosed" statement.
 */
function recordedAmountPhrase(
  dealValue: number | undefined,
  dealValueNote: string | undefined,
): string {
  const note = dealValueNote?.trim();
  const qualification = note
    ? (/[.!?]$/.test(note) ? note : `${note}.`)
    : "The row does not say what that amount includes.";
  if (typeof dealValue === "number") {
    return ` Recorded amount $${dealValue}M. ${qualification}`;
  }
  if (note) return ` ${qualification}`;
  return " No numeric amount is recorded.";
}

/**
 * Search and social description for one verified acquisition.
 * Uses the recorded parties, type, date, sector, amount, and value note.
 * Omits strategic rationale, premiums, and prior valuations.
 */
export function describeVerifiedDeal(deal: DealDetail): string {
  const acq = deal.acquisition;
  const value = recordedAmountPhrase(acq.dealValue, acq.dealValueNote);
  const sector = deal.target.sector.trim();
  const sectorBit = sector.length > 0 ? ` Recorded sector: ${sector}.` : "";
  return `Curated public-source ${acq.dealType}: ${acq.targetName} → ${acq.acquirerName}, announced ${acq.announcedDate}.${value}${sectorBit} Not a forecast or an investment recommendation.`;
}

/**
 * Metadata for a route that should not be indexed.
 * Supplies a full social card so setting `robots` does not leave the
 * homepage Open Graph title in place. These routes have no image file, so
 * the card points at the shared PNG. Omitting `images` would drop the
 * parent preview when this object replaces it.
 */
export function noindexPageMetadata(input: {
  title: string;
  description: string;
  /** App path for a self-referencing canonical, when the page has one. */
  path?: string;
}): Metadata {
  const url = input.path ? absoluteUrl(input.path) : undefined;
  return {
    title: input.title,
    description: input.description,
    ...(url ? { alternates: { canonical: url } } : {}),
    robots: NOINDEX_ROBOTS,
    openGraph: {
      title: input.title,
      description: input.description,
      ...(url ? { url } : {}),
      siteName: SITE_BRAND,
      type: "website",
      locale: "en_US",
      images: [SHARED_SOCIAL_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [SHARED_SOCIAL_IMAGE],
    },
  };
}

/** Metadata for a verified deal dossier. Unknown ids stay out of the index. */
export function dealPageMetadata(deal: DealDetail | null): Metadata {
  if (!deal) {
    return noindexPageMetadata({
      title: "Deal not found",
      description: "No verified acquisition is recorded at this address.",
    });
  }
  const headline = dealMetadataTitle(deal);
  return publicPageMetadata({
    title: headline,
    socialTitle: headline,
    description: describeVerifiedDeal(deal),
    path: `/deals/${deal.acquisition.id}`,
    openGraphType: "article",
  });
}

/**
 * First http(s) URL already written in a source string.
 * Does not invent a URL from a bare host or a filing title.
 */
export function explicitCitationUrl(source: string): string | undefined {
  const match = source.match(/https?:\/\/[^\s)]+/i);
  if (!match) return undefined;
  try {
    const url = new URL(match[0].replace(/[.,;]+$/, ""));
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return undefined;
    }
    return url.toString();
  } catch {
    return undefined;
  }
}

import type { Metadata } from "next";
import type { DealDetail } from "@/lib/deals/dealTypes";
import { BASIS_NOT_RECORDED } from "@/lib/data/valueBasisLabel";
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
  /** Document title, including the Lacuna suffix when the page should show it. */
  title: string;
  /** Shorter title for Open Graph and Twitter. Defaults to `title`. */
  socialTitle?: string;
  description: string;
  /** App path used as the canonical URL, such as `/deals`. */
  path: string;
  openGraphType?: "website" | "article";
}

/**
 * Metadata for one indexable public page.
 * Sets the canonical path and replaces the root social card, which otherwise
 * stays on the homepage title for every route that omits `openGraph`.
 */
export function publicPageMetadata(
  input: PublicPageMetadataInput,
): Metadata {
  const socialTitle = input.socialTitle ?? input.title;
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: input.path },
    openGraph: {
      title: socialTitle,
      description: input.description,
      url: absoluteUrl(input.path),
      siteName: "Lacuna",
      type: input.openGraphType ?? "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: input.description,
    },
  };
}

/**
 * Search and social description for one verified acquisition.
 * Uses the recorded parties, type, date, sector, and disclosed price only.
 * Omits strategic rationale, premiums, and prior valuations.
 */
export function describeVerifiedDeal(deal: DealDetail): string {
  const acq = deal.acquisition;
  const value = typeof acq.dealValue === "number"
    ? ` $${acq.dealValue}M disclosed. ${BASIS_NOT_RECORDED}.`
    : " Value undisclosed.";
  const sector = deal.target.sector.trim();
  const sectorBit = sector.length > 0 ? ` Recorded sector: ${sector}.` : "";
  return `Curated public-source ${acq.dealType}: ${acq.targetName} → ${acq.acquirerName}, announced ${acq.announcedDate}.${value}${sectorBit} Not a forecast or an investment recommendation.`;
}

/** Metadata for a verified deal dossier. Unknown ids stay out of the index. */
export function dealPageMetadata(deal: DealDetail | null): Metadata {
  if (!deal) {
    return {
      title: "Deal not found · Lacuna",
      robots: NOINDEX_ROBOTS,
    };
  }
  const headline =
    `${deal.acquisition.targetName} → ${deal.acquisition.acquirerName}`;
  return publicPageMetadata({
    title: `${headline} · Lacuna`,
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

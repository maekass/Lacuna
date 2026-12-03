import type { MetadataRoute } from "next";
import { absoluteUrl, SITE_ORIGIN } from "@/lib/seo/siteUrl";

export const revalidate = 86_400;

/**
 * Fetch public HTML, including noindex prototypes and staging dossiers, so
 * those robots tags can be read. A disallow would hide the tag. `/api/` is
 * not an HTML document, so it stays out of the crawl. Sitemap omission is
 * not a noindex.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
    host: SITE_ORIGIN,
  };
}

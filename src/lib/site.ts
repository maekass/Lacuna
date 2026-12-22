/**
 * Public naming for search engines, social cards, and the web manifest.
 * Import these strings instead of repeating the brand in metadata.
 */

/** Short public brand. */
export const SITE_BRAND = "Lacuna";

/** Full public name. */
export const SITE_FULL_NAME = "Lacuna: Women's Health M&A Intelligence";

/** Homepage document title. Already includes the brand; do not template it. */
export const HOME_TITLE = "Lacuna | Women's Health M&A and Clinical Diligence";

/** Homepage H1. */
export const HOME_H1 = "Women's Health M&A Intelligence";

/** Applied to child document titles and to Open Graph and Twitter titles. */
export const TITLE_TEMPLATE = "%s | Lacuna";

/** Independent-author line for structured data and public copy. */
export const SITE_ATTRIBUTION =
  "An independently developed research platform by Mae Kass.";

/** Person named as author and creator. */
export const SITE_AUTHOR_NAME = "Mae Kass";

/**
 * Default production origin.
 * Canonicals follow `SITE_ORIGIN`, which stays on this host unless a
 * supported alternate origin is configured.
 */
export const CANONICAL_BASE_URL = "https://lacuna-maekass.vercel.app";

export const SITE_DESCRIPTION =
  "Connect public clinical, regulatory, financing, and transaction evidence for healthcare investment research, starting with women's health. The women's-health acquisition file is curated, not a market census, forecast, or investment recommendation.";

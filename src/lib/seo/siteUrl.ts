import { CANONICAL_BASE_URL } from "@/lib/site";

/**
 * Hosts that may publish this app.
 * The default stays the current demo. A deploy on intel.kass.fund sets
 * NEXT_PUBLIC_SITE_URL to that origin so canonicals and social URLs follow it.
 * Other hosts are ignored so a stray env value cannot retarget the site.
 */
export const SUPPORTED_SITE_ORIGINS = [
  CANONICAL_BASE_URL,
  "https://intel.kass.fund",
] as const;

const DEFAULT_SITE_ORIGIN = CANONICAL_BASE_URL;

/**
 * Pick a supported origin. A trailing slash is ignored.
 * An empty or unknown value uses the default demo origin.
 */
export function resolveSiteOrigin(configured?: string | null): string {
  const trimmed = configured?.trim().replace(/\/$/, "") ?? "";
  if (
    (SUPPORTED_SITE_ORIGINS as readonly string[]).includes(trimmed)
  ) {
    return trimmed;
  }
  return DEFAULT_SITE_ORIGIN;
}

/**
 * Production origin for the Lacuna application.
 * Canonicals, sitemap entries, robots references, structured data, and
 * absolute social URLs use this host. The brand site stays separate.
 */
export const SITE_ORIGIN = resolveSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL);

/** Public source repository. This is the project, not a corporate entity. */
export const GITHUB_REPOSITORY_URL = "https://github.com/maekass/Lacuna";

/** Software license for the application. Not a license for third-party data. */
export const SOURCE_LICENSE_URL = `${GITHUB_REPOSITORY_URL}/blob/main/LICENSE`;

/**
 * `metadataBase` for the root layout.
 * Relative metadata paths, including file-based social images, resolve here.
 */
export function siteMetadataBase(): URL {
  return new URL(SITE_ORIGIN);
}

/**
 * Absolute URL for an application path on `SITE_ORIGIN`.
 * `path` is an app route such as `/deals` or `/`.
 * The homepage is the origin with no trailing slash. Next emits that form
 * when `trailingSlash` is off and the metadata path is `/`.
 */
export function absoluteUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized === "/") return SITE_ORIGIN;
  return new URL(normalized, SITE_ORIGIN).href;
}

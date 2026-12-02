/** Production origin used for canonical URLs, sitemap, and robots.txt. */
export const SITE_ORIGIN = "https://lacuna-maekass.vercel.app";

/** Public source repository. This is the project, not a corporate entity. */
export const GITHUB_REPOSITORY_URL = "https://github.com/maekass/Lacuna";

/** Software license for the application. Not a license for third-party data. */
export const SOURCE_LICENSE_URL = `${GITHUB_REPOSITORY_URL}/blob/main/LICENSE`;

/**
 * Absolute URL for a site path.
 * `path` is an app route such as `/deals` or `/`.
 */
export function absoluteUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalized, SITE_ORIGIN).href;
}

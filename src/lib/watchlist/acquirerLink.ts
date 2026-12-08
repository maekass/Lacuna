/** Query key the Deals directory reads. Match is exact, not a substring. */
export const DEALS_ACQUIRER_PARAM = "acquirer";

/**
 * Link to the verified transaction list for one acquirer.
 * Returns null unless `name` is character-for-character equal to a verified acquirer name.
 */
export function dealsHrefForExactAcquirer(
  name: string,
  v11AcquirerNames: readonly string[],
): string | null {
  if (!v11AcquirerNames.some((row) => row === name)) return null;
  const params = new URLSearchParams();
  params.set(DEALS_ACQUIRER_PARAM, name);
  return `/deals?${params.toString()}#verified-transactions`;
}

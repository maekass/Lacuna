/**
 * Keyword match on a verified company name and description.
 * A missing description is an empty string. Sector is not read.
 */

/** Pediatric, newborn, infant, adolescent, and child keywords. */
export const PEDIATRIC_BRIDGE_PATTERN =
  /\b(?:pa?ediatrics?|newborns?|neonat\w*|infants?|adolescen\w*|child(?:ren|hood)?)\b/i;

/** Label for a pattern hit. This is a keyword match. */
export const PEDIATRIC_BRIDGE_MATCH_LABEL = "Keyword match";

export interface PediatricBridgeCompanyRef {
  readonly name: string;
  readonly description?: string;
}

/**
 * Text the keyword pattern reads: the company name, then the description
 * or an empty string when description is missing.
 */
export function pediatricBridgeHaystack(
  company: PediatricBridgeCompanyRef,
): string {
  return `${company.name} ${company.description ?? ""}`;
}

/** True when the company name or description matches the pediatric keyword pattern. */
export function isPediatricBridgeCompany(
  company: PediatricBridgeCompanyRef,
): boolean {
  return PEDIATRIC_BRIDGE_PATTERN.test(pediatricBridgeHaystack(company));
}

/** Companies whose name or description matches. Sector is ignored. */
export function filterPediatricBridgeCompanies<
  T extends PediatricBridgeCompanyRef,
>(companies: readonly T[]): T[] {
  return companies.filter((company) => isPediatricBridgeCompany(company));
}

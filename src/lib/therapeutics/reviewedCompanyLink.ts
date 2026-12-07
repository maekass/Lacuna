/**
 * A therapeutics organization may be treated as a verified company on a deal
 * surface only when a reviewer recorded that identity. Shared disease or
 * sponsor wording is not this relationship. The committed list is empty.
 */

export interface ReviewedOrganizationCompanyLink {
  readonly organizationId: string;
  readonly companyId: string;
  readonly reason: string;
}

export const REVIEWED_ORGANIZATION_COMPANY_LINKS:
  readonly ReviewedOrganizationCompanyLink[] = [];

/**
 * Verified company id for an organization, or null when no reviewed reason
 * is on file. A blank reason does not count.
 */
export function verifiedCompanyIdForOrganization(
  organizationId: string,
  links: readonly ReviewedOrganizationCompanyLink[] =
    REVIEWED_ORGANIZATION_COMPANY_LINKS,
): string | null {
  const link = links.find((row) =>
    row.organizationId === organizationId &&
    row.companyId.trim().length > 0 &&
    row.reason.trim().length > 0
  );
  return link?.companyId ?? null;
}

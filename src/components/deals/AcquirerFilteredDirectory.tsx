"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import VerifiedDealDirectory from "@/components/deals/VerifiedDealDirectory";
import {
  dealMatchesAcquirerQuery,
  type VerifiedDealLink,
} from "@/lib/deals/verifiedDealLinks";
import { DEALS_ACQUIRER_PARAM } from "@/lib/watchlist/acquirerLink";

interface AcquirerFilteredDirectoryProps {
  links: readonly VerifiedDealLink[];
  heading: string;
  summary: string;
  id?: string;
}

/**
 * Narrows the verified transaction list when `?acquirer=` is an exact name.
 * With no param, every link stays on the page.
 */
export default function AcquirerFilteredDirectory({
  links,
  heading,
  summary,
  id,
}: AcquirerFilteredDirectoryProps) {
  const acquirer = useSearchParams().get(DEALS_ACQUIRER_PARAM);
  const visible = acquirer
    ? links.filter((link) => dealMatchesAcquirerQuery(link, acquirer))
    : links;
  const filteredSummary = acquirer
    ? `Verified transactions whose acquirer name is exactly “${acquirer}”. The curated-file census is unchanged.`
    : summary;

  return (
    <>
      {acquirer
        ? (
          <p className="mb-3 text-sm text-lacuna-blue">
            <Link
              href="/deals#verified-transactions"
              className="font-medium text-lacuna-plum underline underline-offset-2"
            >
              Show every verified transaction
            </Link>
          </p>
        )
        : null}
      <VerifiedDealDirectory
        heading={heading}
        summary={filteredSummary}
        id={id}
        links={visible}
        emptyMessage={acquirer
          ? "No verified transaction in this workspace uses that exact acquirer name."
          : undefined}
      />
    </>
  );
}

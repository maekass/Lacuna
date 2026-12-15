"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import DealDirectoryBrowser from "@/components/deals/DealDirectoryBrowser";
import {
  dealMatchesAcquirerQuery,
  type VerifiedDealLink,
} from "@/lib/deals/verifiedDealLinks";
import { acquirerOptions } from "@/lib/deals/filterDealLinks";
import { DEALS_ACQUIRER_PARAM } from "@/lib/watchlist/acquirerLink";

interface AcquirerFilteredDirectoryProps {
  links: readonly VerifiedDealLink[];
  heading: string;
  summary: string;
  id?: string;
}

function listHref(
  pathname: string,
  search: string,
  anchor: string,
  acquirer: string,
): string {
  const params = new URLSearchParams(search);
  if (acquirer) params.set(DEALS_ACQUIRER_PARAM, acquirer);
  else params.delete(DEALS_ACQUIRER_PARAM);
  const qs = params.toString();
  return `${pathname}${qs ? `?${qs}` : ""}#${anchor}`;
}

/**
 * Narrows the verified transaction list when `?acquirer=` is an exact name.
 * With no param, every link stays on the page. Text search then runs on
 * whatever remains.
 */
export default function AcquirerFilteredDirectory({
  links,
  heading,
  summary,
  id = "verified-transactions",
}: AcquirerFilteredDirectoryProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  const search = params.toString();
  const router = useRouter();
  const acquirer = params.get(DEALS_ACQUIRER_PARAM);
  const visible = acquirer
    ? links.filter((link) => dealMatchesAcquirerQuery(link, acquirer))
    : links;
  const options = acquirerOptions(links);
  const selectedAcquirer = options.some((option) => option.name === acquirer)
    ? acquirer ?? ""
    : "";
  const filteredSummary = acquirer
    ? `Verified transactions whose acquirer name is exactly “${acquirer}”. The curated-file census is unchanged.`
    : summary;

  function chooseAcquirer(name: string) {
    router.push(listHref(pathname, search, id, name));
  }

  return (
    <>
      {acquirer
        ? (
          <p className="mb-3 text-sm text-lacuna-blue">
            Exact acquirer name “{acquirer}”.{" "}
            <Link
              href={listHref(pathname, search, id, "")}
              className="font-medium text-lacuna-plum underline underline-offset-2"
            >
              Show every verified transaction
            </Link>
          </p>
        )
        : null}
      {options.length > 0
        ? (
          <div className="mb-4 max-w-md">
            <label
              htmlFor={`${id}-acquirer`}
              className="block text-xs font-medium text-lacuna-plum"
            >
              Acquirer
            </label>
            <select
              id={`${id}-acquirer`}
              value={selectedAcquirer}
              onChange={(event) => chooseAcquirer(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-lacuna-plum"
            >
              <option value="">Every acquirer in this list</option>
              {options.map((option) => (
                <option key={option.name} value={option.name}>
                  {option.name} ({option.count})
                </option>
              ))}
            </select>
          </div>
        )
        : null}
      <DealDirectoryBrowser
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

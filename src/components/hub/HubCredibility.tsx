"use client";

import { useMemo } from "react";
import Link from "next/link";
import DatasetCoverageFootnote from "@/components/DatasetCoverageFootnote";
import type { DatasetChangelog } from "@/lib/data/datasetCoverage";
import {
  activityPopulationLabel,
  formatWorkspacePopulationLine,
} from "@/lib/data/publicDatasetCensus";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import { FEATURED_DEAL_ID } from "@/lib/deals/dealTypes";
import {
  anchorYearFromLastUpdated,
  formatCuratedSectorActivity,
  getDealVelocityTopSector,
} from "@/lib/fairness/headlineStat";

/** Curated-file count plus the active workspace, from one census. */
export function HubDatasetNote(
  { changelog }: { changelog: DatasetChangelog },
) {
  const { census, activeScope } = useVerifiedDataset();
  const scopeLine = census &&
      (activeScope === "med_biotech" || activeScope === "consumer_health")
    ? formatWorkspacePopulationLine(census, activeScope)
    : null;

  return (
    <>
      <DatasetCoverageFootnote
        changelog={changelog}
        variant="compact"
        suffix={scopeLine ? `. ${scopeLine}` : ""}
      />
      <span className="mt-2 block">
        Descriptive counts on a curated public-source sample. Not live market
        coverage, not a filing feed, and not a HIPAA or GDPR certification. Not
        PitchBook and not investment advice.
      </span>
    </>
  );
}

/** Secondary paths. The featured transaction stays the primary action. */
export function HubSecondaryPaths() {
  return (
    <div>
      <h2 className="mb-3 text-xl font-semibold text-lacuna-plum">
        Other places to look
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/research#health-equity"
          className="group rounded-xl border border-lacuna-lavender/50 bg-white/90 p-5 shadow-sm transition-shadow hover:shadow-md"
        >
          <p className="lacuna-kicker text-[10px] text-lacuna-plum/70">
            Evidence &amp; equity
          </p>
          <p className="font-elegant mt-2 text-2xl text-lacuna-plum group-hover:text-lacuna-blue">
            Health equity lens
          </p>
          <p className="mt-1 text-sm text-lacuna-blue">
            Patient empowerment dimensions and policy context on public data.
          </p>
        </Link>
        <Link
          href="/methods#data-quality"
          className="group rounded-xl border border-lacuna-lavender/50 bg-white/90 p-5 shadow-sm transition-shadow hover:shadow-md"
        >
          <p className="lacuna-kicker text-[10px] text-lacuna-plum/70">
            How it&apos;s built
          </p>
          <p className="font-elegant mt-2 text-2xl text-lacuna-plum group-hover:text-lacuna-blue">
            Methods &amp; infrastructure
          </p>
          <p className="mt-1 text-sm text-lacuna-blue">
            Record quality, coverage, and observed deal timing.
          </p>
        </Link>
      </div>
    </div>
  );
}

/** Sector count for the rows on this page, labeled with that population. */
export function HubSectorActivity() {
  const {
    verifiedAcquisitions,
    verifiedCompanies,
    dataProvenance,
    activeScope,
  } = useVerifiedDataset();
  const activityPopulation = activityPopulationLabel(activeScope);
  const sectorActivity = useMemo(() => {
    const anchorYear = anchorYearFromLastUpdated(dataProvenance.lastUpdated);
    if (anchorYear === null) return null;
    const top = getDealVelocityTopSector(
      verifiedAcquisitions,
      verifiedCompanies,
      anchorYear,
    );
    return top ? formatCuratedSectorActivity(top, activityPopulation) : null;
  }, [
    activityPopulation,
    dataProvenance.lastUpdated,
    verifiedAcquisitions,
    verifiedCompanies,
  ]);

  if (sectorActivity === null) return null;

  return (
    <div className="mb-4 rounded-xl border border-lacuna-lavender/40 bg-lacuna-lavender/20 p-4">
      <p className="text-sm font-medium text-lacuna-plum">
        {activityPopulation}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-lacuna-blue">
        {sectorActivity}
      </p>
    </div>
  );
}

/** One primary path into the pinned, sourced demonstration deal. */
export function HubPrimaryCta() {
  const { verifiedAcquisitions } = useVerifiedDataset();
  const deal = verifiedAcquisitions.find((row) => row.id === FEATURED_DEAL_ID);
  const label = deal
    ? `Open the ${deal.acquirerName} acquisition of ${deal.targetName}`
    : "Open the featured verified transaction";
  const price = deal && typeof deal.dealValue === "number"
    ? "A disclosed price is on the record."
    : "Check the record for whether a price was disclosed.";
  const detail = deal
    ? `Announced ${deal.announcedDate}. ${price} Sources and limitations are on the deal page. This is one curated example, not a recommendation.`
    : "Sources and limitations are on the deal page. This is one curated example, not a recommendation.";

  return (
    <div className="mt-6">
      <Link
        href={`/deals/${FEATURED_DEAL_ID}`}
        className="inline-flex items-center rounded-lg bg-lacuna-plum px-4 py-2.5 text-sm font-medium text-white hover:bg-lacuna-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lacuna-plum"
      >
        {label}
      </Link>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-lacuna-blue">
        {detail}
      </p>
    </div>
  );
}

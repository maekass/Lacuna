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
        Public sources only. Descriptive research, not investment advice.{" "}
        <Link
          href="/methods#file-rules"
          className="underline underline-offset-2"
        >
          How a row gets into the file
        </Link>
        .
      </span>
    </>
  );
}

/** Sector count for the rows on this page, labeled with that population. */
export function HubSectorActivity({ plain = false }: { plain?: boolean }) {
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

  if (sectorActivity === null) {
    if (!plain) return null;
    return (
      <p className="text-sm leading-relaxed text-muted-foreground">
        Sector concentration appears when the file has a last-updated year and a
        leading sector.
      </p>
    );
  }

  if (plain) {
    return (
      <p className="text-sm leading-relaxed text-lacuna-blue">
        {sectorActivity}
      </p>
    );
  }

  return (
    <div className="mb-4 rounded-xl border border-border bg-lacuna-lavender/20 p-4">
      <p className="text-sm leading-relaxed text-lacuna-blue">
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
        className="inline-flex items-center rounded-xl bg-lacuna-plum px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-lacuna-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lacuna-plum"
      >
        {label}
      </Link>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-lacuna-blue">
        {detail}
      </p>
    </div>
  );
}

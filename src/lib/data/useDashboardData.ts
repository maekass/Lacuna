"use client";

import { useMemo } from "react";
import {
  computeHeadlineStats,
  headlineStatsToTiles,
} from "@/lib/data/computeHeadlineStats";
import { DATASET_SCOPE_LABELS } from "@/lib/data/medBiotechFilters";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";

/**
 * Shared derived dataset fields for workspace dashboard pages.
 */
export function useDashboardData() {
  const ctx = useVerifiedDataset();
  const {
    verifiedCompanies,
    verifiedAcquirers,
    verifiedAcquisitions,
    dataProvenance,
    getVerifiedNetworkNodes,
    getVerifiedNetworkLinks,
    getVerifiedDealsByYear,
    getVerifiedTotalDealValue,
  } = ctx;

  const networkNodes = getVerifiedNetworkNodes();
  const networkLinks = getVerifiedNetworkLinks();
  const dealsByYear = getVerifiedDealsByYear();
  const totalDealValue = getVerifiedTotalDealValue();

  const populationLabel = ctx.activeScope === "med_biotech" ||
      ctx.activeScope === "consumer_health"
    ? DATASET_SCOPE_LABELS[ctx.activeScope]
    : undefined;

  const headlineStats = useMemo(() => {
    const stats = computeHeadlineStats({
      companies: verifiedCompanies,
      acquirers: verifiedAcquirers,
      acquisitions: verifiedAcquisitions,
      provenance: dataProvenance,
    });
    return headlineStatsToTiles(stats, { populationLabel });
  }, [
    verifiedCompanies,
    verifiedAcquirers,
    verifiedAcquisitions,
    dataProvenance,
    populationLabel,
  ]);

  return {
    ...ctx,
    networkNodes,
    networkLinks,
    dealsByYear,
    totalDealValue,
    headlineStats,
  };
}

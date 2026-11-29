"use client";

import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";

/**
 * Shared derived dataset fields for workspace dashboard pages.
 */
export function useDashboardData() {
  const ctx = useVerifiedDataset();

  return {
    ...ctx,
    networkNodes: ctx.getVerifiedNetworkNodes(),
    networkLinks: ctx.getVerifiedNetworkLinks(),
    dealsByYear: ctx.getVerifiedDealsByYear(),
    totalDealValue: ctx.getVerifiedTotalDealValue(),
  };
}

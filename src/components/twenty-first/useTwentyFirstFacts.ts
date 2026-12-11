"use client";

import { useMemo } from "react";
import { DATASET_SCOPE_LABELS } from "@/lib/data/medBiotechFilters";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import {
  buildTwentyFirstFacts,
  type TwentyFirstFacts,
} from "@/lib/ui/twentyFirstFacts";

/** Workspace counts for the record-tool panels. */
export function useTwentyFirstFacts(): TwentyFirstFacts {
  const {
    verifiedCompanies,
    verifiedAcquirers,
    verifiedAcquisitions,
    dataProvenance,
    activeScope,
  } = useVerifiedDataset();
  const populationLabel = activeScope === "med_biotech" ||
      activeScope === "consumer_health"
    ? DATASET_SCOPE_LABELS[activeScope]
    : "Curated file";

  return useMemo(
    () =>
      buildTwentyFirstFacts({
        companies: verifiedCompanies,
        acquirers: verifiedAcquirers,
        acquisitions: verifiedAcquisitions,
        provenance: dataProvenance,
        populationLabel,
      }),
    [
      verifiedCompanies,
      verifiedAcquirers,
      verifiedAcquisitions,
      dataProvenance,
      populationLabel,
    ],
  );
}

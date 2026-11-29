"use client";

import { createContext, type ReactNode, useContext, useMemo } from "react";
import type { VerifiedDataset } from "@/lib/data/datasetTypes";
import {
  type ActiveDatasetScope,
  type PublicDatasetCensus,
} from "@/lib/data/publicDatasetCensus";
import {
  buildVerifiedDerivedData,
  type VerifiedDerivedData,
} from "@/lib/data/verifiedDataHelpers";

export interface VerifiedDatasetContextValue extends VerifiedDerivedData {
  /** Full-file census for the snapshot this view was scoped from. */
  census: PublicDatasetCensus | null;
  /** Which population `dataset` is. Null when the caller did not say. */
  activeScope: ActiveDatasetScope | null;
}

const VerifiedDatasetContext = createContext<
  VerifiedDatasetContextValue | null
>(null);

interface VerifiedDatasetProviderProps {
  dataset: VerifiedDataset;
  /**
   * Funding values the evidence ledger admits as ratio denominators, keyed by
   * company id. A catalog value that differs is not admitted; omitted means
   * none are admitted.
   */
  fundingDenominators?: Readonly<Record<string, number>>;
  /** Census of the unscoped snapshot. Omit only in stories and unit fixtures. */
  census?: PublicDatasetCensus | null;
  activeScope?: ActiveDatasetScope | null;
  children: ReactNode;
}

export function VerifiedDatasetProvider(
  {
    dataset,
    fundingDenominators,
    census = null,
    activeScope = null,
    children,
  }: VerifiedDatasetProviderProps,
) {
  const value = useMemo(
    () => ({
      ...buildVerifiedDerivedData(dataset, fundingDenominators),
      census,
      activeScope,
    }),
    [dataset, fundingDenominators, census, activeScope],
  );
  return (
    <VerifiedDatasetContext.Provider value={value}>
      {children}
    </VerifiedDatasetContext.Provider>
  );
}

/** Access verified companies, deals, and derived helpers (from server-provided dataset only). */
export function useVerifiedDataset(): VerifiedDatasetContextValue {
  const value = useContext(VerifiedDatasetContext);
  if (!value) {
    throw new Error(
      "useVerifiedDataset requires VerifiedDatasetProvider with a dataset prop",
    );
  }
  return value;
}

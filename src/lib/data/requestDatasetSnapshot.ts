import { cache } from "react";
import { getVerifiedDataset } from "./datasetProvider";
import {
  buildPublicDatasetCensus,
  type PublicDatasetCensus,
} from "./publicDatasetCensus";
import type { VerifiedDataset } from "./datasetTypes";

export interface RequestDatasetSnapshot {
  readonly full: VerifiedDataset;
  readonly census: PublicDatasetCensus;
}

/**
 * One verified snapshot for the current server render.
 * React's `cache` dedupes this for nested layouts and pages, so the header
 * and a workspace note are built from the same read. Unit tests do not run
 * inside that server cache; they check that the census matches its dataset.
 */
export const getRequestDatasetSnapshot = cache(
  async (): Promise<RequestDatasetSnapshot> => {
    const full = await getVerifiedDataset();
    return {
      full,
      census: buildPublicDatasetCensus(full),
    };
  },
);

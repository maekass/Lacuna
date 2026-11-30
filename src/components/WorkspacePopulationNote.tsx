"use client";

import { formatWorkspacePopulationLine } from "@/lib/data/publicDatasetCensus";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";

/**
 * Says which workspace the interactive charts use, and that the curated-file
 * count is a different population.
 */
export default function WorkspacePopulationNote() {
  const { census, activeScope } = useVerifiedDataset();
  if (
    !census ||
    (activeScope !== "med_biotech" && activeScope !== "consumer_health")
  ) {
    return null;
  }

  return (
    <p
      role="note"
      className="mt-2 text-xs leading-relaxed text-lacuna-blue/80"
    >
      {formatWorkspacePopulationLine(census, activeScope)}{" "}
      Interactive charts on this page use that workspace. Record-quality grades
      describe the full curated file.
    </p>
  );
}

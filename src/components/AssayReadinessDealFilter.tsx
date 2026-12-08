"use client";

import { type AssayStage, assayStagesInUse } from "@/lib/assayReadiness";

export type AssayDealFilterValue = AssayStage | "all";

interface AssayReadinessDealFilterProps {
  value: AssayDealFilterValue;
  onChange: (value: AssayDealFilterValue) => void;
}

function isAssayDealFilter(value: string): value is AssayDealFilterValue {
  return value === "all" ||
    assayStagesInUse().some((stage) => stage === value);
}

/**
 * Optional stage control for an existing deal list.
 * Options come from curated records. The default keeps every row in the sector.
 */
export default function AssayReadinessDealFilter({
  value,
  onChange,
}: AssayReadinessDealFilterProps) {
  const stages = assayStagesInUse();
  if (stages.length === 0) return null;

  return (
    <label className="mt-3 flex max-w-md flex-col gap-1 text-xs text-lacuna-blue">
      Assay readiness
      <select
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          if (isAssayDealFilter(next)) onChange(next);
        }}
        className="rounded-lg border border-lacuna-lavender/50 bg-white px-3 py-2 text-sm text-lacuna-plum"
      >
        <option value="all">All deals in this sector</option>
        {stages.map((stage) => (
          <option key={stage} value={stage}>
            {stage}
          </option>
        ))}
      </select>
    </label>
  );
}

"use client";

import Link from "next/link";
import CitedFindingCard from "@/components/ui/CitedFindingCard";
import type { DealEmpowermentContext } from "@/lib/deals/empowermentContextForDeal";
import { EMPOWERMENT_SOURCE_TIER_LABELS } from "@/lib/research/patientEmpowermentTaxonomy";

const SCOPE_LABELS = {
  high: "Curated survey mapping",
  limited: "Curated mapping · off-baseline sector",
  none: "No curated mapping",
} as const;

/** Deal-level HLTH 2022 rows — curated mappings and cited survey copy only. */
export default function DealEmpowermentContext({
  context,
}: {
  context: DealEmpowermentContext;
}) {
  if (!context.hasDirectMatch) {
    return (
      <div className="rounded-lg border border-dashed border-lacuna-lavender/40 bg-lacuna-surface-muted/40 px-4 py-3 text-xs text-lacuna-blue">
        <p className="font-medium text-lacuna-plum">
          Patient empowerment baseline (HLTH 2022)
        </p>
        <p className="mt-1 text-lacuna-blue/80">
          {SCOPE_LABELS[context.scopeAlignment]} — {context.targetName} (
          {context.sector}). {context.baselineNote}
        </p>
        <Link
          href="/research#patient-empowerment"
          className="mt-2 inline-block font-medium text-lacuna-plum underline underline-offset-2"
        >
          Research workspace (includes heuristic crosswalk) →
        </Link>
      </div>
    );
  }

  return (
    <CitedFindingCard
      title={`Empowerment context — ${context.targetName}`}
      badge={SCOPE_LABELS[context.scopeAlignment]}
      note={context.baselineNote}
      rows={context.matchedDimensions.slice(0, 4).map((match) => ({
        id: match.metricId,
        label: match.label,
        source: match.sourceTier
          ? EMPOWERMENT_SOURCE_TIER_LABELS[match.sourceTier]
          : undefined,
        value: match.citedValue,
        citation: "cited HLTH 2022",
        href: match.sourceUrl,
        hrefLabel: "Mapping source →",
      }))}
      footer={
        <>
          {context.comparableNames.length > 0
            ? (
              <p className="mt-2 text-lacuna-blue/70">
                Other curated mappings on these gaps:{" "}
                {context.comparableNames.slice(0, 4).join(", ")}
              </p>
            )
            : null}
          <Link
            href="/research#patient-empowerment"
            className="mt-2 inline-block font-medium text-lacuna-plum underline underline-offset-2"
          >
            Full cited gap matrix →
          </Link>
        </>
      }
    />
  );
}

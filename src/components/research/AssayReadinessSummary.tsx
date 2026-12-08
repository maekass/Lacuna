"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import {
  ASSAY_RECORD_MISSING,
  type AssayCoverageGroup,
  groupAssayDossiers,
} from "@/lib/assayReadiness";

function pillLabel(canonical: string, targetName: string): string {
  if (targetName.toLowerCase() === canonical.toLowerCase()) return canonical;
  if (/4kscore/i.test(targetName)) return `${canonical} · 4Kscore assets`;
  if (/outside ny/i.test(targetName)) {
    return `${canonical} · outside NY/NJ`;
  }
  return targetName;
}

function CoverageDetails(
  { groups }: { groups: readonly AssayCoverageGroup[] },
) {
  return (
    <div className="mt-3 space-y-3 border-t border-lacuna-lavender/30 pt-3">
      {groups.map((group) => (
        <article key={group.record.companySlugOrName}>
          <h4 className="text-sm font-medium text-lacuna-plum">
            {group.record.companySlugOrName}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-lacuna-blue">
            {group.record.stage}
            {" · "}
            {group.record.format}
          </p>
          <ul className="mt-1.5 space-y-1">
            {group.dossiers.map((dossier) => (
              <li key={dossier.dealId} className="text-xs">
                <Link
                  href={`/deals/${dossier.dealId}`}
                  className="font-medium text-lacuna-plum underline decoration-lacuna-lavender/70 underline-offset-2 hover:text-lacuna-blue"
                >
                  Open dossier
                </Link>
                <span className="text-lacuna-blue">
                  {" "}
                  — {dossier.targetName}
                </span>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

/**
 * Compact index of curated assay records on the research workspace.
 * Each pill opens the verified dossier that carries the full card.
 */
export default function AssayReadinessSummary() {
  const { verifiedAcquisitions } = useVerifiedDataset();
  const groups = useMemo(
    () =>
      groupAssayDossiers(
        verifiedAcquisitions.map((deal) => ({
          id: deal.id,
          targetName: deal.targetName,
        })),
      ),
    [verifiedAcquisitions],
  );
  const dossierCount = groups.reduce(
    (count, group) => count + group.dossiers.length,
    0,
  );

  return (
    <section
      id="assay-readiness"
      aria-label="Documented assay readiness"
      className="mb-6 rounded-xl border border-lacuna-lavender/40 bg-white/90 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold text-lacuna-plum">
          Documented assay readiness
        </h3>
        <span className="rounded-full border border-lacuna-lavender/50 bg-lacuna-lavender/15 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-lacuna-plum">
          {groups.length} {groups.length === 1 ? "company" : "companies"}
        </span>
      </div>
      <p className="mt-1 max-w-3xl text-xs leading-relaxed text-lacuna-blue">
        Curated public-record notes for tracked targets. Each link opens the
        dossier, where observed evidence, interpretation, and uncertainty stay
        in separate blocks. These notes stay out of deal economics.
      </p>

      {groups.length === 0
        ? (
          <p className="mt-3 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-950/90">
            {ASSAY_RECORD_MISSING}
          </p>
        )
        : (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              {groups.flatMap((group) =>
                group.dossiers.map((dossier) => (
                  <Link
                    key={dossier.dealId}
                    href={`/deals/${dossier.dealId}`}
                    className="inline-flex max-w-full items-center rounded-full border border-lacuna-lavender/50 px-3 py-1 text-xs font-medium text-lacuna-plum hover:bg-lacuna-lavender/20"
                  >
                    {pillLabel(
                      group.record.companySlugOrName,
                      dossier.targetName,
                    )}
                  </Link>
                ))
              )}
            </div>
            <details className="mt-3 rounded-lg border border-lacuna-lavender/30 bg-lacuna-lavender/10 px-3 py-2">
              <summary className="cursor-pointer text-xs font-medium text-lacuna-plum">
                Stage and format for {dossierCount}{" "}
                {dossierCount === 1 ? "dossier" : "dossiers"}
              </summary>
              <CoverageDetails groups={groups} />
            </details>
          </>
        )}
    </section>
  );
}

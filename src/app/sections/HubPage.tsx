"use client";

import Link from "next/link";
import { type ReactNode, useMemo } from "react";
import { Compass, Microscope, ShieldCheck, TrendingUp } from "lucide-react";
import Metric from "@/components/Metric";
import {
  HubDatasetNote,
  HubPrimaryCta,
  HubSectorActivity,
} from "@/components/hub/HubCredibility";
import MotionSection from "@/components/ui/MotionSection";
import StatTile from "@/components/ui/StatTile";
import type { DatasetChangelog } from "@/lib/data/datasetCoverage";
import { activityPopulationLabel } from "@/lib/data/publicDatasetCensus";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import { useDashboardData } from "@/lib/data/useDashboardData";

interface HubPageProps {
  changelog: DatasetChangelog;
  /** Server-rendered dossier links. Charts stay in their own sections. */
  dealDirectory?: ReactNode;
}

const RESEARCH_PATHS = [
  {
    verb: "Explore",
    href: "/deals",
    line: "Companies, sectors, and acquisitions.",
    icon: Compass,
  },
  {
    verb: "Investigate",
    href: "/research",
    line: "Clinical evidence and research.",
    icon: Microscope,
  },
  {
    verb: "Analyze",
    href: "/intelligence",
    line: "Market intelligence and payer operations.",
    icon: TrendingUp,
  },
  {
    verb: "Validate",
    href: "/methods",
    line: "Sources, methodology, and data quality.",
    icon: ShieldCheck,
  },
] as const;

const MAX_BAR_PX = 96;

function announcedYear(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})/.exec(value);
  const year = match ? Number(match[1]) : Number.NaN;
  return Number.isFinite(year) ? year : null;
}

export default function HubPage({ changelog, dealDirectory }: HubPageProps) {
  const { verifiedAcquisitions, activeScope } = useVerifiedDataset();
  const { verifiedAcquisitions } = useVerifiedDataset();
  const { headlineStats } = useDashboardData();
  const population = activityPopulationLabel(activeScope);

  const dealsByYear = useMemo(() => {
    const counts = new Map<number, number>();
    for (const deal of verifiedAcquisitions) {
      const year = announcedYear(deal.announcedDate);
      if (year === null) continue;
      counts.set(year, (counts.get(year) ?? 0) + 1);
    }
    const years = [...counts.keys()].sort((a, b) => a - b);
    const firstYear = years[0];
    const lastYear = years[years.length - 1];
    if (firstYear === undefined || lastYear === undefined) return null;

    const maxCount = Math.max(...counts.values());
    const rows: { year: number; count: number; barPx: number }[] = [];
    let datedCount = 0;
    for (let year = firstYear; year <= lastYear; year += 1) {
      const count = counts.get(year) ?? 0;
      datedCount += count;
      rows.push({
        year,
        count,
        barPx: count === 0
          ? 2
          : Math.max(4, Math.round((count / maxCount) * MAX_BAR_PX)),
      });
    }
    const range = `${firstYear} to ${lastYear}`;
    return { rows, range, datedCount };
  }, [verifiedAcquisitions]);

  const dealsByYear = useMemo(() => {
    const counts = new Map<number, number>();
    for (const deal of verifiedAcquisitions) {
      const year = announcedYear(deal.announcedDate);
      if (year === null) continue;
      counts.set(year, (counts.get(year) ?? 0) + 1);
    }
    const years = [...counts.keys()].sort((a, b) => a - b);
    const firstYear = years[0];
    const lastYear = years[years.length - 1];
    if (firstYear === undefined || lastYear === undefined) return null;

    const maxCount = Math.max(...counts.values());
    const rows: { year: number; count: number; barPx: number }[] = [];
    let datedCount = 0;
    for (let year = firstYear; year <= lastYear; year += 1) {
      const count = counts.get(year) ?? 0;
      datedCount += count;
      rows.push({
        year,
        count,
        barPx: count === 0
          ? 2
          : Math.max(4, Math.round((count / maxCount) * MAX_BAR_PX)),
      });
    }
    const range = `${firstYear} to ${lastYear}`;
    return { rows, range, datedCount };
  }, [verifiedAcquisitions]);

  return (
    <div id="top">
      <MotionSection immediate className="mb-12">
        <div className="max-w-3xl">
          <h1 className="lacuna-gradient-text mb-5 max-w-4xl text-[2rem] font-medium leading-[0.98] tracking-[-0.03em] min-[400px]:text-4xl sm:text-5xl md:text-6xl">
          <h1 className="lacuna-gradient-text mb-5 max-w-4xl text-[2rem] font-medium leading-[1.15] tracking-normal min-[400px]:text-4xl sm:text-5xl md:text-6xl">
            Where women&apos;s health financing is heading
          </h1>
          <p className="max-w-3xl text-base sm:text-lg leading-relaxed text-lacuna-blue">
            Track the acquisitions, investors, and clinical evidence shaping
            women&apos;s health, built from SEC filings, ClinicalTrials.gov, and
            company disclosures.
          </p>
          <HubPrimaryCta />
          <div className="mt-4 max-w-3xl text-sm leading-relaxed text-lacuna-blue/80">
            {dealsByYear
              ? (
                <span className="mb-2 block font-medium text-lacuna-plum">
                  Covers{" "}
                  <Metric
                    label={`Dated acquisitions in the ${population}`}
                    className="font-medium text-lacuna-plum"
                    provenance={{
                      kind: "assumption",
                      value: dealsByYear.datedCount,
                      model: {
                        module: "src/app/sections/HubPage.tsx",
                        exportName: "HubPage",
                        definition:
                          "Dated acquisitions in the active workspace: verified acquisitions whose announcedDate starts with a four-digit year. The year chart sums the same rows. The population name is activityPopulationLabel(activeScope).",
                      },
                    }}
                  />
                  {` acquisitions in the ${population}, announced ${dealsByYear.range}.`}
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-lacuna-blue/80">
            {dealsByYear
              ? (
                <span className="mb-2 block font-medium text-lacuna-plum">
                  Covers acquisitions announced {dealsByYear.range}.
                </span>
              )
              : null}
            <HubDatasetNote changelog={changelog} />
          </div>
          </p>
        </div>
      </MotionSection>

      <MotionSection immediate className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold text-lacuna-plum">
          The market at a glance
        </h2>
        <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          {headlineStats.map((stat) => (
            <StatTile
              key={stat.label}
              value={stat.value}
              label={stat.label}
              model={stat.model}
            />
          ))}
        </div>
        {dealsByYear
          ? (
            <div className="mb-4 rounded-xl border border-lacuna-lavender/40 bg-white/70 p-5">
              <h3 className="text-sm font-medium text-lacuna-plum">
                Verified acquisitions by year announced
              </h3>
              <p className="mt-1 text-xs text-lacuna-blue/75">
                {`${population}, announced ${dealsByYear.range}, n = `}
                {dealsByYear.datedCount} dated deals.
                {dealsByYear.range}, n = {dealsByYear.datedCount} dated deals.
              </p>
              <ol className="mt-4 flex items-end gap-2 overflow-x-auto pb-1">
                {dealsByYear.rows.map((row) => (
                  <li
                    key={row.year}
                    className="flex min-w-[2rem] flex-1 flex-col items-center gap-1"
                  >
                    <span className="text-xs font-medium text-lacuna-plum">
                      {row.count}
                    </span>
                    <span
                      aria-hidden="true"
                      className="w-full rounded-t bg-lacuna-plum/80"
                      style={{ height: `${row.barPx}px` }}
                    />
                    <span className="text-[11px] text-lacuna-blue/75">
                      {row.year}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )
          : null}
        <HubSectorActivity />
        <Link
          href="/deals#analytics"
          className="inline-flex items-center gap-1 text-sm font-medium text-lacuna-plum underline underline-offset-2 hover:text-lacuna-blue"
        >
          Open the full deals dashboard
        </Link>
      </MotionSection>

      {changelog.hasNewDeals
        ? (
          <MotionSection delay={0.05} className="mb-10">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              Dataset changelog: {changelog.label}
            </div>
          </MotionSection>
        )
        : null}

      <MotionSection delay={0.07} className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold text-lacuna-plum">
          Choose a path
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
          {RESEARCH_PATHS.map((path) => (
            <Link
              key={path.verb}
              href={path.href}
              className="group rounded-xl border border-lacuna-lavender/40 bg-white/85 p-5 shadow-sm backdrop-blur-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lacuna-lavender sm:p-6"
            >
              <path.icon
                aria-hidden="true"
                className="mb-3 h-5 w-5 text-lacuna-plum/70"
              />
              <h3 className="font-elegant text-2xl font-normal tracking-normal text-lacuna-plum group-hover:text-lacuna-blue">
                {path.verb}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-lacuna-blue">
                {path.line}
              </p>
            </Link>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link
            href="/consumer"
            className="text-lacuna-blue underline underline-offset-2 hover:text-lacuna-plum"
          >
            Consumer health deals
          </Link>
          <Link
            href="/payer-ops"
            className="text-lacuna-blue underline underline-offset-2 hover:text-lacuna-plum"
          >
            Payer operations
          </Link>
        </div>
      </MotionSection>

      {dealDirectory}
    </div>
  );
}

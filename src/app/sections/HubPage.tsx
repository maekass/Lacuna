"use client";

import { type ReactNode, useMemo } from "react";
import Metric from "@/components/Metric";
import DatasetUpdateStrip from "@/components/hub/DatasetUpdateStrip";
import {
  HubDatasetNote,
  HubPrimaryCta,
  HubSectorActivity,
} from "@/components/hub/HubCredibility";
import HubQuickActions from "@/components/hub/HubQuickActions";
import MotionSection from "@/components/ui/MotionSection";
import StatsCardsWithLinks, {
  type StatsCardLinkItem,
} from "@/components/ui/stats-cards-with-links";
import type { DatasetChangelog } from "@/lib/data/datasetCoverage";
import { activityPopulationLabel } from "@/lib/data/publicDatasetCensus";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import { useDashboardData } from "@/lib/data/useDashboardData";

interface HubPageProps {
  changelog: DatasetChangelog;
  /** Server-rendered dossier links. Charts stay in their own sections. */
  dealDirectory?: ReactNode;
}

const HUB_STAT_LINKS: Record<
  string,
  Pick<StatsCardLinkItem, "href" | "linkLabel">
> = {
  "Companies in our network": {
    href: "/deals#network",
    linkLabel: "View network",
  },
  "Verified deals": { href: "/deals", linkLabel: "View deals" },
  "WH disclosed value (completed)": {
    href: "/methods",
    linkLabel: "View methods",
  },
  // The count is distinct company and deal citation strings. Methods
  // explains that count. The data-quality table is payer-ops benchmarks.
  "Public sources cited": { href: "/methods", linkLabel: "View methods" },
};

function hubStatLink(
  label: string,
): Pick<StatsCardLinkItem, "href" | "linkLabel"> {
  const base = label.split(" · ")[0] ?? label;
  return HUB_STAT_LINKS[base] ??
    { href: "/methods", linkLabel: "View methods" };
}

const MAX_BAR_PX = 96;

function yearBarLabel(year: number, count: number): string {
  return `${year}: ${count}`;
}

function announcedYear(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})/.exec(value);
  const year = match ? Number(match[1]) : Number.NaN;
  return Number.isFinite(year) ? year : null;
}

export default function HubPage({ changelog, dealDirectory }: HubPageProps) {
  const { verifiedAcquisitions, activeScope } = useVerifiedDataset();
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

  return (
    <div id="top">
      <MotionSection immediate className="mb-8">
        <div className="max-w-3xl">
          <h1 className="lacuna-gradient-text mb-5 max-w-4xl text-[2rem] font-medium leading-[1.15] tracking-normal min-[400px]:text-4xl sm:text-5xl md:text-6xl">
            Where women&apos;s health financing is heading
          </h1>
          <p className="max-w-3xl text-base sm:text-lg leading-relaxed text-lacuna-blue">
            Lacuna is a curated file of disclosed deals: a medicine and biotech
            workspace, and a separate consumer-health workspace, with the source
            on each row.
          </p>
        </div>
      </MotionSection>

      <MotionSection immediate className="mb-12">
        <h2 className="mb-1 text-2xl font-semibold text-lacuna-plum">
          This file
        </h2>
        <p className="mb-4 max-w-2xl text-sm text-lacuna-blue">
          Counts from the{" "}
          {population}. The year chart and the newest transactions are those
          same rows.
        </p>
        <div className="overflow-hidden rounded-xl border border-border bg-background">
          <StatsCardsWithLinks
            layout="joined"
            items={headlineStats.map((stat) => ({
              name: stat.shortLabel,
              detail: stat.label,
              value: stat.value,
              model: stat.model,
              ...hubStatLink(stat.label),
            }))}
          />
          <div className="grid grid-cols-1 gap-px border-t border-border bg-border lg:grid-cols-3">
            {dealsByYear
              ? (
                <div className="bg-background p-5 lg:col-span-2">
                  <h3 className="text-sm font-medium text-lacuna-plum">
                    Verified acquisitions by year announced
                  </h3>
                  <p className="mt-1 text-xs text-lacuna-blue/75">
                    {`${population}, announced ${dealsByYear.range}, n = `}
                    {dealsByYear.datedCount} dated deals.
                  </p>
                  <ol
                    aria-label={`Verified acquisitions announced ${dealsByYear.range}`}
                    className="mt-4 flex items-end gap-2 overflow-x-auto pb-1"
                  >
                    {dealsByYear.rows.map((row) => (
                      <li
                        key={row.year}
                        aria-label={yearBarLabel(row.year, row.count)}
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
            <div className="bg-background p-5">
              <h3 className="text-sm font-medium text-lacuna-plum">
                Leading sector
              </h3>
              <div className="mt-2">
                <HubSectorActivity plain />
              </div>
            </div>
          </div>
          {dealDirectory
            ? (
              <div className="border-t border-border bg-background p-5">
                {dealDirectory}
              </div>
            )
            : null}
        </div>
      </MotionSection>

      <MotionSection className="mb-12">
        <div className="max-w-3xl">
          <HubPrimaryCta />
          <div className="mt-4 text-sm leading-relaxed text-lacuna-blue/80">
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
                </span>
              )
              : null}
            <HubDatasetNote changelog={changelog} />
          </div>
        </div>
      </MotionSection>

      {changelog.hasNewDeals
        ? (
          <MotionSection delay={0.05} className="mb-10">
            <DatasetUpdateStrip label={changelog.label} />
          </MotionSection>
        )
        : null}

      <MotionSection delay={0.07} className="mb-12">
        <HubQuickActions />
      </MotionSection>
    </div>
  );
}

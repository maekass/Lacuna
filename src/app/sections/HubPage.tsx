"use client";

import { useMemo } from "react";
import Link from "next/link";
import { EvidenceField } from "@/components/brand/EvidenceField";
import DataProvenanceBanner from "@/components/DataProvenanceBanner";
import {
  HubDatasetNote,
  HubPrimaryCta,
  HubSecondaryPaths,
} from "@/components/hub/HubCredibility";
import PatientEmpowermentInsight from "@/components/PatientEmpowermentInsight";
import PipelineStatusStrip from "@/components/PipelineStatusStrip";
import MotionSection from "@/components/ui/MotionSection";
import StatTile from "@/components/ui/StatTile";
import type { DatasetChangelog } from "@/lib/data/datasetCoverage";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import type { PatientEmpowermentInsightData } from "@/lib/research/patientEmpowermentInsightTypes";
import { useDashboardData } from "@/lib/data/useDashboardData";
import {
  anchorYearFromLastUpdated,
  formatCuratedSectorActivity,
  getDealVelocityTopSector,
} from "@/lib/fairness/headlineStat";
import { WORKSPACES } from "@/lib/navigation/workspaces";

interface HubPageProps {
  changelog: DatasetChangelog;
  empowermentInsight: PatientEmpowermentInsightData;
}

export default function HubPage({
  changelog,
  empowermentInsight,
}: HubPageProps) {
  const { verifiedAcquisitions, verifiedCompanies, dataProvenance, census } =
    useVerifiedDataset();
  const { headlineStats } = useDashboardData();
  const sectorActivity = useMemo(() => {
    const anchorYear = anchorYearFromLastUpdated(dataProvenance.lastUpdated);
    if (anchorYear === null) return null;
    const top = getDealVelocityTopSector(
      verifiedAcquisitions,
      verifiedCompanies,
      anchorYear,
    );
    return top ? formatCuratedSectorActivity(top) : null;
  }, [dataProvenance.lastUpdated, verifiedAcquisitions, verifiedCompanies]);

  return (
    <div id="top">
      <MotionSection immediate className="mb-12">
        <div className="max-w-3xl">
          <p className="font-script mb-3 text-[2.15rem] leading-none text-lacuna-plum sm:text-5xl">
            Women&apos;s health
          </p>
          <h1 className="lacuna-gradient-text mb-5 max-w-4xl text-[2rem] font-medium leading-[0.98] tracking-[-0.03em] min-[400px]:text-4xl sm:text-5xl md:text-6xl">
            Understand the evidence behind<br />healthcare companies.
          </h1>
          <p className="max-w-3xl text-base sm:text-lg leading-relaxed text-lacuna-blue">
            Lacuna is a public-source research workspace for connecting clinical
            evidence, company events, financing, ownership, and strategic
            outcomes. Start with a question; you do not need to understand every
            dashboard.
          </p>
          <HubPrimaryCta />
          <p className="mt-4 text-sm leading-relaxed text-lacuna-blue/80">
            <HubDatasetNote changelog={changelog} />{" "}
            Not PitchBook and not investment advice.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-lacuna-lavender/40 bg-white/70 p-4">
              <p className="lacuna-kicker text-[10px] text-lacuna-plum/70">
                If you are evaluating a company
              </p>
              <p className="mt-1 text-sm font-medium text-lacuna-plum">
                Start with Deals
              </p>
              <p className="mt-1 text-xs leading-relaxed text-lacuna-blue/75">
                Follow a transaction, sources, comparable context, and what was
                knowable.
              </p>
            </div>
            <div className="rounded-xl border border-lacuna-lavender/40 bg-white/70 p-4">
              <p className="lacuna-kicker text-[10px] text-lacuna-plum/70">
                If you are investigating the science
              </p>
              <p className="mt-1 text-sm font-medium text-lacuna-plum">
                Start with Research
              </p>
              <p className="mt-1 text-xs leading-relaxed text-lacuna-blue/75">
                Move from clinical trials and evidence maturity to population
                context.
              </p>
            </div>
            <div className="rounded-xl border border-lacuna-lavender/40 bg-white/70 p-4">
              <p className="lacuna-kicker text-[10px] text-lacuna-plum/70">
                If you want to audit the system
              </p>
              <p className="mt-1 text-sm font-medium text-lacuna-plum">
                Start with Methods
              </p>
              <p className="mt-1 text-xs leading-relaxed text-lacuna-blue/75">
                See coverage, record quality, timing, and the limits of the
                dataset.
              </p>
            </div>
          </div>
        </div>
      </MotionSection>

      <MotionSection className="mb-10">
        <div className="rounded-xl border border-lacuna-lavender/40 bg-white/70 p-5 sm:p-6">
          <p className="lacuna-kicker text-[10px] text-lacuna-plum/70">
            How to read Lacuna
          </p>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-lacuna-blue">
            Treat the interface as a research trail, not a single score.
            Observed facts, derived context, and unresolved questions should
            remain visibly different.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <p className="text-sm font-medium text-lacuna-plum">Evidence</p>
              <p className="mt-1 text-xs leading-relaxed text-lacuna-blue/75">
                What a cited public source directly supports.
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-lacuna-plum">
                Interpretation
              </p>
              <p className="mt-1 text-xs leading-relaxed text-lacuna-blue/75">
                What can be derived or compared from those observations.
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-lacuna-plum">
                Uncertainty
              </p>
              <p className="mt-1 text-xs leading-relaxed text-lacuna-blue/75">
                What is missing, weakly observed, or still requires diligence.
              </p>
            </div>
          </div>
        </div>
      </MotionSection>

      <div className="mb-10">
        <EvidenceField />
      </div>

      <MotionSection delay={0.05} className="mb-10">
        <DataProvenanceBanner />
      </MotionSection>

      <MotionSection delay={0.06} className="mb-10">
        <PipelineStatusStrip />
      </MotionSection>

      {changelog.hasNewDeals
        ? (
          <MotionSection delay={0.065} className="mb-10">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              Dataset changelog: {changelog.label}
            </div>
          </MotionSection>
        )
        : null}

      <MotionSection delay={0.07} className="mb-10">
        <HubSecondaryPaths />
      </MotionSection>

      <MotionSection
        delay={0.1}
        className="mb-10 grid grid-cols-2 gap-4 md:grid-cols-4"
      >
        {headlineStats.map((stat) => (
          <StatTile
            key={stat.label}
            value={stat.value}
            label={stat.label}
            model={stat.model}
          />
        ))}
      </MotionSection>

      <MotionSection delay={0.13} className="mb-10">
        <PatientEmpowermentInsight
          data={empowermentInsight}
          className="mb-4"
        />
        {sectorActivity !== null
          ? (
            <div className="mb-4 rounded-xl border border-lacuna-lavender/40 bg-lacuna-lavender/20 p-4">
              <div className="flex items-start gap-3">
                <span className="shrink-0 text-sm font-medium text-lacuna-plum">
                  In this sample
                </span>
                <span className="text-sm text-lacuna-blue">
                  {sectorActivity}
                </span>
              </div>
            </div>
          )
          : null}
        <Link
          href="/payer-ops"
          className="group flex flex-col gap-3 rounded-xl border-l-2 border-lacuna-plum bg-gradient-to-r from-lacuna-plum/5 to-lacuna-lavender/20 p-5 shadow-sm transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:gap-5"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-lacuna-plum text-white text-sm font-bold">
            P
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="font-elegant text-2xl text-lacuna-plum group-hover:text-lacuna-blue">
                Payer Intel
              </span>
            </div>
            <p className="mt-0.5 text-sm text-lacuna-blue">
              Prior-auth friction, avoidable admin waste, and VC investment
              signals for payer-aligned women&apos;s health deals — built for
              payer corporate venture context.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-lacuna-lavender/20 border border-lacuna-lavender/30 px-2 py-0.5 text-[11px] font-medium text-lacuna-plum/80">
                Payer VC lens
              </span>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-lacuna-plum/60 group-hover:text-lacuna-blue">
            View
            <span className="inline-block transition-transform group-hover:translate-x-1">
              →
            </span>
          </span>
        </Link>
      </MotionSection>

      <MotionSection delay={0.15}>
        <h2 className="mb-2 text-2xl font-semibold text-lacuna-plum">
          Explore the workspaces
        </h2>
        <p className="mb-6 max-w-2xl text-sm leading-relaxed text-lacuna-blue">
          Use the Workspaces menu above when you already know where you are
          going. Use these cards when you want a plain-English explanation
          first.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:gap-5 sm:grid-cols-2">
          {WORKSPACES.map((ws) => (
            <Link
              key={ws.slug}
              href={ws.href}
              className="group rounded-xl border border-lacuna-lavender/40 bg-white/85 backdrop-blur-sm p-5 sm:p-6 shadow-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lacuna-lavender"
            >
              <h3 className="font-elegant text-2xl font-normal tracking-normal text-lacuna-plum group-hover:text-lacuna-blue">
                {ws.label}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-lacuna-blue">
                {ws.description}
              </p>
              <div className="mt-4 flex items-center gap-2 flex-wrap">
                {ws.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-lacuna-lavender/20 border border-lacuna-lavender/30 px-2 py-0.5 text-[11px] font-medium text-lacuna-plum/80"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              {ws.slug === "deals"
                ? (
                  <span className="mt-3 inline-block text-[11px] font-medium text-lacuna-plum/60">
                    {census
                      ? census.medBiotech.acquisitionCount
                      : verifiedAcquisitions.length}{" "}
                    medicine &amp; biotech deals
                  </span>
                )
                : null}
              {ws.slug === "consumer"
                ? (
                  <span className="mt-3 inline-block text-[11px] font-medium text-lacuna-plum/60">
                    {census
                      ? `${census.consumerHealth.acquisitionCount} consumer health deals, separate from medicine & biotech`
                      : "Separate consumer health track"}
                  </span>
                )
                : null}
            </Link>
          ))}
        </div>
      </MotionSection>
    </div>
  );
}

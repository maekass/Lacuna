"use client";
import ExternalLink from "@/components/ui/ExternalLink";

import Link from "next/link";
import {
  ObservedSectorComposition,
  TemporalValidation,
} from "@/app/lazyDashboard";
import MotionSection from "@/components/ui/MotionSection";
import SectionHeader from "@/components/ui/SectionHeader";
import DatasetCoverageFootnote from "@/components/DatasetCoverageFootnote";
import FileRules from "@/components/FileRules";
import WorkspacePopulationNote from "@/components/WorkspacePopulationNote";
import type { DatasetChangelog } from "@/lib/data/datasetCoverage";
import type { ReactNode } from "react";

const SECTION = "mb-16 scroll-mt-20 sm:scroll-mt-28";

interface MethodsPageProps {
  changelog: DatasetChangelog;
  /** Server-rendered quality census — must not import quality JSON here. */
  dataQuality?: ReactNode;
}

export default function MethodsPage(
  { changelog, dataQuality }: MethodsPageProps,
) {
  return (
    <div>
      <header className="mb-10">
        <h1 className="lacuna-gradient-text text-3xl font-bold">
          Methods workspace
        </h1>
        <p className="mt-2 max-w-2xl text-lacuna-blue">
          How a row enters the verified file, then record-quality grades,
          observed sector composition, and announcement timing.
        </p>
        <div className="mt-4 overflow-hidden rounded-xl border border-border bg-background">
          <div className="px-4 py-3">
            <DatasetCoverageFootnote
              changelog={changelog}
              className="text-xs text-lacuna-blue"
            />
          </div>
          <div className="border-t border-border px-4 py-3">
            <WorkspacePopulationNote />
          </div>
          <p className="border-t border-border px-4 py-3 text-xs text-lacuna-blue/80">
            This page does not publish causal effects, Bayesian posteriors, or
            sensitivity bounds. Disclosed-value headlines use the{" "}
            <code className="text-xs">disclosed_only_observed_sum</code>{" "}
            estimand from <code className="text-xs">lacunaDataset</code>
            ; see{" "}
            <ExternalLink
              href="https://github.com/maekass/Lacuna/blob/main/docs/LIMITATIONS.md"
              className="underline underline-offset-2"
            >
              LIMITATIONS.md
            </ExternalLink>
            .
          </p>
          <p className="border-t border-border px-4 py-3 text-xs text-lacuna-blue/80">
            <Link
              href="/methods/evals"
              className="font-medium text-lacuna-plum underline underline-offset-2"
            >
              Model output checks
            </Link>{" "}
            score answers by meaning and judge bands. They are separate from
            these dataset grades.{" "}
            <Link
              href="/methods/operations"
              className="font-medium text-lacuna-plum underline underline-offset-2"
            >
              Operating picture
            </Link>{" "}
            is the coverage SQL, the repeat-acquirer pilot, and the spreadsheet
            for this file.
          </p>
        </div>
      </header>

      <FileRules />

      {dataQuality}

      <MotionSection id="observed-patterns" className={SECTION}>
        <SectionHeader
          title="Observed sector composition"
          description="Counts of companies and verified deals by sector. Shares describe this curated set."
        />
        <ObservedSectorComposition />
      </MotionSection>

      <MotionSection id="temporal" delay={0.05} className={SECTION}>
        <SectionHeader
          title="Announcement timing"
          description="Year counts from verified press releases and filings in the dataset."
        />
        <TemporalValidation />
      </MotionSection>
    </div>
  );
}

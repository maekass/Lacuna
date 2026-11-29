import Link from "next/link";
import DataProvenanceBanner from "@/components/DataProvenanceBanner";
import PipelineStatusStrip from "@/components/PipelineStatusStrip";
import MotionSection from "@/components/ui/MotionSection";
import StatTile from "@/components/ui/StatTile";
import type { DatasetChangelog } from "@/lib/data/datasetCoverage";
import {
  formatPublicDatasetNote,
  formatPublicDatasetStatusLine,
  type PublicDatasetCensus,
  publicDatasetTiles,
} from "@/lib/data/publicDatasetCensus";
import type { PrimaryResearchPath } from "@/lib/deals/primaryResearchPath";
import { WORKSPACES } from "@/lib/navigation/workspaces";

interface HubPageProps {
  changelog: DatasetChangelog;
  census: PublicDatasetCensus;
  primaryPath: PrimaryResearchPath;
}

export default function HubPage({
  changelog,
  census,
  primaryPath,
}: HubPageProps) {
  const note = formatPublicDatasetNote(census);
  const statusLine = formatPublicDatasetStatusLine(census);
  const tiles = publicDatasetTiles(census);
  const sector = census.sectorRecordCount;

  return (
    <div id="top">
      <MotionSection immediate className="mb-8">
        <div className="max-w-3xl">
          <p className="font-script mb-3 text-[2.15rem] leading-none text-lacuna-plum sm:text-5xl">
            Women&apos;s health
          </p>
          <h1 className="lacuna-gradient-text mb-5 max-w-4xl text-[2rem] font-medium leading-[0.98] tracking-[-0.03em] min-[400px]:text-4xl sm:text-5xl md:text-6xl">
            Understand the evidence behind<br />healthcare companies.
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-lacuna-blue sm:text-lg">
            Lacuna is a public-source research workspace. Start with one sourced
            acquisition. Evidence, interpretation, and unknowns stay separate on
            that record.
          </p>
          {primaryPath.ready
            ? (
              <Link
                href={primaryPath.href}
                className="mt-6 block max-w-xl rounded-xl border border-lacuna-plum/30 bg-gradient-to-br from-lacuna-plum/10 to-lacuna-lavender/20 p-5 shadow-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lacuna-plum"
              >
                <p className="lacuna-kicker text-[10px] text-lacuna-plum/70">
                  Primary path
                </p>
                <p className="font-elegant mt-2 text-2xl text-lacuna-plum">
                  Explore a sourced acquisition
                </p>
                <p className="mt-1 text-sm text-lacuna-blue">
                  {primaryPath.acquirerName} acquired {primaryPath.targetName}
                  , announced {primaryPath.announcedDate}.
                </p>
                <p className="mt-2 text-xs leading-relaxed text-lacuna-blue/80">
                  {primaryPath.caveat}
                </p>
              </Link>
            )
            : (
              <p
                className="mt-6 max-w-xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
                role="status"
              >
                {primaryPath.blocker}
              </p>
            )}
          <p
            id="dataset-note"
            className="mt-5 max-w-3xl text-sm leading-relaxed text-lacuna-blue/90"
            role="note"
          >
            {note}
          </p>
        </div>
      </MotionSection>

      <MotionSection delay={0.05} className="mb-8">
        <DataProvenanceBanner statusLine={statusLine} />
      </MotionSection>

      <MotionSection delay={0.06} className="mb-8">
        <PipelineStatusStrip />
      </MotionSection>

      {changelog.hasNewDeals
        ? (
          <MotionSection delay={0.065} className="mb-8">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              Dataset changelog: {changelog.label}
            </div>
          </MotionSection>
        )
        : null}

      <MotionSection
        immediate
        className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4"
      >
        {tiles.map((stat) => (
          <StatTile
            key={stat.label}
            value={stat.value}
            label={stat.label}
            model={stat.model}
          />
        ))}
      </MotionSection>

      {sector
        ? (
          <MotionSection delay={0.12} className="mb-8">
            <p className="rounded-xl border border-lacuna-lavender/40 bg-lacuna-lavender/20 p-4 text-sm leading-relaxed text-lacuna-blue">
              <span className="font-medium text-lacuna-plum">
                Record count.{" "}
              </span>
              {sector.sector}{" "}
              has the most medicine-and-biotech records in this window:{" "}
              {sector.count}, announced from {sector.earliestAnnounced} through
              {" "}
              {sector.latestAnnounced}. The window is {sector.windowStart} to
              {" "}
              {sector.windowEnd}, ending on the curated file&apos;s update date.
              This is a count of records in the file, not an acquisition rate.
            </p>
          </MotionSection>
        )
        : null}

      <MotionSection delay={0.15}>
        <h2 className="mb-2 text-2xl font-semibold text-lacuna-plum">
          Other workspaces
        </h2>
        <p className="mb-6 max-w-2xl text-sm leading-relaxed text-lacuna-blue">
          The counts above are the full curated file. A workspace can show a
          labeled subset.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
          {WORKSPACES.map((ws) => (
            <Link
              key={ws.slug}
              href={ws.href}
              className="group rounded-xl border border-lacuna-lavender/40 bg-white/85 p-5 shadow-sm backdrop-blur-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lacuna-lavender sm:p-6"
            >
              <h3 className="font-elegant text-2xl font-normal tracking-normal text-lacuna-plum group-hover:text-lacuna-blue">
                {ws.label}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-lacuna-blue">
                {ws.description}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {ws.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-lacuna-lavender/30 bg-lacuna-lavender/20 px-2 py-0.5 text-[11px] font-medium text-lacuna-plum/80"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              {ws.slug === "deals"
                ? (
                  <span className="mt-3 inline-block text-[11px] font-medium text-lacuna-plum/60">
                    {census.scopes.medBiotech.deals}{" "}
                    medicine &amp; biotech deals of {census.transactions.total}
                    {" "}
                    curated
                  </span>
                )
                : null}
              {ws.slug === "consumer"
                ? (
                  <span className="mt-3 inline-block text-[11px] font-medium text-lacuna-plum/60">
                    {census.scopes.consumerHealth.deals}{" "}
                    consumer health deals of {census.transactions.total} curated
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

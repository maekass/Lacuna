"use client";

import Link from "next/link";
import { HubPrimaryCta } from "@/components/hub/HubCredibility";
import { formatWorkspacePopulationLine } from "@/lib/data/publicDatasetCensus";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import type { HubLayout } from "@/lib/navigation/homeDestinations";
import { HOME_H1 } from "@/lib/site";

interface HubMastheadProps {
  layout: HubLayout;
}

/** Headline, coverage line, featured record, and the two hub layouts. */
export default function HubMasthead({ layout }: HubMastheadProps) {
  const { census, activeScope } = useVerifiedDataset();
  const coverage = census &&
      (activeScope === "med_biotech" || activeScope === "consumer_health")
    ? formatWorkspacePopulationLine(census, activeScope)
    : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)] lg:items-start">
      <div className="max-w-3xl">
        <h1 className="lacuna-gradient-text mb-5 max-w-4xl text-[2rem] font-medium leading-[1.15] tracking-normal min-[400px]:text-4xl sm:text-5xl md:text-6xl">
          {HOME_H1}
        </h1>
        {coverage
          ? (
            <p className="max-w-3xl text-base leading-relaxed text-lacuna-blue sm:text-lg">
              {coverage}
            </p>
          )
          : null}
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link
            href="/"
            aria-current={layout === "ledger" ? "page" : undefined}
            className={layout === "ledger"
              ? "font-medium text-lacuna-plum"
              : "text-lacuna-blue underline underline-offset-2"}
          >
            File ledger
          </Link>
          <Link
            href="/?view=desk"
            aria-current={layout === "desk" ? "page" : undefined}
            className={layout === "desk"
              ? "font-medium text-lacuna-plum"
              : "text-lacuna-blue underline underline-offset-2"}
          >
            Workspace desk
          </Link>
        </p>
      </div>
      <HubPrimaryCta />
    </div>
  );
}

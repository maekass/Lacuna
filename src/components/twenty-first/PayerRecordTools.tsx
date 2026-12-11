"use client";

import Link from "next/link";
import { panelClass, PatternSources, Tf } from "@/components/twenty-first/ui";
import { useTwentyFirstFacts } from "@/components/twenty-first/useTwentyFirstFacts";
import type { TwentyFirstFacts } from "@/lib/ui/twentyFirstFacts";

export function PayerRecordToolsView({ facts }: { facts: TwentyFirstFacts }) {
  return (
    <section
      className={`${panelClass} mb-8 space-y-3`}
      aria-label="Payer record context"
    >
      <Tf id="tagline" label="Tagline">
        <p className="text-sm">
          {`${facts.populationLabel}. ${facts.dealCount} verified deals in this workspace. Payer benchmarks on this page stay separate from these counts.`}
        </p>
      </Tf>
      <Tf id="product-list" label="Product List 01">
        <ul className="text-sm">
          <li>
            <Link className="text-primary underline" href="/payer-ops">
              Payer ops
            </Link>
          </li>
          <li>
            <Link
              className="text-primary underline"
              href="/payer-ops/coding-review"
            >
              Coding review
            </Link>
          </li>
          <li>
            <Link className="text-primary underline" href="/methods">
              Methods
            </Link>
          </li>
        </ul>
      </Tf>
      <Tf id="status-serafim" label="Status Badge">
        <p className="text-sm">{`Curated file updated ${facts.lastUpdated}`}</p>
      </Tf>
      <Tf id="award" label="Award">
        <p className="text-sm text-muted-foreground">
          {`${facts.numericAmountCount} of ${facts.dealCount} workspace deals store a numeric amount. That is a coverage count, not a score.`}
        </p>
      </Tf>
      <PatternSources surface="payer" />
    </section>
  );
}

export default function PayerRecordTools() {
  return <PayerRecordToolsView facts={useTwentyFirstFacts()} />;
}

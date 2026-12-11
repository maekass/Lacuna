"use client";

import { useState } from "react";
import Link from "next/link";
import { panelClass, PatternSources, Tf } from "@/components/twenty-first/ui";

const STEPS = [
  "Open the candidate",
  "Check attested fields",
  "Promote into the verified file",
] as const;

/** Staging review links. The candidate itself is not a verified count. */
export default function StagingRecordTools() {
  const [step, setStep] = useState(0);
  return (
    <section className={`${panelClass} space-y-3`} aria-label="Staging record">
      <Tf
        id="astryx-breadcrumb"
        label="Astryx Breadcrumb Item"
        className="flex flex-wrap gap-2 text-sm"
      >
        <Link href="/deals" className="text-primary underline">
          Verified deals
        </Link>
        <span>Candidate review</span>
      </Tf>
      <Tf id="sidebar-links" label="Sidebar">
        <ul className="text-sm">
          <li>
            <Link className="text-primary underline" href="/deals">
              Back to verified deals
            </Link>
          </li>
          <li>
            <Link className="text-primary underline" href="/methods">
              Methods
            </Link>
          </li>
          <li>
            <a
              className="text-primary underline"
              href="https://github.com/maekass/Lacuna/blob/main/docs/REVIEWER_PROMOTION_GUIDE.md"
              target="_blank"
              rel="noreferrer"
            >
              Promotion guide
            </a>
          </li>
        </ul>
      </Tf>
      <Tf
        id="pagination-ant"
        label="Pagination Ant"
        className="flex flex-wrap gap-2"
      >
        {STEPS.map((label, index) => (
          <button
            key={label}
            type="button"
            className="rounded-md border border-border px-2 py-1 text-sm"
            aria-current={step === index ? "step" : undefined}
            onClick={() => setStep(index)}
          >
            {index + 1}
          </button>
        ))}
      </Tf>
      <Tf id="nested-menu" label="Menu">
        <p className="text-sm">{STEPS[step]}</p>
        <p className="text-xs text-muted-foreground">
          This candidate is not in the verified counts until it is promoted.
        </p>
      </Tf>
      <PatternSources surface="staging" />
    </section>
  );
}

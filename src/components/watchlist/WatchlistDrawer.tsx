"use client";
import ExternalLink from "@/components/ui/ExternalLink";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/Sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { citationHref } from "@/lib/watchlist/watchlistQuery";
import {
  WATCHLIST_PANELS,
  type WatchlistPanel,
} from "@/lib/watchlist/watchlistQuery";
import type { WatchlistCandidate } from "@/types/watchlist";
import WatchlistAcquirerChips from "./WatchlistAcquirerChips";
import WatchlistEpistemic from "./WatchlistEpistemic";

interface WatchlistDrawerProps {
  candidate: WatchlistCandidate;
  panel: WatchlistPanel;
  /** App path and query only. The origin is read in the copy click handler. */
  sharePath: string;
  v11AcquirerNames: readonly string[];
  onPanel: (panel: WatchlistPanel) => void;
  onClose: () => void;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="lacuna-kicker text-[10px] text-lacuna-plum/80">{label}</p>
      <p className="mt-1 text-sm leading-relaxed text-lacuna-blue">{value}</p>
    </div>
  );
}

export default function WatchlistDrawer({
  candidate,
  panel,
  sharePath,
  v11AcquirerNames,
  onPanel,
  onClose,
}: WatchlistDrawerProps) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const [epistemicOpen, setEpistemicOpen] = useState(false);
  const citation = candidate.institutionalPedigree;
  const href = citationHref(citation.sourceUrl);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <Sheet
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        side="right"
        aria-modal={true}
        className="w-full md:w-[min(42rem,100vw)]"
      >
        <SheetHeader className="shrink-0 flex-col items-stretch justify-start gap-3">
          <div className="flex w-full items-start justify-between gap-3">
            <div>
              <SheetTitle className="text-base">{candidate.name}</SheetTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {candidate.hqLocation}
              </p>
            </div>
            <SheetClose
              className="touch-target rounded-md p-1 text-lacuna-text-muted hover:bg-lacuna-surface-subtle hover:text-lacuna-text-primary"
              aria-label="Close note"
            >
              ×
            </SheetClose>
          </div>
          <SheetDescription className="sr-only">
            {candidate.oneLineWedge}
          </SheetDescription>
          <Badge variant="outline" className="w-fit">
            {candidate.stage}
          </Badge>
          <p className="text-sm leading-relaxed text-foreground">
            {candidate.entityStatusNote}
          </p>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            <span className="lacuna-kicker text-[10px] text-lacuna-plum/70">
              Source
            </span>{" "}
            {href
              ? (
                <ExternalLink
                  href={href}
                  className="text-lacuna-plum underline underline-offset-2"
                >
                  {citation.sourceCitation}
                </ExternalLink>
              )
              : citation.sourceCitation}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() => {
              const origin = window.location.origin;
              const url = `${origin}${sharePath}#precision-watchlist`;
              void navigator.clipboard.writeText(url).then(
                () => setCopyState("copied"),
                () => setCopyState("failed"),
              );
            }}
          >
            {copyState === "copied"
              ? "Copied"
              : copyState === "failed"
              ? "Copy failed"
              : "Copy Deep Link"}
          </Button>
          <p className="sr-only" aria-live="polite">
            {copyState === "copied"
              ? "Deep link copied"
              : copyState === "failed"
              ? "Deep link was not copied"
              : ""}
          </p>
        </SheetHeader>
        <SheetBody className="space-y-5">
          <Tabs
            className="min-w-0"
            value={panel}
            onValueChange={(value) => {
              if (
                value === "clinical" || value === "payer" ||
                value === "overlap"
              ) {
                onPanel(value);
              }
            }}
          >
            <TabsList className="w-full min-w-0 flex-nowrap justify-start overflow-x-auto">
              {WATCHLIST_PANELS.map((item) => (
                <TabsTrigger
                  key={item.id}
                  value={item.id}
                  className="h-8 flex-none shrink-0 px-3"
                >
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="clinical" className="mt-4 space-y-4">
              <Field
                label="Modality and biospecimen"
                value={`${candidate.modality} · ${candidate.biospecimenMatrix}`}
              />
              <Field
                label="Biological signal and control"
                value={candidate.clinicalThesis.biologicalSignalAndControl}
              />
              <Field
                label="Intended use"
                value={candidate.clinicalThesis.intendedUse}
              />
              <Field
                label="Target cohort"
                value={candidate.clinicalThesis.targetCohort}
              />
              <Field
                label="Invasive procedure replaced"
                value={candidate.clinicalThesis.procedureReplaced}
              />
              <Field
                label="Gold-standard reference endpoint"
                value={candidate.clinicalThesis.goldStandardEndpoint}
              />
              <Field
                label="Primary statistical gate"
                value={candidate.clinicalThesis.primaryStatisticalGate}
              />
              <Field
                label="Health-equity impact"
                value={candidate.clinicalThesis.healthEquityImpact}
              />
            </TabsContent>
            <TabsContent value="payer" className="mt-4 space-y-4">
              <Field
                label="Regulatory pathway"
                value={candidate.payerAndRegulatory.regulatoryPathway}
              />
              <Field
                label="Coding and pricing strategy"
                value={candidate.payerAndRegulatory.codingAndPricingStrategy}
              />
              <Field
                label="Reimbursement benchmark"
                value={candidate.payerAndRegulatory.reimbursementBenchmark}
              />
              <Field
                label="Catalytic milestone check"
                value={candidate.payerAndRegulatory.catalyticMilestoneCheck}
              />
            </TabsContent>
            <TabsContent value="overlap" className="mt-4 space-y-4">
              <div>
                <p className="lacuna-kicker text-[10px] text-lacuna-plum/80">
                  Verified acquirer names
                </p>
                <WatchlistAcquirerChips
                  names={candidate.acquirerOverlap.matchedV11Acquirers}
                  v11AcquirerNames={v11AcquirerNames}
                />
              </div>
              <Field
                label="Strategic rationale"
                value={candidate.acquirerOverlap.strategicRationale}
              />
              <div>
                <p className="lacuna-kicker text-[10px] text-lacuna-plum/80">
                  Public benchmarks
                </p>
                <p className="mt-2 rounded-xl border border-border bg-muted px-3 py-2 text-sm leading-relaxed text-foreground">
                  {candidate.acquirerOverlap.publicBenchmarks}
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </SheetBody>
        <footer className="max-h-[40%] shrink-0 overflow-y-auto border-t border-border px-4 py-3">
          <button
            type="button"
            className="w-full text-left"
            aria-expanded={epistemicOpen}
            onClick={() => setEpistemicOpen((open) => !open)}
          >
            <span className="lacuna-kicker text-[10px] text-lacuna-plum/80">
              Epistemic notes
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              Observed evidence, analytical interpretation, and explicit
              uncertainty
            </span>
          </button>
          {epistemicOpen
            ? (
              <div className="mt-3">
                <WatchlistEpistemic
                  observedEvidence={candidate.observedEvidence}
                  analyticalInterpretation={candidate.analyticalInterpretation}
                  explicitUncertainty={candidate.explicitUncertainty}
                />
              </div>
            )
            : null}
        </footer>
      </SheetContent>
    </Sheet>
  );
}

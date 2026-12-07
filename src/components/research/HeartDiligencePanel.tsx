"use client";

import { useState } from "react";
import {
  EvidenceField,
  type EvidenceFieldItem,
} from "@/components/brand/EvidenceField";
import { CitedSourceFooter } from "@/components/research/CitedSourceFooter";
import ResearchIntegrityNote from "@/components/research/ResearchIntegrityNote";
import HeartInstrumentMap from "@/components/research/HeartInstrumentMap";
import HeartPillarRubric from "@/components/research/HeartPillarRubric";
import {
  HEART_CASES,
  HEART_FRAMEWORK_CITATION_IDS,
  HEART_NON_FORECAST,
  HEART_RUBRIC_LABEL,
  heartCaseById,
  type HeartCaseId,
  heartCitationById,
  heartCitations,
  heartDisclosureLabel,
  heartInstrumentById,
  type HeartInstrumentId,
} from "@/lib/research/heartDiligence";
import { cn } from "@/lib/utils/cn";

interface HeartDiligencePanelProps {
  workspace: "research" | "payer-ops";
}

const LABEL =
  "font-label text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-lacuna-plum";

/**
 * Case toggle, HEART continuum, and Lifecycle Capital instrument map.
 * Presentation of the cited catalog only.
 */
export default function HeartDiligencePanel({
  workspace,
}: HeartDiligencePanelProps) {
  const [caseId, setCaseId] = useState<HeartCaseId>("mae");
  const [instrumentId, setInstrumentId] = useState<HeartInstrumentId>(
    heartCaseById("mae").openedInstrumentIds[0],
  );
  const caseStudy = heartCaseById(caseId);
  const payerOpsHref = workspace === "payer-ops"
    ? "#problem"
    : "/payer-ops#problem";
  const dealsHref = "/deals#sector-deals";
  const portfolioHref = workspace === "research"
    ? "#rh-capital-portfolio"
    : "/research#rh-capital-portfolio";

  function selectCase(nextId: HeartCaseId) {
    const next = heartCaseById(nextId);
    setCaseId(nextId);
    setInstrumentId(next.openedInstrumentIds[0]);
  }

  return (
    <div className="grid gap-8" data-heart-case={caseStudy.id}>
      <div className="rounded-2xl border border-lacuna-plum/30 bg-[#f7f6f8] px-4 py-3">
        <p className={LABEL}>{HEART_RUBRIC_LABEL}</p>
        <p className="mt-1 text-sm leading-relaxed text-lacuna-blue">
          {HEART_NON_FORECAST}{" "}
          Placements follow the published HEART indicators (Outcomes Oriented,
          Systems Change, Access to Care, Affordability of Care) in a maternal
          and payer reading. Lacuna did not receive a score from Rhia Ventures.
        </p>
      </div>

      <fieldset className="grid gap-3 border-0 p-0 sm:grid-cols-2">
        <legend className={cn(LABEL, "mb-1 sm:col-span-2")}>
          Public case studies
        </legend>
        {HEART_CASES.map((item) => {
          const checked = item.id === caseStudy.id;
          return (
            <label
              key={item.id}
              className={cn(
                "block min-h-11 cursor-pointer rounded-2xl border p-4 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2",
                checked
                  ? "border-lacuna-plum bg-lacuna-plum text-white focus-within:outline-white"
                  : "border-lacuna-lavender/50 bg-white text-lacuna-plum focus-within:outline-lacuna-plum",
              )}
            >
              <input
                checked={checked}
                className="sr-only"
                name="heart-case"
                type="radio"
                value={item.id}
                onChange={() => selectCase(item.id)}
              />
              <span className="font-display text-2xl">{item.name}</span>
              <span
                className={cn(
                  "mt-1 block text-sm leading-relaxed",
                  checked ? "text-white/85" : "text-lacuna-blue",
                )}
              >
                {item.contextLead}
              </span>
              <span
                className={cn(
                  "mt-2 block text-xs",
                  checked ? "text-white/75" : "text-lacuna-text-muted",
                )}
              >
                Verified catalog {item.catalog.companyId} · {item.catalog.stage}
              </span>
            </label>
          );
        })}
      </fieldset>

      <p aria-live="polite" className="sr-only">
        {caseStudy.name}. Descriptive placements updated. {HEART_RUBRIC_LABEL}.
      </p>

      <EvidenceField
        eyebrow="Case record"
        items={pathwayItems(caseStudy)}
        question={caseStudy.questionTitle}
        uncertainty={caseStudy.uncertainty}
        uncertaintyFacets={caseStudy.uncertaintyFacets.map((facet) => ({
          id: facet.id,
          label: facet.label,
          detail: facet.detail,
        }))}
      />

      <section aria-labelledby="heart-instruments-opened">
        <h3 className="text-xl text-lacuna-plum" id="heart-instruments-opened">
          Suggested capital instrument
        </h3>
        <p className="mt-1 text-sm text-lacuna-blue">
          Read as the instrument question the record opens, not a recommendation
          to finance {caseStudy.name}.
        </p>
        <ul className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {caseStudy.openedInstrumentIds.map((id) => {
            const selected = id === instrumentId;
            return (
              <li key={id}>
                <button
                  aria-pressed={selected}
                  className={cn(
                    "min-h-11 rounded-full border px-3 py-2 text-sm",
                    selected
                      ? "border-lacuna-plum bg-lacuna-plum text-white"
                      : "border-lacuna-plum/40 bg-white text-lacuna-plum",
                  )}
                  type="button"
                  onClick={() => setInstrumentId(id)}
                >
                  {heartInstrumentById(id).name}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="heart-unit-economics">
        <h3 className="text-xl text-lacuna-plum" id="heart-unit-economics">
          Disclosed unit economics
        </h3>
        <p className="mt-1 text-sm text-lacuna-blue">
          Figures appear only when a cited page states them. Blank economics
          stay blank.
        </p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {caseStudy.unitFacts.map((fact) => (
            <div
              key={fact.id}
              className="rounded-2xl border border-lacuna-plum/20 bg-white p-3"
            >
              <dt className={LABEL}>{fact.label}</dt>
              <dd className="mt-1 text-sm text-lacuna-blue">
                <span className="mb-1 block font-semibold text-lacuna-plum">
                  {heartDisclosureLabel(fact.disclosure)}
                </span>
                {fact.statement}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <HeartPillarRubric
        caseStudy={caseStudy}
        payerOpsHref={payerOpsHref}
      />

      <HeartInstrumentMap
        caseStudy={caseStudy}
        dealsHref={dealsHref}
        instrumentId={instrumentId}
        portfolioHref={portfolioHref}
        onSelect={setInstrumentId}
      />

      <CitedSourceFooter
        sources={heartCitations([
          ...caseStudy.citationIds,
          ...HEART_FRAMEWORK_CITATION_IDS,
        ]).map((source) => ({
          label: source.label,
          reference: source.supports,
          url: source.href,
        }))}
      />

      <ResearchIntegrityNote />
    </div>
  );
}

function pathwayItems(
  caseStudy: ReturnType<typeof heartCaseById>,
): EvidenceFieldItem[] {
  const primary = heartCitationById(caseStudy.primaryCitationId);
  return [
    {
      id: "need",
      label: "Question",
      title: caseStudy.questionTitle,
      description: caseStudy.questionBody,
      state: "observed",
      metadata: "Question · case",
      context: caseStudy.questionContext,
    },
    {
      id: "evidence",
      label: "Evidence",
      title: caseStudy.evidenceTitle,
      description: caseStudy.evidenceBody,
      state: "emerging",
      metadata: "Evidence · cited",
      source: { label: primary.label, href: primary.href },
      layers: caseStudy.evidenceLayers.map((layer) => ({
        id: layer.id,
        kind: layer.kind,
        label: layer.label,
        detail: layer.detail,
      })),
    },
    {
      id: "translation",
      label: "Decision",
      title: caseStudy.decisionTitle,
      description: caseStudy.decisionBody,
      state: "unresolved",
      metadata: "Decision · next step",
      context: "Not a financing recommendation",
    },
  ];
}

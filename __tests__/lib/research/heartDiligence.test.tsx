import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HeartDiligencePanel from "@/components/research/HeartDiligencePanel";
import HeartPillarRubric from "@/components/research/HeartPillarRubric";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import {
  HEART_CASES,
  HEART_CONTINUUM,
  HEART_INSTRUMENTS,
  HEART_NON_FORECAST,
  HEART_PILLARS,
  HEART_RUBRIC_LABEL,
  heartCaseById,
  type HeartCaseStudy,
} from "@/lib/research/heartDiligence";

const ADVICE =
  /you should (invest|buy|finance)|expected return|acquisition probability|will be acquired|target price/i;

function source(path: string): string {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

function assertCaseRecord(caseStudy: HeartCaseStudy): void {
  expect(caseStudy.pillars.map((pillar) => pillar.pillarId)).toEqual(
    HEART_PILLARS.map((pillar) => pillar.id),
  );
  for (const pillar of caseStudy.pillars) {
    expect(pillar.placement).toBeGreaterThanOrEqual(1);
    expect(pillar.placement).toBeLessThanOrEqual(4);
    expect(pillar.inspectableResult).toBe(false);
    expect(pillar.placement).toBeLessThan(4);
    expect(pillar.requiredEvidence.trim().length).toBeGreaterThan(0);
    expect(pillar.explicitUncertainty.trim().length).toBeGreaterThan(0);
    expect(pillar.question.trim().length).toBeGreaterThan(0);
    expect(pillar.decision.trim().length).toBeGreaterThan(0);
    expect(pillar.decision).not.toMatch(ADVICE);
    expect(pillar.observed).not.toMatch(ADVICE);
  }
  expect(caseStudy.decisionBody).not.toMatch(ADVICE);
  expect(caseStudy.uncertainty.trim().length).toBeGreaterThan(0);
  for (const instrumentId of caseStudy.openedInstrumentIds) {
    expect(HEART_INSTRUMENTS.map((item) => item.id)).toContain(instrumentId);
    expect(caseStudy.instrumentNotes[instrumentId]?.length).toBeGreaterThan(0);
  }
}

describe("heartDiligence catalog", () => {
  it("keeps the rubric label and the non-forecast boundary", () => {
    expect(HEART_RUBRIC_LABEL).toBe(
      "Descriptive Diligence Rubric — Not Investment Advice",
    );
    expect(HEART_NON_FORECAST).toContain("Not a forecast");
    expect(HEART_NON_FORECAST.toLowerCase()).not.toContain("you should invest");
    expect(HEART_CONTINUUM.map((step) => step.placement)).toEqual([1, 2, 3, 4]);
  });

  it("places both public cases on four pillars without a level-4 result", () => {
    expect(HEART_CASES.map((item) => item.id)).toEqual(["mae", "millie"]);
    for (const caseStudy of HEART_CASES) {
      assertCaseRecord(caseStudy);
    }
    expect(heartCaseById("mae").name).toBe("Mae");
    expect(heartCaseById("millie").name).toBe("Millie");
  });

  it("keeps Mae's conflicting C-section claims unresolved", () => {
    const mae = heartCaseById("mae");
    expect(mae.uncertainty).toContain("26%");
    expect(mae.uncertainty).toContain("30%");
    expect(mae.uncertainty).toContain(
      "State-by-state Medicaid doula reimbursement rate variance and credentialing lag times",
    );
    expect(
      mae.pillars.find((pillar) => pillar.pillarId === "outcomes")
        ?.observed,
    ).toContain("26%");
    expect(mae.openedInstrumentIds).toEqual([
      "revenue-based",
      "catalyzing-equity",
    ]);
  });

  it("does not invent a Millie C-section rate", () => {
    const millie = heartCaseById("millie");
    const blob = [
      millie.evidenceBody,
      millie.uncertainty,
      ...millie.pillars.map((pillar) => pillar.observed),
      ...millie.evidenceLayers.map((layer) => layer.detail),
    ].join("\n");
    expect(blob).not.toMatch(/\d+%\s+reduction in C-section/i);
    expect(millie.uncertainty).toContain(
      "Clinic unit-level payback period across varying state Medicaid bundled-payment fee schedules",
    );
    expect(millie.openedInstrumentIds).toEqual([
      "concessionary-debt",
      "catalyzing-equity",
    ]);
    expect(
      millie.pillars.find((pillar) => pillar.pillarId === "outcomes")
        ?.requiredEvidence,
    ).toMatch(/endpoint/i);
  });

  it("requires evidence and uncertainty on every instrument", () => {
    expect(HEART_INSTRUMENTS.map((item) => item.name)).toEqual([
      "Recoverable Grants",
      "Concessionary Debt / PRIs",
      "Revenue-Based Financing",
      "Catalyzing Equity",
    ]);
    for (const instrument of HEART_INSTRUMENTS) {
      expect(instrument.evidenceRequired.trim().length).toBeGreaterThan(0);
      expect(instrument.explicitUncertainty.trim().length).toBeGreaterThan(0);
      expect(instrument.publishedUse).not.toMatch(ADVICE);
      expect(instrument.citationIds.length).toBeGreaterThan(0);
    }
    expect(
      HEART_INSTRUMENTS.find((item) => item.id === "revenue-based")
        ?.evidenceRequired,
    ).toMatch(/Medicaid fee schedule/i);
    expect(
      HEART_INSTRUMENTS.find((item) => item.id === "recoverable-grant")
        ?.stageQuestion,
    ).toMatch(/does not label recoverable grants as a pre-seed/i);
  });

  it("matches the verified catalog identity and stays out of deal math", () => {
    const companies = getStaticVerifiedDataset().companies;
    for (const caseStudy of HEART_CASES) {
      const company = companies.find((item) =>
        item.id === caseStudy.catalog.companyId
      );
      expect(company?.name).toBe(caseStudy.name);
      expect(company?.stage).toBe(caseStudy.catalog.stage);
      expect(company?.sector).toBe(caseStudy.catalog.sector);
    }

    const catalog = source("src/lib/research/heartDiligence.ts");
    expect(catalog).not.toMatch(
      /dataset\.verified|rnpv|opportunityModel|payerOpsData|burdenCapitalGap/,
    );
    const panel = source("src/components/research/HeartDiligencePanel.tsx");
    expect(panel).toContain("HEART_RUBRIC_LABEL");
    expect(panel).toContain("Suggested capital instrument");
    expect(panel).not.toContain("composite");
  });
});

describe("heart diligence markup", () => {
  it("renders Mae's placement and Millie's unresolved payback", () => {
    const mae = renderToStaticMarkup(
      <HeartDiligencePanel workspace="research" />,
    );
    expect(mae).toContain(
      "Descriptive Diligence Rubric — Not Investment Advice",
    );
    expect(mae).toContain("Not a forecast");
    expect(mae).toContain("Question");
    expect(mae).toContain("Explicit uncertainty");
    expect(mae).toContain("Required Evidence");
    expect(mae).toContain("Explicit Uncertainty");
    expect(mae).toContain('data-heart-case="mae"');
    expect(mae).toContain('data-heart-placement="3"');
    expect(mae).toContain("Revenue-Based Financing");
    expect(mae).toContain("Open question for Mae");
    expect(mae).toContain("Not opened for Mae");
    expect(mae).toContain("The fact sheet lists revenue-based financing");
    expect(mae).not.toContain("Comparison row");
    expect(mae).toContain('data-heart-instrument="revenue-based"');

    const millie = renderToStaticMarkup(
      <HeartPillarRubric
        caseStudy={heartCaseById("millie")}
        payerOpsHref="/payer-ops#problem"
      />,
    );
    expect(millie).toContain('data-heart-pillar="affordability"');
    expect(millie).toContain(
      "Clinic unit-level payback period across varying state Medicaid bundled-payment fee schedules",
    );
    expect(millie).toContain("Cited prior-authorization benchmarks");
    expect(millie).not.toContain("26%");
  });
});

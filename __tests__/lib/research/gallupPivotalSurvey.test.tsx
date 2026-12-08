import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import GallupPivotalSurveyPanel from "@/components/research/GallupPivotalSurveyPanel";
import { isResearchHeuristicCitation } from "@/lib/deals/researchHeuristicCitation";
import { isCitedOrAffinityTier } from "@/lib/research/heuristicProvenance";
import {
  GALLUP_PIVOTAL_DESIGN,
  GALLUP_PIVOTAL_FIGURES,
  GALLUP_PIVOTAL_LABEL,
  GALLUP_PIVOTAL_REPORT_URL,
  GALLUP_PIVOTAL_TIER,
} from "@/lib/research/gallupPivotalSurvey";

const SOURCE_FILES = [
  "src/lib/research/gallupPivotalSurvey.ts",
  "src/components/research/GallupPivotalSurveyPanel.tsx",
  "src/app/sections/ResearchPage.tsx",
];

const ISOLATED_FROM = [
  "src/lib/quant/valuationEngine.ts",
  "src/lib/scoring/hazard.ts",
  "src/lib/healthEconomics/catalog.ts",
  "src/data/dataset.verified.json",
];

describe("Gallup–Pivotal cited survey", () => {
  it("keeps the tier on the cited survey label", () => {
    expect(GALLUP_PIVOTAL_TIER).toBe("cited_survey_2026");
    expect(isCitedOrAffinityTier(GALLUP_PIVOTAL_TIER)).toBe(true);
    expect(isResearchHeuristicCitation(GALLUP_PIVOTAL_TIER)).toBe(true);
    expect(GALLUP_PIVOTAL_LABEL).toContain("not clinical prevalence");
  });

  it("links only to the full report PDF", () => {
    expect(GALLUP_PIVOTAL_REPORT_URL).toBe(
      "https://www.gallup.com/file/analytics/714584/gallup-pivotal-report.pdf",
    );
  });

  it("records the published sample without inventing the remainder", () => {
    expect(GALLUP_PIVOTAL_DESIGN.sample).toContain("5,232");
    expect(GALLUP_PIVOTAL_DESIGN.women).toContain("3,845");
    expect(GALLUP_PIVOTAL_DESIGN.men).toContain("1,296");
    expect(GALLUP_PIVOTAL_DESIGN.remainder).toContain("does not state");
    expect(GALLUP_PIVOTAL_DESIGN.margins).toContain("±1.7");
    expect(GALLUP_PIVOTAL_DESIGN.margins).toContain("±2.0");
    expect(GALLUP_PIVOTAL_DESIGN.margins).toContain("±3.4");
  });

  it("requires population, comparison, page, and field dates on every figure", () => {
    expect(GALLUP_PIVOTAL_FIGURES).toHaveLength(8);
    for (const figure of GALLUP_PIVOTAL_FIGURES) {
      expect(figure.population.length).toBeGreaterThan(0);
      expect(figure.comparison.length).toBeGreaterThan(0);
      expect(figure.printedPage).toMatch(/^\d+$/);
      expect(figure.fieldStart).toBe("2026-07-14");
      expect(figure.fieldEnd).toBe("2026-07-22");
      expect(figure.measure).toBe("self-reported");
    }
  });

  it("keeps each confirmed figure on the printed page that states it", () => {
    const byId = Object.fromEntries(
      GALLUP_PIVOTAL_FIGURES.map((figure) => [figure.id, figure]),
    );
    expect(byId["negative-provider-experience"]?.printedPage).toBe("8");
    expect(byId["negative-provider-experience"]?.statement).toContain("51%");
    expect(byId["negative-provider-experience"]?.statement).toContain("39%");
    expect(byId["negative-provider-experience"]?.alsoPrintedOn).toContain(
      "page 3",
    );
    expect(byId["cost-delay"]?.printedPage).toBe("11");
    expect(byId["cost-delay"]?.statement).toContain("32%");
    expect(byId["cost-delay"]?.statement).toContain("25%");
    expect(byId["family-responsibilities"]?.printedPage).toBe("11");
    expect(byId["family-responsibilities"]?.statement).toContain("16%");
    expect(byId["family-responsibilities"]?.statement).toContain("10%");
    expect(byId["family-responsibilities"]?.statement).toContain(
      "could not find time because of family responsibilities",
    );
    expect(byId["diagnosis-wait"]?.printedPage).toBe("13");
    expect(byId["diagnosis-wait"]?.statement).toContain("22%");
    expect(byId["diagnosis-wait"]?.statement).toContain("14%");
    expect(byId["cost-delay-by-race"]?.printedPage).toBe("12");
    expect(byId["cost-delay-by-race"]?.statement).toContain("41%");
    expect(byId["cost-delay-by-race"]?.statement).toContain("35%");
    expect(byId["cost-delay-by-race"]?.statement).toContain("29%");
    expect(byId["cost-delay-by-race"]?.statement).toContain("past 12 months");
    expect(byId["cost-delay-by-race"]?.statement).toContain(
      "skipped or delayed needed care because of cost",
    );
    expect(byId["cost-delay-by-race"]?.alsoPrintedOn).toContain("page 11");
    expect(byId["pregnancy-mental-health"]?.printedPage).toBe("3");
    expect(byId["pregnancy-mental-health"]?.statement).toContain("54%");
    expect(byId["menopause-symptoms"]?.printedPage).toBe("5");
    expect(byId["menopause-symptoms"]?.statement).toContain("74%");
    expect(byId["work-impact"]?.printedPage).toBe("4");
    expect(byId["work-impact"]?.statement).toContain("42%");
    expect(byId["work-impact"]?.comparison).toContain("Not stated");
  });

  it("does not enter the verified dataset or scoring, valuation, or health economics", () => {
    for (const file of SOURCE_FILES) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toContain("dataset.verified");
      expect(source).not.toContain("catalyticVehicles");
    }
    for (const file of ISOLATED_FROM) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toContain("gallupPivotalSurvey");
      expect(source).not.toContain("GallupPivotalSurveyPanel");
    }
  });

  it("renders the figures as text with the full-report link", () => {
    const html = renderToStaticMarkup(<GallupPivotalSurveyPanel />);
    expect(html).toContain(GALLUP_PIVOTAL_LABEL);
    expect(html).toContain(GALLUP_PIVOTAL_REPORT_URL);
    expect(html).toContain("not clinical prevalence");
    expect(html).toContain('data-gallup-figure="cost-delay-by-race"');
    expect(html).toContain("Self-reported survey answer");
    expect(html).toContain("Cited figures");
    expect(html).toContain("overflow-y-auto");
    expect(html).toContain("<details");
    expect(html).not.toContain("dataset.verified");
  });
});

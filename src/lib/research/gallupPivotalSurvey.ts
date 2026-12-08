/**
 * Gallup–Pivotal Women’s Health Survey, cited as `cited_survey_2026`.
 *
 * Fielded July 14–22, 2026. These rows are self-reported survey answers.
 * They are not clinical prevalence, and they do not feed deal economics,
 * valuation, or health-economics parameters. Pivotal is not recorded here
 * as a capital vehicle.
 *
 * The only document link is the full report. Figures were read from that
 * PDF on December 8, 2026. Printed page numbers are the report's own page
 * numbers, not the PDF file index.
 */

import { isCitedOrAffinityTier } from "@/lib/research/heuristicProvenance";

export const GALLUP_PIVOTAL_TIER = "cited_survey_2026" as const;

export const GALLUP_PIVOTAL_LABEL = "Cited survey — not clinical prevalence";

/** Full report. Web references to these figures use this URL unchanged. */
export const GALLUP_PIVOTAL_REPORT_URL =
  "https://www.gallup.com/file/analytics/714584/gallup-pivotal-report.pdf";

export const GALLUP_PIVOTAL_READ_AT = "2026-12-08";

export const GALLUP_PIVOTAL_FIELD_START = "2026-07-14";
export const GALLUP_PIVOTAL_FIELD_END = "2026-07-22";

export interface GallupSurveyDesign {
  mode: string;
  sample: string;
  women: string;
  men: string;
  remainder: string;
  weighting: string;
  /** Stated on the introduction page. */
  introductionPage: string;
  /** Stated on the methodology page, including sampling-error margins. */
  methodologyPage: string;
  margins: string;
}

export const GALLUP_PIVOTAL_DESIGN: GallupSurveyDesign = {
  mode:
    "Web survey in English, using the probability-based Gallup Panel of U.S. adults.",
  sample: "5,232 U.S. adults aged 18 or older.",
  women: "3,845 respondents identified as women.",
  men: "1,296 respondents identified as men.",
  remainder:
    "The remaining respondents identified as nonbinary or did not answer the gender item. The report does not state that remainder as a count.",
  weighting:
    "Responses were weighted for unequal selection probability and nonresponse to represent the U.S. adult population.",
  introductionPage: "5",
  methodologyPage: "30",
  margins:
    "At the 95% confidence level, the margin of sampling error is ±1.7 percentage points for all adults, ±2.0 for women, and ±3.4 for men. Subgroup margins are higher.",
};

export interface GallupSurveyFigure {
  id: string;
  statement: string;
  population: string;
  comparison: string;
  /** Printed page that contains this statement. */
  printedPage: string;
  /** Other printed pages that restate part of the figure, when verified. */
  alsoPrintedOn: string;
  fieldStart: typeof GALLUP_PIVOTAL_FIELD_START;
  fieldEnd: typeof GALLUP_PIVOTAL_FIELD_END;
  measure: "self-reported";
}

export const GALLUP_PIVOTAL_FIGURES: readonly GallupSurveyFigure[] = [
  {
    id: "negative-provider-experience",
    statement:
      "51% of women, compared with 39% of men, agree they had at least one negative experience with healthcare providers in the past five years.",
    population: "Women in the Gallup–Pivotal Women’s Health Survey.",
    comparison: "Men in the same survey.",
    printedPage: "8",
    alsoPrintedOn:
      "Key findings on printed page 3 state 51% and 39% without the five-year words. Printed page 5 states the 51% figure for women over the past five years.",
    fieldStart: GALLUP_PIVOTAL_FIELD_START,
    fieldEnd: GALLUP_PIVOTAL_FIELD_END,
    measure: "self-reported",
  },
  {
    id: "cost-delay",
    statement:
      "32% of women, compared with 25% of men, skipped or delayed needed care in the past 12 months because of cost or an inability to afford it.",
    population: "Women in the Gallup–Pivotal Women’s Health Survey.",
    comparison: "Men in the same survey.",
    printedPage: "11",
    alsoPrintedOn:
      "Key findings on printed page 3 restate 32% and 25% as delaying care because it is too expensive, without the 12-month window.",
    fieldStart: GALLUP_PIVOTAL_FIELD_START,
    fieldEnd: GALLUP_PIVOTAL_FIELD_END,
    measure: "self-reported",
  },
  {
    id: "family-responsibilities",
    statement:
      "16% of women, compared with 10% of men, skipped or delayed needed care in the past 12 months because they could not find time because of family responsibilities.",
    population: "Women in the Gallup–Pivotal Women’s Health Survey.",
    comparison: "Men in the same survey.",
    printedPage: "11",
    alsoPrintedOn:
      "Key findings on printed page 3 say 16% of women and 10% of men reported that family caregiving responsibilities prevented them from seeking care.",
    fieldStart: GALLUP_PIVOTAL_FIELD_START,
    fieldEnd: GALLUP_PIVOTAL_FIELD_END,
    measure: "self-reported",
  },
  {
    id: "diagnosis-wait",
    statement:
      "22% of women, compared with 14% of men, say their diagnosis took a year or longer.",
    population: "Respondents whose most recent health condition was diagnosed.",
    comparison: "Men in that same diagnosed group.",
    printedPage: "13",
    alsoPrintedOn: "",
    fieldStart: GALLUP_PIVOTAL_FIELD_START,
    fieldEnd: GALLUP_PIVOTAL_FIELD_END,
    measure: "self-reported",
  },
  {
    id: "cost-delay-by-race",
    statement:
      "In the past 12 months, 41% of Hispanic women, 35% of Black women, and 29% of White women skipped or delayed needed care because of cost.",
    population: "Women in the Gallup–Pivotal Women’s Health Survey.",
    comparison: "Hispanic women, Black women, and White women.",
    printedPage: "12",
    alsoPrintedOn:
      "Printed page 12 states these shares as cost-related delays. The past-12-month skipped-or-delayed wording is the cost question on printed page 11.",
    fieldStart: GALLUP_PIVOTAL_FIELD_START,
    fieldEnd: GALLUP_PIVOTAL_FIELD_END,
    measure: "self-reported",
  },
  {
    id: "pregnancy-mental-health",
    statement:
      "Among women who gave birth in the past 20 years, 54% experienced a mental health challenge during pregnancy or in the year after birth.",
    population: "Women who gave birth in the past 20 years.",
    comparison: "Not stated for this figure.",
    printedPage: "3",
    alsoPrintedOn:
      "Printed page 5 states the same 54% for a mental health challenge during pregnancy or in the 12 months after birth.",
    fieldStart: GALLUP_PIVOTAL_FIELD_START,
    fieldEnd: GALLUP_PIVOTAL_FIELD_END,
    measure: "self-reported",
  },
  {
    id: "menopause-symptoms",
    statement:
      "74% of women aged 45 to 54 report current or past symptoms of menopause or perimenopause.",
    population: "Women aged 45 to 54.",
    comparison: "Not stated for this figure.",
    printedPage: "5",
    alsoPrintedOn:
      "Key findings on printed page 3 say nearly three in four women aged 45 to 54 report current or past menopause symptoms, without the 74% figure.",
    fieldStart: GALLUP_PIVOTAL_FIELD_START,
    fieldEnd: GALLUP_PIVOTAL_FIELD_END,
    measure: "self-reported",
  },
  {
    id: "work-impact",
    statement:
      "42% of women report that their health negatively affected their work or career in at least one way in the past five years.",
    population: "Women in the Gallup–Pivotal Women’s Health Survey.",
    comparison: "Not stated on printed page 4.",
    printedPage: "4",
    alsoPrintedOn:
      "Key findings on printed page 3 list 42% on work or career without the five-year window.",
    fieldStart: GALLUP_PIVOTAL_FIELD_START,
    fieldEnd: GALLUP_PIVOTAL_FIELD_END,
    measure: "self-reported",
  },
];

/** Fail closed when a figure is missing the fields the citation requires. */
export function assertGallupPivotalCatalog(): void {
  if (!isCitedOrAffinityTier(GALLUP_PIVOTAL_TIER)) {
    throw new Error("Gallup–Pivotal tier must stay on a cited_* label.");
  }
  if (!GALLUP_PIVOTAL_REPORT_URL.endsWith("/gallup-pivotal-report.pdf")) {
    throw new Error("Gallup–Pivotal figures link only to the full report PDF.");
  }
  if (GALLUP_PIVOTAL_FIGURES.length !== 8) {
    throw new Error(
      "Gallup–Pivotal catalog must keep the eight confirmed figures.",
    );
  }
  for (const figure of GALLUP_PIVOTAL_FIGURES) {
    if (
      figure.population.length === 0 ||
      figure.comparison.length === 0 ||
      figure.printedPage.length === 0 ||
      figure.statement.length === 0
    ) {
      throw new Error(`Gallup–Pivotal figure ${figure.id} is incomplete.`);
    }
    if (figure.measure !== "self-reported") {
      throw new Error(
        `Gallup–Pivotal figure ${figure.id} must stay self-reported.`,
      );
    }
    if (
      figure.fieldStart !== GALLUP_PIVOTAL_FIELD_START ||
      figure.fieldEnd !== GALLUP_PIVOTAL_FIELD_END
    ) {
      throw new Error(
        `Gallup–Pivotal figure ${figure.id} must keep the field dates.`,
      );
    }
  }
}

assertGallupPivotalCatalog();

/** Labels that keep a deal dossier's evidence, inference, and gaps distinct. */

export interface ReadingGuideItem {
  readonly id: "evidence" | "interpretation" | "unknown";
  readonly title: string;
  readonly body: string;
}

export const DEAL_READING_GUIDE: readonly ReadingGuideItem[] = [
  {
    id: "evidence",
    title: "Evidence",
    body:
      "Parties, dates, disclosed terms, and citations are the record. Open a source before treating a figure as final.",
  },
  {
    id: "interpretation",
    title: "Interpretation",
    body:
      "The strategic rationale and comparable tables are curated descriptions of this sample. They are not a forecast, a causal claim, or an investment recommendation.",
  },
  {
    id: "unknown",
    title: "Unknown",
    body:
      "Missing prices, adjustments, and contingent terms stay unknown. A linked trial appears only when a reviewer keyed a public citation, and that link does not establish clinical validity or acquisition causality.",
  },
];

export const NEXT_DILIGENCE_QUESTION =
  "Which filing states the final consideration, including adjustments and any contingent terms?";

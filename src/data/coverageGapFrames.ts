/**
 * External coverage frames and review candidates.
 * Cited reference counts only. Never merged into `dataset.verified.json`.
 * WOW Health forbids reproduction, so only aggregate counts are stored.
 */

import { AOA_DX_FRAME } from "@/lib/data/lacunaDataset/samplingFrame";

export interface CoverageFrame {
  readonly id: "wow" | "aoa" | "pitchbook";
  readonly name: string;
  readonly provenance: "cited_research";
  readonly url: string;
  readonly asOf: string;
  readonly scope: string;
  readonly referenceCount: number;
  readonly unit: string;
  readonly context?: string;
  readonly windowStart?: string;
  readonly windowEnd?: string;
  /** Lacuna deal ids matched by hand to rows in this frame. */
  readonly matchedDealIds?: readonly string[];
  readonly comparisonNote: string;
}

export const COVERAGE_FRAMES: readonly CoverageFrame[] = [
  {
    id: "wow",
    name: "WOW Health M&A and deals",
    provenance: "cited_research",
    url: "https://www.wowhealth.co/funding/deals-ma",
    asOf: "2026-12-28",
    scope: "Entries dated June 2025 to November 2026",
    referenceCount: 63,
    unit: "entries",
    windowStart: "2025-06-01",
    windowEnd: "2026-11-30",
    matchedDealIds: [
      "deal18",
      "deal62",
      "deal63",
      "deal64",
      "deal66",
      "deal67",
      "deal69",
      "deal70",
      "deal71",
    ],
    comparisonNote:
      "Matched by hand against the public list. The frame mixes deal types.",
  },
  {
    id: "aoa",
    name: AOA_DX_FRAME.name,
    provenance: "cited_research",
    url:
      "https://aoadx.com/wp-content/uploads/2026/01/Follow-the-Exits-Womens-Health-Jan-2026.pdf",
    asOf: "2026-01-13",
    scope: "Announced exits from 2000 to 2024, acquisitions and IPOs",
    referenceCount: AOA_DX_FRAME.referenceCount,
    unit: "exits",
    windowStart: `${AOA_DX_FRAME.startYear}-01-01`,
    windowEnd: `${AOA_DX_FRAME.endYear}-12-31`,
    comparisonNote:
      "Counts Lacuna deals in the same window. Rows are not matched one by one.",
  },
  {
    id: "pitchbook",
    name: "PitchBook FemTech",
    provenance: "cited_research",
    url: "https://pitchbook.com/profiles/industry/femtech",
    asOf: "2026-12-28",
    scope: "FemTech industry profile, all years",
    referenceCount: 947,
    unit: "exits",
    context: "3,137 companies and 9,910 deals of every kind",
    comparisonNote:
      "Counts every Lacuna deal for scale. Rows are not matched one by one.",
  },
];

export interface CoverageGapCandidate {
  readonly target: string;
  readonly acquirer: string;
  /** YYYY-MM of the public announcement. */
  readonly announced: string;
  readonly title: string;
  readonly url: string;
}

/** Public announcements held for human review. Never promoted automatically. */
export const COVERAGE_GAP_CANDIDATES: readonly CoverageGapCandidate[] = [
  {
    target: "Every Mother",
    acquirer: "Wildflower Health",
    announced: "2026-07",
    title: "Wildflower Health Acquires Every Mother",
    url:
      "https://www.businesswire.com/news/home/20260721800224/en/Wildflower-Health-Acquires-Every-Mother-Expanding-Access-to-Core-Pelvic-Floor-Care-Across-Pregnancy-Postpartum-and-Midlife",
  },
  {
    target: "Adore Fertility",
    acquirer: "Pinnacle Fertility",
    announced: "2026-06",
    title:
      "Pinnacle Fertility Expands into South Carolina with Adore Fertility",
    url:
      "https://www.pinnaclefertility.com/blog/pinnacle-fertility-expands-into-south-carolina-with-addition-of-adore-fertility/",
  },
  {
    target: "Hologic",
    acquirer: "Blackstone and TPG",
    announced: "2025-10",
    title: "Hologic to be Acquired by Blackstone and TPG",
    url:
      "https://www.hologic.com/about/press-release/hologic-be-acquired-blackstone-and-tpg-79-share",
  },
  {
    target: "iCAD",
    acquirer: "RadNet",
    announced: "2025-04",
    title: "RadNet to Acquire iCAD",
    url:
      "https://www.sec.gov/Archives/edgar/data/790526/000168316825002591/radnet_ex9901.htm",
  },
];

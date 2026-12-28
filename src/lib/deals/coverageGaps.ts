import {
  COVERAGE_FRAMES,
  COVERAGE_GAP_CANDIDATES,
  type CoverageFrame,
  type CoverageGapCandidate,
} from "@/data/coverageGapFrames";
import { formatDealDate } from "./formatDealDate";

interface CoverageDeal {
  readonly id: string;
  readonly targetName: string;
  readonly announcedDate: string;
}

export interface CoverageFrameRow extends CoverageFrame {
  readonly lacunaCount: number;
  readonly gapCount: number;
  readonly lacunaLabel: string;
  readonly referenceLabel: string;
  readonly gapLabel: string;
  readonly asOfLabel: string;
}

export interface CoverageGapRow extends CoverageGapCandidate {
  readonly announcedLabel: string;
  readonly windows: string;
}

export interface CoverageGapList {
  readonly publishedOn: string;
  readonly publishedLabel: string;
  readonly cadence: "daily";
  readonly promotion: "human_review_only";
  readonly frames: readonly CoverageFrameRow[];
  readonly candidates: readonly CoverageGapRow[];
}

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

function inWindow(frame: CoverageFrame, date: string): boolean {
  if (frame.windowStart && date < frame.windowStart) return false;
  if (frame.windowEnd && date > frame.windowEnd) return false;
  return true;
}

function normalize(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function isStored(
  candidate: CoverageGapCandidate,
  deals: readonly CoverageDeal[],
) {
  const target = normalize(candidate.target);
  return deals.some((deal) => {
    const stored = normalize(deal.targetName);
    return stored === target || stored.startsWith(`${target} `);
  });
}

function monthLabel(yearMonth: string): string {
  const [year, month] = yearMonth.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, month! - 1, 1)));
}

/**
 * Daily coverage-gap list against cited external frames.
 * Read-only: candidates stay outside the verified dataset until a person
 * promotes one through the review console.
 */
export function buildCoverageGapList(
  deals: readonly CoverageDeal[],
  publishedOn: string,
): CoverageGapList {
  const ids = new Set(deals.map((deal) => deal.id));
  const frames = COVERAGE_FRAMES.map((frame): CoverageFrameRow => {
    const lacunaCount = frame.matchedDealIds
      ? frame.matchedDealIds.filter((id) => ids.has(id)).length
      : deals.filter((deal) => inWindow(frame, deal.announcedDate)).length;
    const gapCount = Math.max(0, frame.referenceCount - lacunaCount);
    return {
      ...frame,
      lacunaCount,
      gapCount,
      lacunaLabel: `${formatCount(lacunaCount)} Lacuna ${
        frame.matchedDealIds ? "matched deals" : "deals"
      }`,
      referenceLabel: `${formatCount(frame.referenceCount)} ${frame.unit}`,
      gapLabel: frame.matchedDealIds
        ? `${formatCount(gapCount)} ${frame.unit} without a Lacuna match`
        : `${formatCount(gapCount)} ${frame.unit} beyond the Lacuna count`,
      asOfLabel: formatDealDate(frame.asOf),
    };
  });
  const candidates = COVERAGE_GAP_CANDIDATES
    .filter((candidate) => !isStored(candidate, deals))
    .map((candidate): CoverageGapRow => ({
      ...candidate,
      announcedLabel: monthLabel(candidate.announced),
      windows: COVERAGE_FRAMES
        .filter((frame) =>
          frame.windowStart && inWindow(frame, `${candidate.announced}-01`)
        )
        .map((frame) => `Inside the ${frame.name} date window`)
        .join(". "),
    }));
  return {
    publishedOn,
    publishedLabel: formatDealDate(publishedOn),
    cadence: "daily",
    promotion: "human_review_only",
    frames,
    candidates,
  };
}

/** UTC calendar day used to stamp the daily list. */
export function publicationDay(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

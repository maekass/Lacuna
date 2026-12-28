export type FundingRoundStage =
  | "student"
  | "pre_seed"
  | "seed"
  | "series_a"
  | "series_b"
  | "series_c"
  | "late_stage";

const OUTCOME =
  /\b(?:acqui\w*|licen[cs]\w*|under agreement|scheme of arrangement|pending close|merge[dr]?|terminated|spac|ipo|public|listed|divest\w*|spin[- ]?off|spun off|take[- ]private|bankrupt\w*|shut ?down|wound down)\b/i;

const ROUND_PATTERNS: readonly (readonly [FundingRoundStage, RegExp])[] = [
  ["late_stage", /\bseries\s+[d-h]\b|\blate[\s-]stage\b|\bpre-ipo\b/i],
  ["series_c", /\bseries\s+c\b/i],
  ["series_b", /\bseries\s+b\b/i],
  ["series_a", /\bseries\s+a\b/i],
  ["pre_seed", /\bpre[\s-]?seed\b/i],
  ["seed", /\bseed\b/i],
  ["student", /\bstudent\b/i],
];

/** True when a catalog stage string records a deal or listing outcome. */
export function isOutcomeStage(stage: string): boolean {
  return OUTCOME.test(stage.replace(/\bpre-ipo\b/gi, " "));
}

/**
 * The recognized venture funding stage in a catalog stage string.
 * Null for outcome labels and for anything unrecognized, including bare
 * "Private".
 */
export function fundingRoundStage(stage: string): FundingRoundStage | null {
  if (!stage.trim() || isOutcomeStage(stage)) return null;
  for (const [key, pattern] of ROUND_PATTERNS) {
    if (pattern.test(stage)) return key;
  }
  return null;
}

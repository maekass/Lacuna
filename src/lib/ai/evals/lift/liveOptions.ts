/**
 * Checks on live-run options, made before any paid request is sent.
 * Eval harness only. Production inference never imports this.
 */
import { resolve } from "node:path";

/** `runEvidenceAsk` gives each inference attempt this long, queue time included. */
export const EVIDENCE_ASK_TIMEOUT_MS = 20_000;

/**
 * Live runs write up to four files. Two flags pointing at one file would let a
 * later write replace an earlier one, for example the manifest replacing the
 * recorded responses that a replay depends on.
 */
export function assertDistinctOutputPaths(
  outputs: Record<string, string | undefined>,
): void {
  const seen = new Map<string, string>();
  for (const [flag, path] of Object.entries(outputs)) {
    if (!path) continue;
    const resolved = resolve(path);
    const earlier = seen.get(resolved);
    if (earlier) {
      throw new Error(
        `${earlier} and ${flag} point at the same file (${path}). Give each output its own path.`,
      );
    }
    seen.set(resolved, flag);
  }
}

/**
 * Pacing delays dispatch but the inference timeout keeps running. With several
 * workers queued behind one pace, a request can time out before it is sent and
 * be recorded as a provider error. Reject combinations where the worst queue
 * wait (one pace interval per worker) takes more than half the timeout.
 */
export function assertPaceFitsTimeout(options: {
  paceMs: number;
  concurrency: number;
  timeoutMs?: number;
}): void {
  const { paceMs, concurrency } = options;
  if (!Number.isFinite(paceMs) || paceMs < 0) {
    throw new Error("--pace-ms must be a non-negative number.");
  }
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error("--concurrency must be a positive integer.");
  }
  const budget = (options.timeoutMs ?? EVIDENCE_ASK_TIMEOUT_MS) / 2;
  if (paceMs * concurrency > budget) {
    throw new Error(
      `--pace-ms ${paceMs} with --concurrency ${concurrency} can queue a request for ${
        paceMs * concurrency
      } ms, more than half the ${
        options.timeoutMs ?? EVIDENCE_ASK_TIMEOUT_MS
      } ms inference timeout. Lower the concurrency or the pace.`,
    );
  }
}

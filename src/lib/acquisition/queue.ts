/** Central priority queue shared by every swarm. */

import {
  type AcquisitionRequest,
  acquisitionRequestSchema,
  type AcquisitionResult,
  type ParsedRequest,
  PRIORITIES,
} from "./contracts";
import type { AcquisitionErrorCode } from "./errors";
import type { AgentGateway } from "./gateway";
import { channelOf } from "./routing";
import { resolveSource } from "./sources";

const HALTING: ReadonlySet<AcquisitionErrorCode> = new Set([
  "kill_switch",
  "paid_exposure",
  "ledger_unavailable",
]);
const PROVIDER_HALTING: ReadonlySet<AcquisitionErrorCode> = new Set([
  "disabled",
  "entitlement_unknown",
  "entitlement_exhausted",
  "missing_credentials",
  "circuit_open",
  "rate_limited",
  "run_cap",
]);

export interface QueueItem {
  gateway: AgentGateway;
  request: AcquisitionRequest;
}

export interface QueueOutcome {
  requestId: string;
  sharedWith: string[];
  result: AcquisitionResult | null;
  skipped: "halted" | "credit_cap" | null;
}

const REQUEST_REFUSALS: ReadonlySet<AcquisitionErrorCode> = new Set([
  "unauthorized_agent",
  "gap_not_documented",
  "mission_rejected",
  "invalid_request",
]);

interface Candidate {
  gateway: AgentGateway;
  request: ParsedRequest;
}

interface Entry {
  candidates: Candidate[];
  order: number;
  sourceRank: number;
}

/** Merge overlapping requests and run them in priority order. */
export async function drainQueue(
  items: readonly QueueItem[],
  creditCap: number,
  isCached: (request: AcquisitionRequest) => Promise<boolean> = () =>
    Promise.resolve(false),
): Promise<QueueOutcome[]> {
  const merged = new Map<string, Entry>();
  items.forEach((item, order) => {
    const parsed = acquisitionRequestSchema.safeParse(item.request);
    const request = parsed.success
      ? parsed.data
      : (item.request as ParsedRequest);
    let identity = `invalid:${order}`;
    let sourceRank = 99;
    if (parsed.success) {
      try {
        const source = resolveSource(request.url);
        identity = `${channelOf(request)}|${source.canonicalUrl}`;
        sourceRank = source.policy.rank;
      } catch {
        identity = `invalid:${order}`;
      }
    }
    const held = merged.get(identity) ?? { candidates: [], order, sourceRank };
    held.candidates.push({ gateway: item.gateway, request });
    merged.set(identity, held);
  });
  for (const [identity, entry] of merged) {
    const paid = identity.startsWith("brightdata_fetch_api|");
    const gapless = (c: Candidate) => (paid && !c.request.gap ? 1 : 0);
    entry.candidates.sort((a, b) =>
      gapless(a) - gapless(b) ||
      (PRIORITIES[a.request.priority] ?? 99) -
        (PRIORITIES[b.request.priority] ?? 99)
    );
  }
  const rank = (c: Candidate) => PRIORITIES[c.request.priority] ?? 99;
  const priority = (e: Entry) => rank(e.candidates[0]);
  const ordered = [...merged.entries()].sort(([, a], [, b]) =>
    priority(a) - priority(b) || a.sourceRank - b.sourceRank ||
    a.order - b.order
  );
  const outcomes: QueueOutcome[] = [];
  let spent = 0;
  let halted = false;
  let providerHalted = false;
  let limitedFrom = Infinity;
  for (const [identity, entry] of ordered) {
    const ids = entry.candidates.map((c) => c.request.id);
    const outcome = (at: number) => ({
      requestId: ids[at],
      sharedWith: ids.filter((_, i) => i !== at),
    });
    if (halted) {
      outcomes.push({ ...outcome(0), result: null, skipped: "halted" });
      continue;
    }
    const paid = identity.startsWith("brightdata_fetch_api|");
    if (paid) {
      const blocked = providerHalted || priority(entry) >= limitedFrom;
      const capped = spent >= creditCap;
      if (
        (blocked || capped) && !(await isCached(entry.candidates[0].request))
      ) {
        outcomes.push({
          ...outcome(0),
          result: null,
          skipped: blocked ? "halted" : "credit_cap",
        });
        continue;
      }
    }
    // A refusal specific to one requester leaves the result to the next one.
    let at = 0;
    let result: AcquisitionResult;
    for (;;) {
      const candidate = entry.candidates[at];
      result = await candidate.gateway.acquire(candidate.request);
      spent += result.creditsSpent;
      if (
        result.ok || !REQUEST_REFUSALS.has(result.error.code) ||
        at === entry.candidates.length - 1
      ) break;
      at += 1;
      if (paid && rank(entry.candidates[at]) >= limitedFrom) {
        at -= 1;
        break;
      }
    }
    outcomes.push({ ...outcome(at), result, skipped: null });
    if (result.ok) continue;
    const code = result.error.code;
    if (HALTING.has(code)) halted = true;
    else if (paid && PROVIDER_HALTING.has(code)) providerHalted = true;
    else if (paid && (code === "daily_limit" || code === "monthly_limit")) {
      limitedFrom = Math.min(limitedFrom, rank(entry.candidates[at]));
    }
  }
  return outcomes;
}

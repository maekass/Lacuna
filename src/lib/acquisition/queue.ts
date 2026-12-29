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

interface Entry {
  gateway: AgentGateway;
  request: ParsedRequest;
  sharedWith: string[];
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
    const held = merged.get(identity);
    if (!held) {
      merged.set(identity, {
        gateway: item.gateway,
        request,
        sharedWith: [],
        order,
        sourceRank,
      });
      return;
    }
    const replace = request.gap || !held.request.gap
      ? (request.gap && !held.request.gap) ||
        PRIORITIES[request.priority] < PRIORITIES[held.request.priority]
      : false;
    if (replace) {
      merged.set(identity, {
        gateway: item.gateway,
        request,
        sharedWith: [...held.sharedWith, held.request.id],
        order: held.order,
        sourceRank,
      });
    } else {
      held.sharedWith.push(request.id);
    }
  });
  const priority = (e: Entry) => PRIORITIES[e.request.priority] ?? 99;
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
    const base = { requestId: entry.request.id, sharedWith: entry.sharedWith };
    if (halted) {
      outcomes.push({ ...base, result: null, skipped: "halted" });
      continue;
    }
    const paid = identity.startsWith("brightdata_fetch_api|");
    if (paid) {
      const blocked = providerHalted || priority(entry) >= limitedFrom;
      const capped = spent >= creditCap;
      if ((blocked || capped) && !(await isCached(entry.request))) {
        outcomes.push({
          ...base,
          result: null,
          skipped: blocked ? "halted" : "credit_cap",
        });
        continue;
      }
    }
    const result = await entry.gateway.acquire(entry.request);
    spent += result.creditsSpent;
    outcomes.push({ ...base, result, skipped: null });
    if (result.ok) continue;
    const code = result.error.code;
    if (HALTING.has(code)) halted = true;
    else if (paid && PROVIDER_HALTING.has(code)) providerHalted = true;
    else if (paid && (code === "daily_limit" || code === "monthly_limit")) {
      limitedFrom = Math.min(limitedFrom, priority(entry));
    }
  }
  return outcomes;
}

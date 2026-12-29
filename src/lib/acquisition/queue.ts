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
import { resolveSource, sourceById } from "./sources";

const HALTING: ReadonlySet<AcquisitionErrorCode> = new Set([
  "kill_switch",
  "entitlement_unknown",
  "entitlement_exhausted",
  "paid_exposure",
  "monthly_limit",
  "missing_credentials",
  "ledger_unavailable",
  "circuit_open",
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
        const channel = request.channel === "auto"
          ? (source.policy.directApi ? "official" : "brightdata")
          : request.channel;
        identity = `${channel}|${source.canonicalUrl}`;
        sourceRank = sourceById(source.policy.id)?.rank ?? 99;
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
    if (PRIORITIES[request.priority] < PRIORITIES[held.request.priority]) {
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
  const ordered = [...merged.entries()].sort(([, a], [, b]) =>
    (PRIORITIES[a.request.priority] ?? 99) -
      (PRIORITIES[b.request.priority] ?? 99) ||
    a.sourceRank - b.sourceRank ||
    a.order - b.order
  );
  const outcomes: QueueOutcome[] = [];
  let spent = 0;
  let halted = false;
  for (const [identity, entry] of ordered) {
    const base = { requestId: entry.request.id, sharedWith: entry.sharedWith };
    if (halted) {
      outcomes.push({ ...base, result: null, skipped: "halted" });
      continue;
    }
    const paid = identity.startsWith("brightdata|");
    if (paid && spent >= creditCap) {
      outcomes.push({ ...base, result: null, skipped: "credit_cap" });
      continue;
    }
    const result = await entry.gateway.acquire(entry.request);
    spent += result.creditsSpent;
    outcomes.push({ ...base, result, skipped: null });
    if (!result.ok && HALTING.has(result.error.code)) halted = true;
  }
  return outcomes;
}

/** Persistent usage ledger, cache and evidence storage. */

import type { EntitlementSnapshot, UsageTotals } from "./budget";
import type { EvidenceRecord } from "./contracts";
import { sha256 } from "./security";

export const GENESIS_HASH = "0".repeat(64);

export type LedgerKind =
  | "reservation"
  | "outcome"
  | "attempt"
  | "cache_hit"
  | "deduplicated"
  | "entitlement"
  | "alert"
  | "incident"
  | "kill_switch"
  | "review";

export interface LedgerEvent {
  seq: number;
  kind: LedgerKind;
  at: number;
  key: string;
  credits: number;
  detail: Record<string, unknown>;
  prevHash: string;
  hash: string;
}

export interface ControlState {
  killed: boolean;
  killReason: string | null;
  failures: number;
  circuitOpenUntil: number;
}

export interface CacheEntry {
  key: string;
  recordId: string;
  content: string;
  storedAt: number;
  expiresAt: number;
}

export interface LearningRecord {
  version: number;
  createdAt: string;
  prevHash: string;
  hash: string;
  findings: {
    kind: string;
    subject: string;
    count: number;
    recommendation: string;
  }[];
}

export interface ReservationInput {
  id: string;
  at: number;
  key: string;
  credits: number;
  detail: Record<string, unknown>;
}

/**
 * Storage contract. Implementations must run `reserve` atomically across every
 * process that shares the store.
 */
export interface AcquisitionStore {
  readonly durable: boolean;
  control(): Promise<ControlState>;
  setKilled(killed: boolean, reason: string, at: number): Promise<void>;
  recordFailure(
    at: number,
    threshold: number,
    cooldownMs: number,
  ): Promise<void>;
  recordSuccess(): Promise<void>;
  /** Evaluate and insert a reservation while holding the shared lock. */
  reserve<T>(
    input: ReservationInput,
    entitlement: EntitlementSnapshot,
    decide: (control: ControlState, usage: UsageTotals) => T,
  ): Promise<T>;
  settle(
    reservationId: string,
    at: number,
    ok: boolean,
    detail: Record<string, unknown>,
  ): Promise<void>;
  usage(
    at: number,
    entitlement: EntitlementSnapshot | null,
  ): Promise<UsageTotals>;
  append(
    kind: LedgerKind,
    key: string,
    at: number,
    detail: Record<string, unknown>,
  ): Promise<void>;
  events(since: number): Promise<LedgerEvent[]>;
  getCache(key: string): Promise<CacheEntry | null>;
  putCache(entry: CacheEntry): Promise<void>;
  claimLease(
    key: string,
    owner: string,
    at: number,
    ttlMs: number,
  ): Promise<boolean>;
  releaseLease(key: string, owner: string): Promise<void>;
  saveEvidence(record: EvidenceRecord, content: string): Promise<number>;
  latestEvidence(id: string): Promise<EvidenceRecord | null>;
  evidenceContent(id: string): Promise<string | null>;
  listEvidence(): Promise<EvidenceRecord[]>;
  appendLearning(record: LearningRecord): Promise<void>;
  latestLearning(): Promise<LearningRecord | null>;
}

/** Hash-chain a ledger event to its predecessor. */
export function chainEvent(
  previous: Pick<LedgerEvent, "seq" | "hash"> | null,
  kind: LedgerKind,
  key: string,
  at: number,
  credits: number,
  detail: Record<string, unknown>,
): LedgerEvent {
  const base = {
    seq: (previous?.seq ?? 0) + 1,
    kind,
    at,
    key,
    credits,
    detail: stableDetail(detail),
    prevHash: previous?.hash ?? GENESIS_HASH,
  };
  return { ...base, hash: sha256(JSON.stringify(base)) };
}

function stableDetail(
  detail: Record<string, unknown>,
): Record<string, unknown> {
  const sorted = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sorted);
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const name of Object.keys(value).sort()) {
        const item = (value as Record<string, unknown>)[name];
        if (item !== undefined) out[name] = sorted(item);
      }
      return out;
    }
    return value;
  };
  return sorted(detail) as Record<string, unknown>;
}

/** Return the first broken sequence number in a hash chain, or null. */
export function verifyChain(events: readonly LedgerEvent[]): number | null {
  let previous: LedgerEvent | null = null;
  for (const event of events) {
    const expected = chainEvent(
      previous ??
        (event.seq === 1 ? null : { seq: event.seq - 1, hash: event.prevHash }),
      event.kind,
      event.key,
      event.at,
      event.credits,
      event.detail,
    );
    if (
      expected.hash !== event.hash || expected.prevHash !== event.prevHash ||
      expected.seq !== event.seq
    ) {
      return event.seq;
    }
    previous = event;
  }
  return null;
}

/** Persistent usage ledger, cache and evidence storage. */

import {
  dayKey,
  type EntitlementSnapshot,
  monthKey,
  USAGE_LAG_MS,
  type UsageTotals,
} from "./budget";
import { type EvidenceRecord, evidenceRecordSchema } from "./contracts";
import { AcquisitionError } from "./errors";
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
  | "drift_acknowledged"
  | "review"
  | "refusal"
  | "evidence";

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
    runs?: number;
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
  recordSuccess(at: number): Promise<void>;
  /**
   * Evaluate and insert a reservation while holding the shared lock. When
   * `clock` is given, the reservation time is read after the lock is held.
   */
  reserve<T>(
    input: ReservationInput,
    entitlement: EntitlementSnapshot,
    decide: (control: ControlState, usage: UsageTotals, at: number) => T,
    clock?: () => number,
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
  /** Contiguous events starting at the first one at or after `since`. */
  events(since: number, kind?: LedgerKind): Promise<LedgerEvent[]>;
  /** Check the ledger chain, its anchored tail and the reservation totals. */
  audit(): Promise<string[]>;
  getCache(key: string): Promise<CacheEntry | null>;
  putCache(entry: CacheEntry): Promise<void>;
  claimLease(
    key: string,
    owner: string,
    at: number,
    ttlMs: number,
  ): Promise<boolean>;
  releaseLease(key: string, owner: string): Promise<void>;
  /** Store a newly acquired record with its ledger event. */
  saveEvidence(
    record: EvidenceRecord,
    content: string,
    at: number,
  ): Promise<EvidenceRecord>;
  /**
   * Atomically write new revisions. Each entry carries the revision it was
   * read at and fails with `write_conflict` when that revision moved.
   */
  reviseEvidence(
    records: readonly EvidenceRecord[],
    at: number,
    detail: Record<string, unknown>,
  ): Promise<EvidenceRecord[]>;
  latestEvidence(id: string): Promise<EvidenceRecord | null>;
  evidenceContent(id: string): Promise<string | null>;
  /** Latest revision of each record expiring after `expiringAfter`. */
  listEvidence(expiringAfter?: number): Promise<EvidenceRecord[]>;
  /** Most recently retrieved record for one channel and canonical URL. */
  previousEvidence(sourceKey: string): Promise<EvidenceRecord | null>;
  /** Number of reservations that were never settled, in any month. */
  unsettledReservations(): Promise<number>;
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

/** Shared accounting of reservations for both stores. */
export function usageTotals(
  rows: readonly { at: number; credits: number; settledAt: number | null }[],
  at: number,
  entitlement: EntitlementSnapshot | null,
): UsageTotals {
  const totals = { day: 0, month: 0, unreflected: 0, lastMinute: 0 };
  const day = dayKey(at);
  const month = monthKey(at);
  for (const r of rows) {
    if (r.at > at - 60_000) totals.lastMinute += 1;
    if (monthKey(r.at) !== month) continue;
    totals.month += r.credits;
    if (dayKey(r.at) === day) totals.day += r.credits;
    if (
      entitlement && (r.settledAt === null ||
        r.settledAt >= entitlement.observedAt - USAGE_LAG_MS)
    ) totals.unreflected += r.credits;
  }
  return totals;
}

/** Start of the rows that `usageTotals` needs. */
export function usageWindowStart(at: number): number {
  return Math.min(Date.parse(`${monthKey(at)}-01T00:00:00Z`), at - 60_000);
}

const IMMUTABLE: readonly (keyof EvidenceRecord)[] = [
  "schemaVersion",
  "id",
  "canonicalUrl",
  "finalUrl",
  "sourceId",
  "sourceOrganization",
  "retrievedAt",
  "contentHash",
  "acquisitionMethod",
  "acquisitionGap",
  "extraction",
  "agentId",
  "swarm",
  "priority",
  "objective",
  "materiality",
  "evidenceClassification",
  "expiresAt",
  "freshnessHours",
];

/** Prepare the first revision of a record. */
export function firstRevision(record: EvidenceRecord): EvidenceRecord {
  return evidenceRecordSchema.parse({ ...record, revision: 1 });
}

/** Prepare the next revision and keep provenance immutable. */
export function nextRevision(
  current: EvidenceRecord | null,
  next: EvidenceRecord,
): EvidenceRecord {
  if (!current || current.revision !== next.revision) {
    throw new AcquisitionError("write_conflict", "Evidence record changed");
  }
  for (const field of IMMUTABLE) {
    if (JSON.stringify(current[field]) !== JSON.stringify(next[field])) {
      throw new AcquisitionError(
        "provenance_incomplete",
        `Evidence ${field} cannot change`,
      );
    }
  }
  if (
    current.publicationDate !== null &&
    current.publicationDate !== next.publicationDate
  ) {
    throw new AcquisitionError(
      "provenance_incomplete",
      "Evidence publicationDate cannot change",
    );
  }
  return evidenceRecordSchema.parse({ ...next, revision: next.revision + 1 });
}

/** Hash a learning record body. */
export function learningHash(record: Omit<LearningRecord, "hash">): string {
  return sha256(JSON.stringify(stableDetail({
    version: record.version,
    createdAt: record.createdAt,
    prevHash: record.prevHash,
    findings: record.findings,
  })));
}

/** Require the next learning record to extend the chain. */
export function checkLearning(
  previous: LearningRecord | null,
  next: LearningRecord,
): void {
  if (next.version !== (previous?.version ?? 0) + 1) {
    throw new AcquisitionError("write_conflict", "Learning version conflict");
  }
  if (
    next.prevHash !== (previous?.hash ?? GENESIS_HASH) ||
    next.hash !== learningHash(next)
  ) {
    throw new AcquisitionError(
      "provenance_incomplete",
      "Learning record hash is invalid",
    );
  }
}

/** Return the first broken sequence number in a hash chain, or null. */
export function verifyChain(
  events: readonly LedgerEvent[],
  previousStart: Pick<LedgerEvent, "seq" | "hash"> | null = null,
): number | null {
  let previous = previousStart;
  for (const event of events) {
    const expected = chainEvent(
      previous,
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

/** Summarize integrity failures for a ledger read from genesis. */
export function auditLedger(
  events: readonly LedgerEvent[],
  tail: { seq: number; hash: string },
  reserved: number,
): string[] {
  const out: string[] = [];
  const broken = verifyChain(events);
  if (broken !== null) out.push(`Ledger chain breaks at ${broken}`);
  const last = events.at(-1);
  if (
    (last?.seq ?? 0) !== tail.seq || (last?.hash ?? GENESIS_HASH) !== tail.hash
  ) {
    out.push("Ledger tail does not match its anchor");
  }
  const logged = events.filter((e) => e.kind === "reservation")
    .reduce((n, e) => n + e.credits, 0);
  if (logged !== reserved) {
    out.push("Reservation totals differ from the ledger");
  }
  return out;
}

/** Channel and URL identity of an evidence record. */
export function sourceKey(
  record: Pick<EvidenceRecord, "acquisitionMethod" | "canonicalUrl">,
): string {
  return sha256(`${record.acquisitionMethod}|${record.canonicalUrl}`);
}

/** Digest of one stored evidence revision. */
export function revisionDigest(record: EvidenceRecord): string {
  return sha256(JSON.stringify(stableDetail({ ...record })));
}

/** Latest revision of each evidence record as the ledger recorded it. */
export function evidenceHeads(
  events: readonly LedgerEvent[],
): Map<string, { revision: number; digest: unknown }> {
  const heads = new Map<string, { revision: number; digest: unknown }>();
  for (const e of events) {
    if (e.kind !== "evidence" && e.kind !== "review") continue;
    heads.set(e.key, {
      revision: e.kind === "evidence" ? 1 : Number(e.detail.revision),
      digest: e.detail.recordDigest,
    });
  }
  return heads;
}

/** First broken learning version, or null when the chain is intact. */
export function verifyLearning(records: readonly LearningRecord[]):
  | number
  | null {
  let previous: LearningRecord | null = null;
  for (const record of records) {
    try {
      if (!Array.isArray(record.findings)) throw new Error("shape");
      checkLearning(previous, record);
    } catch {
      return previous ? previous.version + 1 : 1;
    }
    previous = record;
  }
  return null;
}

/** Return the latest learning record after checking the whole chain. */
export function verifiedLearning(
  records: readonly LearningRecord[],
): LearningRecord | null {
  if (verifyLearning(records) !== null) {
    throw new AcquisitionError(
      "provenance_incomplete",
      "Learning history is invalid",
    );
  }
  return records.at(-1) ?? null;
}

/** Most recent production record among versions of one source. */
export function pickPrevious(
  records: readonly EvidenceRecord[],
): EvidenceRecord | null {
  return records.filter((r) => !r.flags.includes("benchmark_sample"))
    .sort((a, b) => b.retrievedAt.localeCompare(a.retrievedAt))[0] ?? null;
}

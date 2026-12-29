/**
 * In-memory store for offline evaluation and tests. It is not durable, and the
 * live gateway refuses it.
 */

import {
  dayKey,
  type EntitlementSnapshot,
  monthKey,
  type UsageTotals,
} from "./budget";
import type { EvidenceRecord } from "./contracts";
import { AcquisitionError } from "./errors";
import {
  type AcquisitionStore,
  type CacheEntry,
  chainEvent,
  type ControlState,
  type LearningRecord,
  type LedgerEvent,
  type LedgerKind,
  type ReservationInput,
} from "./ledger";

/** Create a process-local store. */
export function createMemoryStore(): AcquisitionStore {
  const control: ControlState = {
    killed: false,
    killReason: null,
    failures: 0,
    circuitOpenUntil: 0,
  };
  const events: LedgerEvent[] = [];
  const reservations: (ReservationInput & { settledAt: number | null })[] = [];
  const cache = new Map<string, CacheEntry>();
  const leases = new Map<string, { owner: string; until: number }>();
  const evidence = new Map<
    string,
    { content: string; versions: EvidenceRecord[] }
  >();
  const learning: LearningRecord[] = [];

  const push = (
    kind: LedgerKind,
    key: string,
    at: number,
    credits: number,
    detail: Record<string, unknown>,
  ) => {
    events.push(
      chainEvent(events.at(-1) ?? null, kind, key, at, credits, detail),
    );
  };
  const totals = (
    at: number,
    entitlement: EntitlementSnapshot | null,
  ): UsageTotals => {
    const sum = (keep: (r: (typeof reservations)[number]) => boolean) =>
      reservations.filter(keep).reduce((total, r) => total + r.credits, 0);
    return {
      day: sum((r) => dayKey(r.at) === dayKey(at)),
      month: sum((r) => monthKey(r.at) === monthKey(at)),
      unreflected: entitlement
        ? sum((r) =>
          monthKey(r.at) === monthKey(at) &&
          (r.settledAt === null || r.settledAt >= entitlement.observedAt)
        )
        : 0,
      lastMinute: reservations.filter((r) => r.at > at - 60_000).length,
    };
  };
  const clone = <T>(value: T): T => structuredClone(value);

  return {
    durable: false,
    control: () => Promise.resolve({ ...control }),
    setKilled: (killed, reason, at) => {
      control.killed = killed;
      control.killReason = killed ? reason : null;
      push("kill_switch", "control", at, 0, { killed, reason });
      return Promise.resolve();
    },
    recordFailure: (at, threshold, cooldownMs) => {
      control.failures += 1;
      if (control.failures >= threshold) {
        control.circuitOpenUntil = at + cooldownMs;
      }
      return Promise.resolve();
    },
    recordSuccess: () => {
      control.failures = 0;
      control.circuitOpenUntil = 0;
      return Promise.resolve();
    },
    reserve: (input, entitlement, decide) => {
      try {
        const result = decide({ ...control }, totals(input.at, entitlement));
        if (reservations.some((r) => r.id === input.id)) {
          throw new AcquisitionError(
            "invalid_request",
            "Reservation already exists",
          );
        }
        reservations.push({ ...input, settledAt: null });
        push("reservation", input.key, input.at, input.credits, {
          id: input.id,
          ...input.detail,
        });
        return Promise.resolve(result);
      } catch (error) {
        return Promise.reject(error);
      }
    },
    settle: (id, at, ok, detail) => {
      const row = reservations.find((r) => r.id === id && r.settledAt === null);
      if (row) {
        row.settledAt = at;
        push("outcome", row.key, at, 0, { id, ok, ...detail });
      }
      return Promise.resolve();
    },
    usage: (at, entitlement) => Promise.resolve(totals(at, entitlement)),
    append: (kind, key, at, detail) => {
      push(kind, key, at, 0, detail);
      return Promise.resolve();
    },
    events: (since) =>
      Promise.resolve(clone(events.filter((e) => e.at >= since))),
    getCache: (key) => Promise.resolve(clone(cache.get(key) ?? null)),
    putCache: (entry) => {
      cache.set(entry.key, clone(entry));
      return Promise.resolve();
    },
    claimLease: (key, owner, at, ttlMs) => {
      const held = leases.get(key);
      if (held && held.until > at) return Promise.resolve(false);
      leases.set(key, { owner, until: at + ttlMs });
      return Promise.resolve(true);
    },
    releaseLease: (key, owner) => {
      if (leases.get(key)?.owner === owner) leases.delete(key);
      return Promise.resolve();
    },
    saveEvidence: (record, content) => {
      const entry = evidence.get(record.id) ?? { content, versions: [] };
      entry.versions.push(clone(record));
      evidence.set(record.id, entry);
      return Promise.resolve(entry.versions.length);
    },
    latestEvidence: (id) =>
      Promise.resolve(clone(evidence.get(id)?.versions.at(-1) ?? null)),
    evidenceContent: (id) => Promise.resolve(evidence.get(id)?.content ?? null),
    listEvidence: () =>
      Promise.resolve(
        [...evidence.values()].map((e) =>
          clone(e.versions[e.versions.length - 1])
        ),
      ),
    appendLearning: (record) => {
      if (record.version !== learning.length + 1) {
        return Promise.reject(
          new AcquisitionError("invalid_request", "Learning version conflict"),
        );
      }
      learning.push(clone(record));
      return Promise.resolve();
    },
    latestLearning: () => Promise.resolve(clone(learning.at(-1) ?? null)),
  };
}

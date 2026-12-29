/**
 * In-memory store for offline evaluation and tests. It is not durable, and the
 * live gateway refuses it.
 */

import type { EvidenceRecord } from "./contracts";
import { AcquisitionError } from "./errors";
import {
  type AcquisitionStore,
  auditLedger,
  type CacheEntry,
  chainEvent,
  checkLearning,
  type ControlState,
  firstRevision,
  GENESIS_HASH,
  type LearningRecord,
  type LedgerEvent,
  type LedgerKind,
  nextRevision,
  pickPrevious,
  type ReservationInput,
  revisionDigest,
  sourceKey,
  usageTotals,
  verifiedLearning,
  verifyLearning,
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
  const clone = <T>(value: T): T => structuredClone(value);
  const guard = <T>(fn: () => T): Promise<T> => {
    try {
      return Promise.resolve(fn());
    } catch (error) {
      return Promise.reject(error);
    }
  };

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
    recordSuccess: (at) => {
      if (control.circuitOpenUntil > at) return Promise.resolve();
      control.failures = 0;
      control.circuitOpenUntil = 0;
      return Promise.resolve();
    },
    reserve: (given, entitlement, decide, clock) => {
      try {
        const input = clock ? { ...given, at: clock() } : given;
        const result = decide(
          { ...control },
          usageTotals(reservations, input.at, entitlement),
          input.at,
        );
        if (reservations.some((r) => r.id === input.id)) {
          throw new AcquisitionError(
            "invalid_request",
            "Reservation already exists",
          );
        }
        reservations.push({ ...input, settledAt: null });
        push("reservation", input.key, input.at, input.credits, {
          ...input.detail,
          id: input.id,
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
        push("outcome", row.key, at, 0, { ...detail, id, ok });
      }
      return Promise.resolve();
    },
    usage: (at, entitlement) =>
      Promise.resolve(usageTotals(reservations, at, entitlement)),
    append: (kind, key, at, detail) => {
      push(kind, key, at, 0, detail);
      return Promise.resolve();
    },
    events: (since, kind) => {
      const start = events.findIndex((e) => e.at >= since);
      const rows = start < 0 ? [] : events.slice(start);
      return Promise.resolve(
        clone(kind ? rows.filter((e) => e.kind === kind) : rows),
      );
    },
    audit: () => {
      const last = events.at(-1);
      const out = auditLedger(
        events,
        { seq: last?.seq ?? 0, hash: last?.hash ?? GENESIS_HASH },
        reservations.reduce((n, r) => n + r.credits, 0),
      );
      const broken = verifyLearning(learning);
      if (broken !== null) out.push(`Learning chain breaks at ${broken}`);
      return Promise.resolve(out);
    },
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
    saveEvidence: (record, content, at) =>
      guard(() => {
        if (evidence.has(record.id)) {
          throw new AcquisitionError(
            "write_conflict",
            "Evidence record exists",
          );
        }
        const stored = firstRevision(record);
        evidence.set(record.id, { content, versions: [clone(stored)] });
        push("evidence", record.id, at, 0, {
          hash: stored.contentHash,
          recordDigest: revisionDigest(stored),
        });
        return stored;
      }),
    reviseEvidence: (records, at, detail) =>
      guard(() => {
        const next = records.map((r) =>
          nextRevision(evidence.get(r.id)?.versions.at(-1) ?? null, r)
        );
        for (const r of next) {
          evidence.get(r.id)?.versions.push(clone(r));
          push("review", r.id, at, 0, {
            ...detail,
            revision: r.revision,
            recordDigest: revisionDigest(r),
          });
        }
        return clone(next);
      }),
    latestEvidence: (id) =>
      Promise.resolve(clone(evidence.get(id)?.versions.at(-1) ?? null)),
    evidenceContent: (id) => Promise.resolve(evidence.get(id)?.content ?? null),
    listEvidence: (expiringAfter = 0) =>
      Promise.resolve(
        [...evidence.values()].map((e) => e.versions[e.versions.length - 1])
          .filter((r) => Date.parse(r.expiresAt) > expiringAfter).map(clone),
      ),
    previousEvidence: (key) =>
      Promise.resolve(clone(pickPrevious(
        [...evidence.values()].map((e) => e.versions[e.versions.length - 1])
          .filter((r) => sourceKey(r) === key),
      ))),
    unsettledReservations: () =>
      Promise.resolve(reservations.filter((r) => r.settledAt === null).length),
    appendLearning: (record) =>
      guard(() => {
        checkLearning(learning.at(-1) ?? null, record);
        learning.push(clone(record));
      }),
    latestLearning: () => guard(() => clone(verifiedLearning(learning))),
  };
}

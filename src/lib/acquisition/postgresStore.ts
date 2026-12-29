/** Durable acquisition store on the existing Lacuna Postgres database. */

import { query, withTransaction } from "@/lib/data/dbClient";
import {
  dayKey,
  type EntitlementSnapshot,
  monthKey,
  type UsageTotals,
} from "./budget";
import { type EvidenceRecord, evidenceRecordSchema } from "./contracts";
import { AcquisitionError } from "./errors";
import {
  type AcquisitionStore,
  auditLedger,
  chainEvent,
  checkLearning,
  type ControlState,
  firstRevision,
  type LearningRecord,
  type LedgerEvent,
  type LedgerKind,
  nextRevision,
  pickPrevious,
  sourceKey,
  usageTotals,
  usageWindowStart,
  verifiedLearning,
  verifyLearning,
} from "./ledger";

type Row = Record<string, unknown>;
type Run = (text: string, params?: unknown[]) => Promise<Row[]>;

const run: Run = (text, params = []) => query<Row>(text, params);

// Serializes callers inside this process. The row lock below serializes
// callers across processes.
let localTail: Promise<unknown> = Promise.resolve();

function locked<T>(
  fn: (tx: Run, control: ControlState) => Promise<T>,
): Promise<T> {
  const next = localTail.then(() =>
    withTransaction(async (client) => {
      const tx: Run = async (text, params = []) =>
        (await client.query<Row>(text, params)).rows;
      const rows = await tx(
        "UPDATE acq_control SET lock_version = lock_version + 1 WHERE id = 'shared' RETURNING killed, kill_reason, failures, circuit_open_until",
      );
      if (rows.length !== 1) {
        throw new AcquisitionError(
          "ledger_unavailable",
          "Acquisition control row is missing",
        );
      }
      return await fn(tx, toControl(rows[0]));
    })
  );
  localTail = next.catch(() => undefined);
  return guarded(next);
}

async function guarded<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof AcquisitionError) throw error;
    throw new AcquisitionError(
      "ledger_unavailable",
      "Acquisition ledger is unavailable",
    );
  }
}

function toControl(row: Row): ControlState {
  return {
    killed: row.killed === true,
    killReason: (row.kill_reason as string | null) ?? null,
    failures: Number(row.failures),
    circuitOpenUntil: Number(row.circuit_open_until),
  };
}

function toEvent(row: Row): LedgerEvent {
  return {
    seq: Number(row.seq),
    kind: row.kind as LedgerKind,
    at: Number(row.at_ms),
    key: String(row.event_key),
    credits: Number(row.credits),
    detail: JSON.parse(String(row.detail)) as Record<string, unknown>,
    prevHash: String(row.prev_hash),
    hash: String(row.hash),
  };
}

async function appendLocked(
  tx: Run,
  kind: LedgerKind,
  key: string,
  at: number,
  credits: number,
  detail: Record<string, unknown>,
): Promise<void> {
  const last = await tx(
    "SELECT seq, hash FROM acq_ledger ORDER BY seq DESC LIMIT 1",
  );
  const event = chainEvent(
    last[0] ? { seq: Number(last[0].seq), hash: String(last[0].hash) } : null,
    kind,
    key,
    at,
    credits,
    detail,
  );
  await tx(
    "INSERT INTO acq_ledger (seq, kind, at_ms, event_key, credits, detail, prev_hash, hash) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
    [
      event.seq,
      event.kind,
      event.at,
      event.key,
      event.credits,
      JSON.stringify(event.detail),
      event.prevHash,
      event.hash,
    ],
  );
  await tx(
    "UPDATE acq_control SET ledger_seq = $1, ledger_hash = $2 WHERE id = 'shared'",
    [event.seq, event.hash],
  );
}

async function usageOf(
  tx: Run,
  at: number,
  entitlement: EntitlementSnapshot | null,
): Promise<UsageTotals> {
  const rows = await tx(
    "SELECT at_ms, credits, settled_ms FROM acq_reservations WHERE at_ms >= $1",
    [usageWindowStart(at)],
  );
  return usageTotals(
    rows.map((r) => ({
      at: Number(r.at_ms),
      credits: Number(r.credits),
      settledAt: r.settled_ms === null ? null : Number(r.settled_ms),
    })),
    at,
    entitlement,
  );
}

async function insertEvidence(
  tx: Run,
  record: EvidenceRecord,
  content: string | null,
  at: number,
): Promise<void> {
  await tx(
    "INSERT INTO acq_evidence (id, version, written_ms, expires_ms, latest, record, content, head_id, source_key) VALUES ($1, $2, $3, $4, TRUE, $5, $6, $7, $8)",
    [
      record.id,
      record.revision,
      at,
      Date.parse(record.expiresAt),
      JSON.stringify(record),
      content,
      record.id,
      sourceKey(record),
    ],
  );
}

function parseRecord(raw: unknown) {
  let data: unknown = null;
  try {
    data = JSON.parse(String(raw));
  } catch {
    data = null;
  }
  const parsed = evidenceRecordSchema.safeParse(data);
  if (!parsed.success) {
    throw new AcquisitionError(
      "provenance_incomplete",
      "Stored evidence record is invalid",
    );
  }
  return parsed.data;
}

async function learningRows(r: Run): Promise<LearningRecord[] | null> {
  const rows = await r(
    "SELECT version, record FROM acq_learning ORDER BY version",
  );
  try {
    return rows.map((row) => {
      const record = JSON.parse(String(row.record)) as LearningRecord;
      if (record.version !== Number(row.version)) throw new Error("version");
      return record;
    });
  } catch {
    return null;
  }
}

async function requireLearning(r: Run): Promise<LearningRecord[]> {
  const rows = await learningRows(r);
  if (!rows) {
    throw new AcquisitionError(
      "provenance_incomplete",
      "Learning history is invalid",
    );
  }
  return rows;
}

/** Create the durable store backed by `DATABASE_URL`. */
export function createPostgresStore(): AcquisitionStore {
  return {
    durable: true,
    control: () =>
      guarded(
        run(
          "SELECT killed, kill_reason, failures, circuit_open_until FROM acq_control WHERE id = 'shared'",
        )
          .then((rows) => {
            if (!rows[0]) {
              throw new AcquisitionError(
                "ledger_unavailable",
                "Acquisition control row is missing",
              );
            }
            return toControl(rows[0]);
          }),
      ),
    setKilled: (killed, reason, at) =>
      locked(async (tx) => {
        await tx(
          "UPDATE acq_control SET killed = $1, kill_reason = $2 WHERE id = 'shared'",
          [
            killed,
            killed ? reason : null,
          ],
        );
        await appendLocked(tx, "kill_switch", "control", at, 0, {
          killed,
          reason,
        });
      }),
    recordFailure: (at, threshold, cooldownMs) =>
      locked(async (tx, control) => {
        const failures = control.failures + 1;
        const until = failures >= threshold
          ? at + cooldownMs
          : control.circuitOpenUntil;
        await tx(
          "UPDATE acq_control SET failures = $1, circuit_open_until = $2 WHERE id = 'shared'",
          [failures, until],
        );
      }),
    recordSuccess: (at) =>
      locked(async (tx, control) => {
        if (control.circuitOpenUntil > at) return;
        await tx(
          "UPDATE acq_control SET failures = 0, circuit_open_until = 0 WHERE id = 'shared'",
        );
      }),
    reserve: (given, entitlement, decide, clock) =>
      locked(async (tx, control) => {
        const input = clock ? { ...given, at: clock() } : given;
        const result = decide(
          control,
          await usageOf(tx, input.at, entitlement),
          input.at,
        );
        await tx(
          "INSERT INTO acq_reservations (id, at_ms, day_key, month_key, cache_key, credits) VALUES ($1, $2, $3, $4, $5, $6)",
          [
            input.id,
            input.at,
            dayKey(input.at),
            monthKey(input.at),
            input.key,
            input.credits,
          ],
        );
        await appendLocked(
          tx,
          "reservation",
          input.key,
          input.at,
          input.credits,
          { ...input.detail, id: input.id },
        );
        return result;
      }),
    settle: (id, at, ok, detail) =>
      locked(async (tx) => {
        const rows = await tx(
          "UPDATE acq_reservations SET settled_ms = $2, ok = $3 WHERE id = $1 AND settled_ms IS NULL RETURNING cache_key",
          [id, at, ok],
        );
        if (rows[0]) {
          await appendLocked(tx, "outcome", String(rows[0].cache_key), at, 0, {
            ...detail,
            id,
            ok,
          });
        }
      }),
    usage: (at, entitlement) => guarded(usageOf(run, at, entitlement)),
    append: (kind, key, at, detail) =>
      locked((tx) => appendLocked(tx, kind, key, at, 0, detail)),
    events: (since, kind) =>
      guarded((async () => {
        const first = await run(
          "SELECT MIN(seq) AS s FROM acq_ledger WHERE at_ms >= $1",
          [since],
        );
        if (first[0]?.s === null || first[0]?.s === undefined) return [];
        const start = Number(first[0].s);
        const rows = kind
          ? await run(
            "SELECT * FROM acq_ledger WHERE seq >= $1 AND kind = $2 ORDER BY seq",
            [start, kind],
          )
          : await run("SELECT * FROM acq_ledger WHERE seq >= $1 ORDER BY seq", [
            start,
          ]);
        return rows.map(toEvent);
      })()),
    audit: () =>
      locked(async (tx) => {
        const rows = await tx("SELECT * FROM acq_ledger ORDER BY seq");
        const [c] = await tx(
          "SELECT ledger_seq, ledger_hash FROM acq_control WHERE id = 'shared'",
        );
        const [r] = await tx(
          "SELECT COALESCE(SUM(credits), 0) AS total FROM acq_reservations",
        );
        const events = rows.map(toEvent);
        const out = auditLedger(
          events,
          { seq: Number(c.ledger_seq), hash: String(c.ledger_hash) },
          Number(r.total),
        );
        const revisions = new Map<string, number>();
        for (const e of events) {
          if (e.kind === "evidence") revisions.set(e.key, 1);
          if (e.kind === "review") {
            revisions.set(e.key, Number(e.detail.revision));
          }
        }
        const heads = await tx(
          "SELECT id, version, latest, head_id, source_key, record FROM acq_evidence WHERE latest = TRUE OR head_id IS NOT NULL",
        );
        const seen = new Set<string>();
        for (const h of heads) {
          const id = String(h.id);
          seen.add(id);
          try {
            const record = parseRecord(h.record);
            if (
              !h.latest || h.head_id !== id || record.id !== id ||
              record.revision !== Number(h.version) ||
              revisions.get(id) !== record.revision ||
              h.source_key !== sourceKey(record)
            ) throw new Error("mismatch");
          } catch {
            out.push(`Evidence record ${id} is inconsistent`);
          }
        }
        for (const id of revisions.keys()) {
          if (!seen.has(id)) out.push(`Evidence record ${id} is missing`);
        }
        const learning = await learningRows(tx);
        const broken = learning ? verifyLearning(learning) : 1;
        if (broken !== null) out.push(`Learning chain breaks at ${broken}`);
        return out.slice(0, 100);
      }),
    getCache: (key) =>
      guarded(
        run("SELECT * FROM acq_cache WHERE cache_key = $1", [key]).then((
          rows,
        ) =>
          rows[0]
            ? {
              key,
              recordId: String(rows[0].record_id),
              content: String(rows[0].content),
              storedAt: Number(rows[0].stored_ms),
              expiresAt: Number(rows[0].expires_ms),
            }
            : null
        ),
      ),
    putCache: (entry) =>
      locked(async (tx) => {
        await tx(
          "DELETE FROM acq_cache WHERE cache_key = $1 OR expires_ms <= $2",
          [entry.key, entry.storedAt],
        );
        await tx(
          "INSERT INTO acq_cache (cache_key, record_id, content, stored_ms, expires_ms) VALUES ($1, $2, $3, $4, $5)",
          [
            entry.key,
            entry.recordId,
            entry.content,
            entry.storedAt,
            entry.expiresAt,
          ],
        );
      }),
    claimLease: (key, owner, at, ttlMs) =>
      locked(async (tx) => {
        await tx(
          "DELETE FROM acq_leases WHERE cache_key = $1 AND until_ms <= $2",
          [key, at],
        );
        const held = await tx(
          "SELECT owner FROM acq_leases WHERE cache_key = $1",
          [key],
        );
        if (held[0]) return false;
        await tx(
          "INSERT INTO acq_leases (cache_key, owner, until_ms) VALUES ($1, $2, $3)",
          [key, owner, at + ttlMs],
        );
        return true;
      }),
    releaseLease: (key, owner) =>
      locked(async (tx) => {
        await tx("DELETE FROM acq_leases WHERE cache_key = $1 AND owner = $2", [
          key,
          owner,
        ]);
      }),
    saveEvidence: (record, content, at) =>
      locked(async (tx) => {
        const stored = firstRevision(record);
        const rows = await tx("SELECT id FROM acq_evidence WHERE id = $1", [
          record.id,
        ]);
        if (rows.length) {
          throw new AcquisitionError(
            "write_conflict",
            "Evidence record exists",
          );
        }
        await insertEvidence(tx, stored, content, at);
        await appendLocked(tx, "evidence", stored.id, at, 0, {
          hash: stored.contentHash,
        });
        return stored;
      }),
    reviseEvidence: (records, at, detail) =>
      locked(async (tx) => {
        const out: EvidenceRecord[] = [];
        for (const record of records) {
          const rows = await tx(
            "SELECT record FROM acq_evidence WHERE id = $1 ORDER BY version DESC LIMIT 1",
            [record.id],
          );
          const next = nextRevision(
            rows[0] ? parseRecord(rows[0].record) : null,
            record,
          );
          await tx(
            "UPDATE acq_evidence SET latest = FALSE, head_id = NULL WHERE id = $1 AND latest = TRUE",
            [next.id],
          );
          await insertEvidence(tx, next, null, at);
          await appendLocked(tx, "review", next.id, at, 0, {
            ...detail,
            revision: next.revision,
          });
          out.push(next);
        }
        return out;
      }),
    latestEvidence: (id) =>
      guarded(
        run(
          "SELECT record FROM acq_evidence WHERE id = $1 ORDER BY version DESC LIMIT 1",
          [id],
        )
          .then((rows) => (rows[0] ? parseRecord(rows[0].record) : null)),
      ),
    evidenceContent: (id) =>
      guarded(
        run("SELECT content FROM acq_evidence WHERE id = $1 AND version = 1", [
          id,
        ])
          .then((rows) => (rows[0] ? String(rows[0].content) : null)),
      ),
    listEvidence: (expiringAfter = 0) =>
      guarded(
        run(
          "SELECT record FROM acq_evidence WHERE latest = TRUE AND expires_ms > $1 ORDER BY id",
          [expiringAfter],
        ).then((rows) => rows.map((r) => parseRecord(r.record))),
      ),
    previousEvidence: (key) =>
      guarded(
        run(
          "SELECT record FROM acq_evidence WHERE source_key = $1 AND latest = TRUE",
          [key],
        ).then((rows) => pickPrevious(rows.map((r) => parseRecord(r.record)))),
      ),
    unsettledReservations: () =>
      guarded(
        run(
          "SELECT COUNT(*) AS n FROM acq_reservations WHERE settled_ms IS NULL",
        )
          .then((rows) => Number(rows[0].n)),
      ),
    appendLearning: (record: LearningRecord) =>
      locked(async (tx) => {
        checkLearning(verifiedLearning(await requireLearning(tx)), record);
        await tx("INSERT INTO acq_learning (version, record) VALUES ($1, $2)", [
          record.version,
          JSON.stringify(record),
        ]);
      }),
    latestLearning: () => guarded(requireLearning(run).then(verifiedLearning)),
  };
}

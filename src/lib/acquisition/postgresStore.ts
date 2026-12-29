/** Durable acquisition store on the existing Lacuna Postgres database. */

import { query, withTransaction } from "@/lib/data/dbClient";
import {
  dayKey,
  type EntitlementSnapshot,
  monthKey,
  type UsageTotals,
} from "./budget";
import { evidenceRecordSchema } from "./contracts";
import { AcquisitionError } from "./errors";
import {
  type AcquisitionStore,
  chainEvent,
  type ControlState,
  type LearningRecord,
  type LedgerEvent,
  type LedgerKind,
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
}

async function sum(tx: Run, where: string, params: unknown[]): Promise<number> {
  const rows = await tx(
    `SELECT COALESCE(SUM(credits), 0) AS total FROM acq_reservations WHERE ${where}`,
    params,
  );
  return Number(rows[0].total);
}

async function usageOf(
  tx: Run,
  at: number,
  entitlement: EntitlementSnapshot | null,
): Promise<UsageTotals> {
  const month = monthKey(at);
  const recent = await tx(
    "SELECT COUNT(*) AS total FROM acq_reservations WHERE at_ms > $1",
    [at - 60_000],
  );
  return {
    day: await sum(tx, "day_key = $1", [dayKey(at)]),
    month: await sum(tx, "month_key = $1", [month]),
    unreflected: entitlement
      ? await sum(
        tx,
        "month_key = $1 AND (settled_ms IS NULL OR settled_ms >= $2)",
        [
          month,
          entitlement.observedAt,
        ],
      )
      : 0,
    lastMinute: Number(recent[0].total),
  };
}

function parseRecord(raw: unknown) {
  const parsed = evidenceRecordSchema.safeParse(JSON.parse(String(raw)));
  if (!parsed.success) {
    throw new AcquisitionError(
      "provenance_incomplete",
      "Stored evidence record is invalid",
    );
  }
  return parsed.data;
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
    recordSuccess: () =>
      locked(async (tx) => {
        await tx(
          "UPDATE acq_control SET failures = 0, circuit_open_until = 0 WHERE id = 'shared'",
        );
      }),
    reserve: (input, entitlement, decide) =>
      locked(async (tx, control) => {
        const result = decide(
          control,
          await usageOf(tx, input.at, entitlement),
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
    events: (since) =>
      guarded(
        run("SELECT * FROM acq_ledger WHERE at_ms >= $1 ORDER BY seq", [since])
          .then((rows) => rows.map(toEvent)),
      ),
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
        await tx("DELETE FROM acq_cache WHERE cache_key = $1", [entry.key]);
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
    saveEvidence: (record, content) =>
      locked(async (tx) => {
        const rows = await tx(
          "SELECT COALESCE(MAX(version), 0) AS v FROM acq_evidence WHERE id = $1",
          [record.id],
        );
        const version = Number(rows[0].v) + 1;
        await tx(
          "INSERT INTO acq_evidence (id, version, record, content) VALUES ($1, $2, $3, $4)",
          [
            record.id,
            version,
            JSON.stringify(evidenceRecordSchema.parse(record)),
            version === 1 ? content : null,
          ],
        );
        return version;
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
    listEvidence: () =>
      guarded(
        run("SELECT id, record FROM acq_evidence ORDER BY id, version").then(
          (rows) => {
            const latest = new Map<string, unknown>();
            for (const row of rows) latest.set(String(row.id), row.record);
            return [...latest.values()].map(parseRecord);
          },
        ),
      ),
    appendLearning: (record: LearningRecord) =>
      locked(async (tx) => {
        const rows = await tx(
          "SELECT COALESCE(MAX(version), 0) AS v FROM acq_learning",
        );
        if (record.version !== Number(rows[0].v) + 1) {
          throw new AcquisitionError(
            "invalid_request",
            "Learning version conflict",
          );
        }
        await tx("INSERT INTO acq_learning (version, record) VALUES ($1, $2)", [
          record.version,
          JSON.stringify(record),
        ]);
      }),
    latestLearning: () =>
      guarded(
        run("SELECT record FROM acq_learning ORDER BY version DESC LIMIT 1")
          .then((rows) => (rows[0]
            ? (JSON.parse(String(rows[0].record)) as LearningRecord)
            : null)
          ),
      ),
  };
}

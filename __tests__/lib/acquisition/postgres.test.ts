/**
 * Runs against a real PostgreSQL server when ACQUISITION_TEST_DATABASE_URL is
 * set. CI provides that server; local runs without it skip these tests.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { Pool } from "pg";
import { afterEach, describe, expect, it } from "vitest";
import { buildAssuranceReport } from "@/lib/acquisition/assurance";
import { createReviewService } from "@/lib/acquisition/review";
import { createPostgresStore } from "@/lib/acquisition/postgresStore";
import { closePool, setPoolForTests } from "@/lib/data/dbClient";
import {
  harness,
  request,
  START,
  TRIAL,
  world,
} from "../../helpers/acquisition";
import { storeContract } from "../../helpers/acquisitionStore";

const URL_ = process.env.ACQUISITION_TEST_DATABASE_URL;
const root = path.resolve(__dirname, "../../..");
const migration = readFileSync(
  path.join(root, "db/migrations/014_acquisition_gateway.sql"),
  "utf8",
);

async function open() {
  const schema = `acq_${randomBytes(6).toString("hex")}`;
  const admin = new Pool({ connectionString: URL_, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new Pool({
    connectionString: URL_,
    max: 4,
    options: `-c search_path=${schema}`,
  });
  await pool.query(migration);
  setPoolForTests(pool);
  return {
    schema,
    pool,
    store: createPostgresStore(),
    teardown: async () => {
      await closePool();
      await admin.query(`DROP SCHEMA ${schema} CASCADE`);
      await admin.end();
    },
  };
}

const CHILD = `
const { setPoolForTests, closePool } = await import("./src/lib/data/dbClient.ts");
const { createPostgresStore } = await import("./src/lib/acquisition/postgresStore.ts");
const { AcquisitionError } = await import("./src/lib/acquisition/errors.ts");
const { default: pg } = await import("pg");
setPoolForTests(new pg.Pool({ connectionString: process.env.URL_, max: 2, options: "-c search_path=" + process.env.SCHEMA }));
const store = createPostgresStore();
const at = Number(process.env.AT);
const snap = { observedAt: at, includedCredits: 5000, usedCredits: 0, leftCredits: 5000 };
let won = 0;
await new Promise((r) => setTimeout(r, Math.max(0, Number(process.env.GO) - Date.now())));
for (let i = 0; i < 15; i++) {
  try {
    await store.reserve({ id: process.pid + "-" + i, at, key: "k", credits: 1, detail: {} }, snap, (_c, u) => {
      if (u.day >= 20) throw new AcquisitionError("daily_limit", "full");
    });
    won++;
  } catch (e) { if (e.code !== "daily_limit") throw e; }
}
await closePool();
console.log("WON=" + won);
`;

describe.skipIf(!URL_)("PostgreSQL acquisition ledger", () => {
  let cleanup: (() => Promise<void>) | undefined;
  afterEach(async () => {
    await cleanup?.();
    cleanup = undefined;
  });
  storeContract("postgres", open);

  it("serializes reservations across processes", async () => {
    const db = await open();
    cleanup = db.teardown;
    const go = String(Date.now() + 3000);
    const results = await Promise.all(
      [0, 1, 2, 3].map(() =>
        new Promise<number>((resolve, reject) => {
          const child = spawn(
            process.execPath,
            ["--import", "tsx", "--input-type=module", "-e", CHILD],
            {
              cwd: root,
              env: {
                ...process.env,
                URL_,
                SCHEMA: db.schema,
                AT: String(START),
                GO: go,
              },
            },
          );
          let out = "";
          child.stdout.on("data", (d) => (out += d));
          child.stderr.on("data", (d) => (out += d));
          child.on("exit", (code) =>
            code === 0
              ? resolve(Number(/WON=(\d+)/.exec(out)?.[1]))
              : reject(new Error(out)));
        })
      ),
    );
    expect(results.reduce((a, b) => a + b, 0)).toBe(20);
    expect((await db.store.usage(START, null)).day).toBe(20);
    expect(await db.store.audit()).toEqual([]);
  }, 30_000);

  it("refuses rewrites and deletion of ledger history", async () => {
    const db = await open();
    cleanup = db.teardown;
    const h = harness(world(), { store: db.store });
    const result = await h.agent.acquire(request());
    if (!result.ok) throw new Error("failed");
    await db.store.reviseEvidence(
      [{ ...result.record, flags: ["x"] }],
      START,
      {},
    );
    for (
      const sql of [
        "UPDATE acq_ledger SET credits = 0",
        "DELETE FROM acq_ledger",
        "TRUNCATE acq_ledger",
        "DELETE FROM acq_reservations",
        "UPDATE acq_reservations SET ok = FALSE",
        "TRUNCATE acq_reservations",
        "UPDATE acq_evidence SET record = '{}'",
        "DELETE FROM acq_evidence",
        "TRUNCATE acq_evidence",
        "DELETE FROM acq_control",
        "TRUNCATE acq_control",
        "TRUNCATE acq_learning",
      ]
    ) {
      await expect(db.pool.query(sql), sql).rejects.toThrow(/acquisition/);
    }
    for (const head of ["NULL", "id"]) {
      await expect(db.pool.query(
        `INSERT INTO acq_evidence (id, version, written_ms, expires_ms, latest, head_id, source_key, record)
         SELECT id, version + 1, written_ms, expires_ms, TRUE, ${head}, source_key, record
         FROM acq_evidence WHERE latest`,
      )).rejects.toThrow();
    }
    expect(await db.store.audit()).toEqual([]);
  });

  it("reports tampered evidence and learning rows", async () => {
    const db = await open();
    cleanup = db.teardown;
    const id = `ev_${"a".repeat(24)}`;
    await db.pool.query(
      "INSERT INTO acq_evidence (id, version, written_ms, expires_ms, head_id, source_key, record) VALUES ($1, 1, 0, $2, $1, 'k', '{}')",
      [id, START * 2],
    );
    await db.pool.query(
      "INSERT INTO acq_learning (version, record) VALUES (1, $1)",
      [JSON.stringify({ version: 1, findings: [], prevHash: "0", hash: "x" })],
    );
    await expect(db.store.latestLearning()).rejects.toMatchObject({
      code: "provenance_incomplete",
    });
    const report = await buildAssuranceReport(db.store, {
      now: START,
      entitlement: { error: "disabled" },
    });
    expect(report.dataIntegrity).toEqual([
      `Evidence record ${id} is inconsistent`,
      "Learning chain breaks at 1",
    ]);
  });

  it("refuses to release an edited evidence revision", async () => {
    const db = await open();
    cleanup = db.teardown;
    const h = harness(world(), { store: db.store });
    const got = await h.agent.acquire(request({ url: TRIAL }));
    if (!got.ok) throw new Error("failed");
    const review = createReviewService(db.store, () => h.w.now);
    const done = await review.promote(got.record.id, {
      reviewer: "reviewer",
      assertionIds: [got.record.assertions[0].id],
      allowOfficialPrimary: true,
    });
    expect(await review.facts()).toHaveLength(1);
    const edited = JSON.stringify({ ...done, reviewedBy: "someone-else" });
    const client = await db.pool.connect();
    await client.query("SET session_replication_role = replica");
    await client.query("UPDATE acq_evidence SET record = $1 WHERE latest", [
      edited,
    ]);
    await client.query("SET session_replication_role = origin");
    client.release();
    expect(await db.store.audit()).toEqual([
      `Evidence record ${done.id} is inconsistent`,
    ]);
    await expect(review.facts()).rejects.toMatchObject({
      code: "provenance_incomplete",
    });
  });
});

/**
 * Operator command for the acquisition gateway.
 *
 * npm run acquisition -- <evaluate|assurance|smoke|cycle|benchmark|record|assert|promote|kill|release>
 */

import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import process from "node:process";
import { parseArgs } from "node:util";
import { z } from "zod";
import {
  type AssuranceInput,
  buildAssuranceReport,
  renderAssurance,
} from "../src/lib/acquisition/assurance";
import {
  type Configuration,
  runConfiguration,
  scoreRuns,
} from "../src/lib/acquisition/benchmark";
import { createBrightDataAdapter } from "../src/lib/acquisition/brightData";
import {
  type AcquisitionConfig,
  loadAcquisitionConfig,
} from "../src/lib/acquisition/config";
import {
  acquisitionRequestSchema,
  type AcquisitionResult,
  CLINICAL_FIELDS,
  INVESTMENT_FIELDS,
  SWARMS,
} from "../src/lib/acquisition/contracts";
import {
  AcquisitionError,
  describeError,
  toAcquisitionError,
} from "../src/lib/acquisition/errors";
import { acquisitionSlice } from "../src/lib/acquisition/evaluation";
import { createGateway, type Gateway } from "../src/lib/acquisition/gateway";
import {
  attachAssertions,
  promoteRecord,
  reconcile,
} from "../src/lib/acquisition/governance";
import { fetchTransport } from "../src/lib/acquisition/http";
import type { AcquisitionStore } from "../src/lib/acquisition/ledger";
import { createPostgresStore } from "../src/lib/acquisition/postgresStore";
import { parseJsonSafely, redactValue } from "../src/lib/acquisition/security";
import { runSwarmCycle, toMissionInputs } from "../src/lib/acquisition/swarms";
import { runFrameworkSplit } from "../src/lib/ai/evals/benchmarkFramework";
import { closePool } from "../src/lib/data/dbClient";

const ROOT = resolve(".");
const MAX_RUN_CREDITS = 25;
const SMOKE_URL = "https://clinicaltrials.gov/study/NCT01620528";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    file: { type: "string" },
    cap: { type: "string" },
    configuration: { type: "string" },
    id: { type: "string" },
    assertions: { type: "string" },
    operator: { type: "string" },
    "publication-date": { type: "string" },
    reason: { type: "string" },
    out: { type: "string" },
    "changes": { type: "string" },
    "consumer-health": { type: "boolean" },
    "show-assertions": { type: "boolean" },
  },
});

const field = z.enum([...CLINICAL_FIELDS, ...INVESTMENT_FIELDS]);
const cycleSchema = z.strictObject({
  requests: z.array(
    acquisitionRequestSchema.extend({ swarm: z.enum(SWARMS).optional() }),
  ).max(100),
  claims: z.array(z.strictObject({
    subject: z.string().min(2).max(120),
    field,
    value: z.string().min(1).max(500),
    origin: z.enum(["clinical", "scientific", "financial", "model_output"]),
  })).max(500).default([]),
});
const assertionInputs = z.array(z.strictObject({
  domain: z.enum(["clinical", "investment"]),
  subject: z.string(),
  field,
  value: z.string(),
  quote: z.string(),
  unit: z.string().nullable().optional(),
  kind: z.enum(["observed_fact", "estimate", "scenario"]).optional(),
  material: z.boolean().optional(),
})).min(1).max(100);
const benchmarkSchema = z.object({
  version: z.literal(1),
  cases: z.array(z.strictObject({
    id: z.string(),
    subject: z.string(),
    officialUrl: z.string(),
    pageUrl: z.string(),
    expected: z.array(
      z.strictObject({ field, value: z.string(), material: z.boolean() }),
    ).min(1),
    reference: z.strictObject({ source: z.string(), asOf: z.string() }),
  })).min(1).max(20),
});

let secrets: string[] = [];

function required(name: keyof typeof values): string {
  const value = values[name];
  if (typeof value !== "string" || !value.trim()) {
    throw new AcquisitionError("invalid_request", `--${name} is required`);
  }
  return value.trim();
}

function readInput<S extends z.ZodType>(path: string, schema: S): z.output<S> {
  let raw: unknown;
  try {
    const full = realpathSync(resolve(ROOT, path));
    if (!full.startsWith(realpathSync(ROOT) + sep)) throw new Error("outside");
    if (statSync(full).size > 1024 * 1024) throw new Error("large");
    raw = parseJsonSafely(readFileSync(full, "utf8"));
  } catch {
    throw new AcquisitionError(
      "invalid_request",
      "Input file is missing, outside the repository or unreadable",
    );
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new AcquisitionError(
      "invalid_request",
      `Input file does not match the schema at ${
        parsed.error.issues[0]?.path.join(".") || "root"
      }`,
    );
  }
  return parsed.data;
}

function creditCap(): number {
  const raw = required("cap");
  const cap = /^\d{1,2}$/.test(raw) ? Number(raw) : -1;
  if (cap < 0 || cap > MAX_RUN_CREDITS) {
    throw new AcquisitionError(
      "invalid_request",
      `--cap must be 0 to ${MAX_RUN_CREDITS}`,
    );
  }
  return cap;
}

function emit(payload: unknown, summary?: string): void {
  const clean = redactValue(payload, secrets);
  const text = JSON.stringify(clean, null, 2);
  console.log(text);
  if (values.out) {
    mkdirSync(dirname(values.out), { recursive: true });
    writeFileSync(values.out, `${text}\n`);
  }
  if (summary && process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `${redactValue(summary, secrets)}\n`,
    );
  }
}

function summarize(result: AcquisitionResult) {
  const base = {
    requestId: result.requestId,
    ok: result.ok,
    creditsSpent: result.creditsSpent,
    attempts: result.attempts,
    latencyMs: result.latencyMs,
  };
  if (!result.ok) return { ...base, error: result.error };
  if (values["show-assertions"]) {
    return { ...base, origin: result.origin, record: result.record };
  }
  // Workflow logs are public, so quote text stays in the ledger by default.
  const { assertions, ...record } = result.record;
  return {
    ...base,
    origin: result.origin,
    record,
    assertions: assertions.map(({ id, domain, field, kind, status }) => ({
      id,
      domain,
      field,
      kind,
      status,
    })),
  };
}

function liveGateway(
  store: AcquisitionStore,
  config: AcquisitionConfig,
  cap: number,
  maxAttempts = 2,
): Gateway {
  return createGateway({
    config,
    store,
    transport: fetchTransport,
    provider: config.enabled && config.apiKey
      ? createBrightDataAdapter(config.apiKey, fetchTransport)
      : null,
    runCreditCap: cap,
    paceLiveRequests: true,
    maxAttempts,
    consumerHealthAuthorized: values["consumer-health"] === true,
    log: (entry) => console.error(JSON.stringify(entry)),
  });
}

async function entitlementOf(
  gateway: Gateway,
): Promise<AssuranceInput["entitlement"]> {
  try {
    const account = await gateway.verifyAccount();
    const budget = await gateway.budget();
    return {
      leftCredits: account.entitlement.leftCredits,
      available: budget.available,
      allowance: budget.allowance,
      consumed: budget.consumed,
    };
  } catch (error) {
    return { error: toAcquisitionError(error).code };
  }
}

async function evidence(store: AcquisitionStore) {
  const id = required("id");
  const record = await store.latestEvidence(id);
  const content = await store.evidenceContent(id);
  if (!record || content === null) {
    throw new AcquisitionError("invalid_request", "Evidence record not found");
  }
  return { record, content };
}

function changedFiles(range: string) {
  const [base, head] = range.split("..");
  if (
    !/^[0-9a-f]{40}$/.test(base ?? "") || !/^[0-9a-f]{40}$/.test(head ?? "")
  ) {
    throw new AcquisitionError(
      "invalid_request",
      "--changes must be <base-sha>..<head-sha>",
    );
  }
  const git = (args: string[]) =>
    execFileSync("git", args, {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  const parts = git([
    "diff",
    "--name-status",
    "--no-renames",
    "-z",
    `${base}...${head}`,
  ]).split("\0").filter(Boolean);
  const files: { path: string; status: string; content: string | null }[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const [status, path] = [parts[i], parts[i + 1]];
    const scannable =
      /\.(m?[jt]sx?|cjs|py|sh|ya?ml|md|sql|json|example|toml|txt|env)$/.test(
        path,
      );
    files.push({
      path,
      status,
      content: status === "D"
        ? null
        : scannable
        ? git(["show", `${head}:${path}`])
        : "",
    });
  }
  return files;
}

async function main(): Promise<number> {
  const command = positionals[0];
  if (command === "evaluate") {
    const run = await runFrameworkSplit(acquisitionSlice(ROOT), "development");
    emit(run);
    return run.passed === run.populated ? 0 : 1;
  }
  const commands = [
    "assurance",
    "smoke",
    "cycle",
    "benchmark",
    "export",
    "record",
    "assert",
    "promote",
    "kill",
    "release",
  ];
  if (!command || !commands.includes(command)) {
    throw new AcquisitionError(
      "invalid_request",
      `Command must be one of evaluate, ${commands.join(", ")}`,
    );
  }
  if (!process.env.DATABASE_URL) {
    throw new AcquisitionError(
      "ledger_unavailable",
      "DATABASE_URL is required for the shared ledger",
    );
  }
  const store = createPostgresStore();
  if (command === "kill") {
    await store.setKilled(
      true,
      (values.reason ?? `Stopped by ${values.operator ?? "operator"}`).slice(
        0,
        200,
      ),
      Date.now(),
    );
    emit(await store.control());
    return 0;
  }
  if (command === "release") {
    await liveGateway(
      store,
      loadAcquisitionConfig({
        BRIGHTDATA_KILL_SWITCH: process.env.BRIGHTDATA_KILL_SWITCH,
      }),
      0,
    )
      .releaseKillSwitch(required("operator"));
    emit(await store.control());
    return 0;
  }
  if (command === "export") {
    const items = await Promise.all(
      required("id").split(",").slice(0, 10).map(async (id) => {
        const record = await store.latestEvidence(id);
        const content = await store.evidenceContent(id);
        if (!record || content === null) {
          throw new AcquisitionError(
            "invalid_request",
            "Evidence record not found",
          );
        }
        return { record, content };
      }),
    );
    const inputs = toMissionInputs(items, Date.now());
    const dir = join(ROOT, ".orchestra", "acquisition");
    mkdirSync(dir, { recursive: true });
    for (const input of inputs) {
      writeFileSync(join(dir, `${input.id}.txt`), input.text);
    }
    emit({
      exported: inputs.map((i) => ({
        id: i.id,
        path: `.orchestra/acquisition/${i.id}.txt`,
      })),
      withheld: items.length - inputs.length,
    });
    return 0;
  }
  if (command === "record") {
    emit((await evidence(store)).record);
    return 0;
  }
  if (command === "assert") {
    const { record, content } = await evidence(store);
    const next = attachAssertions(
      record,
      content,
      readInput(required("file"), assertionInputs),
    );
    const version = await store.saveEvidence(next, content);
    const all = await store.listEvidence();
    const reconciled = reconcile(all, Date.now());
    for (const [i, item] of reconciled.entries()) {
      if (JSON.stringify(item) === JSON.stringify(all[i])) continue;
      const body = await store.evidenceContent(item.id);
      if (body !== null) await store.saveEvidence(item, body);
    }
    emit({ version, record: await store.latestEvidence(next.id) });
    return 0;
  }
  if (command === "promote") {
    const { record, content } = await evidence(store);
    const now = Date.now();
    const current = reconcile(await store.listEvidence(), now)
      .find((r) => r.id === record.id) ?? record;
    const next = promoteRecord(
      current,
      content,
      required("operator"),
      required("assertions").split(","),
      now,
      values["publication-date"],
    );
    emit({ version: await store.saveEvidence(next, content), record: next });
    return 0;
  }

  const config = loadAcquisitionConfig(process.env);
  secrets = config.apiKey ? [config.apiKey.reveal()] : [];

  if (command === "assurance") {
    const gateway = liveGateway(store, config, 0);
    const entitlement = await entitlementOf(gateway);
    const report = await buildAssuranceReport(store, {
      now: Date.now(),
      entitlement,
    });
    emit(report, renderAssurance(report));
    return report.dataIntegrity.length ? 1 : 0;
  }

  if (command === "smoke") {
    const gateway = liveGateway(store, config, 1, 1);
    const before = await gateway.verifyAccount();
    const budget = await gateway.budget();
    if (budget.available < 1) {
      throw new AcquisitionError(
        "entitlement_exhausted",
        "No free credit is available",
      );
    }
    const result = await gateway.forAgent(gateway.issue("smoke", "operator"))
      .acquire({
        id: "smoke",
        url: SMOKE_URL,
        priority: "integrity_or_security",
        objective: "data_assurance",
        materiality: "Minimal authenticated check of the acquisition gateway",
        channel: "brightdata",
        gap: {
          reason: "smoke_test",
          detail: "Operator-initiated zero-cost smoke test",
        },
      });
    const after = await gateway.verifyAccount().catch((error: unknown) => ({
      error: describeError(toAcquisitionError(error)),
    }));
    const used = "entitlement" in after
      ? after.entitlement.usedCredits
      : "unknown";
    emit(
      { before, after, result: summarize(result) },
      `## Acquisition smoke test\n\n- ok: ${result.ok}\n- credits reserved: ${result.creditsSpent}\n- provider used before: ${before.entitlement.usedCredits}\n- provider used after: ${used}`,
    );
    return result.ok && "entitlement" in after ? 0 : 1;
  }

  if (command === "cycle") {
    const input = readInput(required("file"), cycleSchema);
    const cap = creditCap();
    const gateway = liveGateway(store, config, cap);
    const cycle = await runSwarmCycle({
      gateway,
      store,
      requests: input.requests,
      claims: input.claims,
      changes: values.changes ? changedFiles(values.changes) : undefined,
      creditCap: cap,
      consumerHealthAuthorized: values["consumer-health"] === true,
    });
    emit({
      ...cycle,
      outcomes: cycle.outcomes.map((o) => ({
        ...o,
        result: o.result ? summarize(o.result) : null,
      })),
    });
    return 0;
  }

  const configuration = required("configuration") as Configuration;
  if (
    !["official_only", "brightdata_only", "combined"].includes(configuration)
  ) {
    throw new AcquisitionError("invalid_request", "Unknown --configuration");
  }
  const { cases } = readInput(
    values.file ?? "data/acquisition/benchmark-cases.json",
    benchmarkSchema,
  );
  const cap = configuration === "official_only" ? 0 : creditCap();
  const gateway = liveGateway(store, config, cap);
  if (cap > 0) await gateway.verifyAccount();
  const observations = await runConfiguration(configuration, gateway, cases);
  const score = scoreRuns(configuration, cases, observations, {
    now: Date.now(),
    creditCap: cap,
  });
  emit({
    ranAt: new Date().toISOString(),
    creditCap: cap,
    references: cases.map((c) => ({ id: c.id, ...c.reference })),
    score,
    observations: observations.map((o) => ({
      caseId: o.caseId,
      results: o.results.map((r) => {
        const s = summarize(r);
        return r.ok
          ? {
            ...s,
            record: {
              id: r.record.id,
              sourceId: r.record.sourceId,
              retrievedAt: r.record.retrievedAt,
              publicationDate: r.record.publicationDate,
              contentHash: r.record.contentHash,
            },
          }
          : s;
      }),
    })),
  });
  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    console.error(
      JSON.stringify(
        redactValue(
          { error: describeError(toAcquisitionError(error)) },
          secrets,
        ),
      ),
    );
    process.exitCode = 1;
  })
  .finally(() => closePool().catch(() => undefined));

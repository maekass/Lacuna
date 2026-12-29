/** Operator commands for the acquisition gateway. */

import { z } from "zod";
import {
  type BenchmarkSplit,
  runFrameworkSplit,
} from "@/lib/ai/evals/benchmarkFramework";
import {
  type AssuranceInput,
  buildAssuranceReport,
  renderAssurance,
} from "./assurance";
import { type Configuration, runConfiguration, scoreRuns } from "./benchmark";
import { evaluateBudget, RUN_CREDIT_CAP } from "./budget";
import {
  type AcquisitionConfig,
  loadAcquisitionConfig,
  redactionSecrets,
} from "./config";
import {
  acquisitionRequestSchema,
  type AcquisitionResult,
  ASSERTION_KINDS,
  CLINICAL_FIELDS,
  type EvidenceRecord,
  INVESTMENT_FIELDS,
  SWARMS,
} from "./contracts";
import { AcquisitionError, describeError, toAcquisitionError } from "./errors";
import { acquisitionSlice } from "./evaluation";
import { EXTRACTION_VERSION } from "./extraction";
import type { Gateway, GatewayOptions } from "./gateway";
import { isFresh } from "./governance";
import type { AcquisitionStore } from "./ledger";
import { createReviewService } from "./review";
import {
  parseJsonSafely,
  readableContent,
  redactValue,
  sha256,
} from "./security";
import { runSwarmCycle, toMissionInputs } from "./swarms";

export const SMOKE_URL =
  "https://www.cancer.gov/about-cancer/treatment/types/biomarker-testing-cancer-treatment";
const SMOKE_EXPECT = "biomarker";

export const COMMANDS = [
  "evaluate",
  "assurance",
  "smoke",
  "cycle",
  "benchmark",
  "record",
  "facts",
  "assert",
  "promote",
  "reject",
  "export",
  "kill",
  "release",
] as const;

export interface OperatorArgs {
  file?: string;
  cap?: string;
  configuration?: string;
  id?: string;
  assertions?: string;
  operator?: string;
  "publication-date"?: string;
  reason?: string;
  changes?: string;
  split?: string;
  priority?: string;
  "consumer-health"?: boolean;
  "show-assertions"?: boolean;
  "show-content"?: boolean;
  "official-primary"?: boolean;
  "issuer-filing"?: boolean;
  holdout?: boolean;
}

type GatewayExtras = Pick<
  GatewayOptions,
  | "runCreditCap"
  | "maxAttempts"
  | "consumerHealthAuthorized"
  | "isolateEvidence"
  | "bypassCache"
>;

export interface OperatorDeps {
  root: string;
  env: Readonly<Record<string, string | undefined>>;
  store: () => AcquisitionStore;
  gateway: (
    store: AcquisitionStore,
    config: AcquisitionConfig,
    extras: GatewayExtras,
  ) => Gateway;
  readFile: (path: string) => string;
  changedFiles: (
    range: string,
  ) => { path: string; status: string; content: string | null }[];
  writeExports: (files: readonly { id: string; text: string }[]) => void;
  output: (text: string, summary?: string) => void;
  commit: () => string;
  now?: () => number;
}

const field = z.enum([...CLINICAL_FIELDS, ...INVESTMENT_FIELDS]);
const cycleSchema = z.strictObject({
  requests: z.array(
    acquisitionRequestSchema.extend({ swarm: z.enum(SWARMS).optional() }),
  ).max(100),
  claims: z.array(z.strictObject({
    subject: z.string().min(2).max(120),
    field,
    value: z.string().min(1).max(500),
    unit: z.string().max(40).nullable().optional(),
    metric: z.string().max(120).nullable().optional(),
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
  metric: z.string().nullable().optional(),
  context: z.string().nullable().optional(),
  basis: z.string().min(12).max(400).optional(),
  kind: z.enum(ASSERTION_KINDS).optional(),
  material: z.boolean().optional(),
})).min(1).max(100);
export const benchmarkSchema = z.object({
  version: z.literal(1),
  cases: z.array(z.strictObject({
    id: z.string().regex(/^[A-Za-z0-9._-]{1,60}$/),
    subject: z.string(),
    officialUrl: z.string(),
    pageUrl: z.string(),
    expected: z.array(z.strictObject({
      field,
      value: z.string(),
      material: z.boolean(),
      kind: z.enum(["observed_fact", "estimate"]).optional(),
    })).min(1),
    reference: z.strictObject({ source: z.string(), asOf: z.string() }),
  })).min(1).max(RUN_CREDIT_CAP).refine(
    (cases) => new Set(cases.map((c) => c.id)).size === cases.length,
    "Benchmark case ids must be unique",
  ),
});

function invalid(message: string): never {
  throw new AcquisitionError("invalid_request", message);
}

/** Redacted view of a record. Quote text stays out unless asked for. */
export function recordView(stored: EvidenceRecord, full: boolean, now: number) {
  const stale = (status: string) =>
    status === "verified" || status === "corroborated";
  // An expired record keeps its history but is not presented as verified.
  const record = isFresh(stored, now) ? stored : {
    ...stored,
    verificationStatus: stale(stored.verificationStatus)
      ? "expired"
      : stored.verificationStatus,
    flags: [...stored.flags, "expired"],
    assertions: stored.assertions.map((a) =>
      stale(a.status)
        ? { ...a, status: "expired", support: null, verifiedBy: null }
        : a
    ),
  };
  if (full) return record;
  const { assertions, ...rest } = record;
  return {
    ...rest,
    assertions: assertions.map(({ id, domain, field, kind, status }) => ({
      id,
      domain,
      field,
      kind,
      status,
    })),
  };
}

/** Run one operator command and return its exit code. */
export async function runOperator(
  command: string | undefined,
  args: OperatorArgs,
  deps: OperatorDeps,
): Promise<number> {
  const now = deps.now ?? Date.now;
  const secrets = redactionSecrets(deps.env);
  const full = args["show-assertions"] === true;
  const required = (name: keyof OperatorArgs): string => {
    const value = args[name];
    if (typeof value !== "string" || !value.trim()) {
      invalid(`--${name} is required`);
    }
    return value.trim();
  };
  const emit = (payload: unknown, summary?: string) =>
    deps.output(
      JSON.stringify(redactValue(payload, secrets), null, 2),
      summary ? redactValue(summary, secrets) : undefined,
    );
  const input = <S extends z.ZodType>(path: string, schema: S) => {
    const text = deps.readFile(path);
    const parsed = schema.safeParse(parseJsonSafely(text));
    if (!parsed.success) {
      invalid(
        `Input file does not match the schema at ${
          parsed.error.issues[0]?.path.join(".") || "root"
        }`,
      );
    }
    return { data: parsed.data, digest: sha256(text) };
  };
  const cap = () => {
    const raw = required("cap");
    const n = /^\d{1,2}$/.test(raw) ? Number(raw) : -1;
    if (n < 0 || n > RUN_CREDIT_CAP) {
      invalid(`--cap must be 0 to ${RUN_CREDIT_CAP}`);
    }
    return n;
  };
  const summarize = (result: AcquisitionResult) => {
    const base = {
      requestId: result.requestId,
      ok: result.ok,
      creditsSpent: result.creditsSpent,
      attempts: result.attempts,
      latencyMs: result.latencyMs,
    };
    return result.ok
      ? {
        ...base,
        origin: result.origin,
        record: recordView(result.record, full, now()),
      }
      : { ...base, error: result.error };
  };

  if (!command || !(COMMANDS as readonly string[]).includes(command)) {
    invalid(`Command must be one of ${COMMANDS.join(", ")}`);
  }
  if (command === "evaluate") {
    const split = (args.split ?? "development") as BenchmarkSplit;
    if (!["development", "validation", "holdout"].includes(split)) {
      invalid("Unknown --split");
    }
    if (split === "holdout" && !args.holdout) {
      invalid("The holdout split needs --holdout");
    }
    const run = await runFrameworkSplit(acquisitionSlice(deps.root), split, {
      allowHoldout: args.holdout === true,
    });
    emit(run);
    return run.populated > 0 && run.passed === run.populated ? 0 : 1;
  }

  const store = deps.store();
  const review = createReviewService(store, now);
  const ids = () =>
    args.assertions ? args.assertions.split(",").filter(Boolean) : [];
  switch (command) {
    case "kill":
      await store.setKilled(
        true,
        (args.reason ?? `Stopped by ${args.operator ?? "operator"}`).slice(
          0,
          200,
        ),
        now(),
      );
      emit(await store.control());
      return 0;
    case "release": {
      const config = loadAcquisitionConfig({
        BRIGHTDATA_KILL_SWITCH: deps.env.BRIGHTDATA_KILL_SWITCH,
      });
      await deps.gateway(store, config, { runCreditCap: 0 })
        .releaseKillSwitch(required("operator"));
      emit(await store.control());
      return 0;
    }
    case "record": {
      const { record, content } = await review.read(required("id"));
      emit({
        record: recordView(record, full, now()),
        ...(args["show-content"]
          ? {
            content: record.flags.includes("prompt_injection")
              ? ""
              : readableContent(content),
          }
          : {}),
      });
      return 0;
    }
    case "facts": {
      const facts = await review.facts();
      emit({
        count: facts.length,
        facts: full ? facts : facts.map((f) => ({
          ...f,
          assertion: {
            id: f.assertion.id,
            field: f.assertion.field,
            support: f.assertion.support,
          },
        })),
      });
      return 0;
    }
    case "assert": {
      const actor = required("operator");
      const { data } = input(required("file"), assertionInputs);
      const record = await review.assert(
        required("id"),
        data.map(({ basis, ...rest }) => ({
          ...rest,
          attribution: basis ? { author: actor.slice(0, 80), basis } : null,
        })),
        actor,
      );
      emit(recordView(record, full, now()));
      return 0;
    }
    case "promote": {
      const record = await review.promote(required("id"), {
        reviewer: required("operator"),
        assertionIds: ids(),
        publicationDate: args["publication-date"],
        allowOfficialPrimary: args["official-primary"] === true,
        allowIssuerFiling: args["issuer-filing"] === true,
      });
      emit(recordView(record, full, now()));
      return 0;
    }
    case "reject": {
      const record = await review.reject(required("id"), {
        reviewer: required("operator"),
        reason: required("reason"),
        assertionIds: ids(),
      });
      emit(recordView(record, full, now()));
      return 0;
    }
    case "export": {
      const current = new Map((await review.refresh()).map((r) => [r.id, r]));
      const wanted = required("id").split(",").slice(0, 10);
      const items = [];
      for (const id of wanted) {
        const read = await review.read(id);
        items.push({ ...read, record: current.get(id) ?? read.record });
      }
      const inputs = toMissionInputs(items, now());
      deps.writeExports(inputs);
      emit({
        exported: inputs.map((i) => ({
          id: i.id,
          path: `.orchestra/acquisition/${i.id}.txt`,
        })),
        withheld: wanted.length - inputs.length,
      });
      return 0;
    }
  }

  const config = loadAcquisitionConfig(deps.env);
  const gatewayWith = (extras: GatewayExtras) =>
    deps.gateway(store, config, {
      maxAttempts: 2,
      consumerHealthAuthorized: args["consumer-health"] === true,
      ...extras,
    });
  const budgetOf = async (
    entitlement: Parameters<typeof evaluateBudget>[0]["entitlement"],
  ) =>
    evaluateBudget({
      dailyLimit: config.dailyLimit,
      monthlyLimit: config.monthlyLimit,
      entitlement,
      usage: await store.usage(now(), entitlement),
      now: now(),
    });

  if (command === "assurance") {
    await review.refresh().catch((error: unknown) => {
      // The audit in the report names the unreadable record.
      if (toAcquisitionError(error).code !== "provenance_incomplete") {
        throw error;
      }
    });
    let entitlement: AssuranceInput["entitlement"];
    try {
      const account = await gatewayWith({ runCreditCap: 0 }).verifyAccount();
      const budget = await budgetOf(account.entitlement);
      entitlement = {
        leftCredits: account.entitlement.leftCredits,
        available: budget.available,
        allowance: budget.allowance,
        consumed: budget.consumed,
      };
    } catch (error) {
      entitlement = { error: toAcquisitionError(error).code };
    }
    const report = await buildAssuranceReport(store, {
      now: now(),
      entitlement,
    });
    emit(report, renderAssurance(report));
    // An unreadable entitlement keeps acquisition closed without failing discovery.
    const entitlementDown = "error" in report.entitlement &&
      report.entitlement.error === "missing_credentials";
    return report.dataIntegrity.length || (await store.control()).killed ||
        entitlementDown
      ? 1
      : 0;
  }

  if (command === "smoke") {
    const gateway = gatewayWith({
      runCreditCap: 1,
      maxAttempts: 1,
      bypassCache: true,
    });
    const before = await gateway.verifyAccount();
    if ((await budgetOf(before.entitlement)).available < 1) {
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
    const used = "entitlement" in after ? after.entitlement.usedCredits : null;
    const overspend = used !== null &&
      used - before.entitlement.usedCredits > result.creditsSpent;
    if (overspend) {
      await gateway.engageKillSwitch(
        "Smoke test used more credits than reserved",
      );
    }
    const content = result.ok &&
      result.content.toLowerCase().replace(/[‑–]/g, "-").includes(SMOKE_EXPECT);
    const passed = result.ok && content && used !== null && !overspend &&
      result.origin === "fresh" && result.creditsSpent === 1;
    emit(
      {
        passed,
        contentMatched: content,
        overspend,
        before,
        after,
        result: summarize(result),
      },
      `## Acquisition smoke test\n\n- passed: ${passed}\n- expected content present: ${content}\n- credits reserved: ${result.creditsSpent}\n- provider used before: ${before.entitlement.usedCredits}\n- provider used after: ${
        used ?? "unknown"
      }`,
    );
    return passed ? 0 : 1;
  }

  if (command === "cycle") {
    const { data } = input(required("file"), cycleSchema);
    const limit = cap();
    const changes = args.changes ? deps.changedFiles(args.changes) : undefined;
    const priority = args.priority ? Number(args.priority) : undefined;
    if (
      priority !== undefined &&
      !(Number.isInteger(priority) && priority >= 1 && priority <= 6)
    ) {
      invalid("--priority must be 1 to 6");
    }
    const cycle = await runSwarmCycle({
      gateway: gatewayWith({ runCreditCap: limit }),
      store,
      requests: data.requests,
      claims: data.claims,
      changes,
      creditCap: limit,
      highestPriority: priority,
      consumerHealthAuthorized: args["consumer-health"] === true,
      now,
    });
    const { records, ...rest } = cycle;
    const failed = cycle.outcomes.filter((o) => !o.result?.ok);
    const blocked = cycle.engineering.filter((f) => f.severity === "block");
    emit(
      {
        ...rest,
        liveRecords: records.length,
        outcomes: cycle.outcomes.map((o) => ({
          ...o,
          result: o.result ? summarize(o.result) : null,
        })),
      },
      `## Acquisition cycle\n\n- outcomes: ${cycle.outcomes.length}\n- failed or skipped: ${failed.length}\n- deferred: ${cycle.advisory.deferred.length}\n- rejected by mission screening: ${cycle.rejected.length}\n- credits spent: ${
        cycle.outcomes.reduce((n, o) => n + (o.result?.creditsSpent ?? 0), 0)
      }\n- blocking engineering findings: ${blocked.length}`,
    );
    return failed.length || blocked.length ? 1 : 0;
  }

  const configuration = required("configuration") as Configuration;
  if (
    !["official_only", "brightdata_only", "combined"].includes(configuration)
  ) {
    invalid("Unknown --configuration");
  }
  const { data, digest } = input(
    args.file ?? "data/acquisition/benchmark-cases.json",
    benchmarkSchema,
  );
  const { cases } = data;
  const limit = configuration === "official_only" ? 0 : cap();
  if (configuration !== "official_only" && limit < cases.length) {
    invalid(`--cap must cover one credit for each of ${cases.length} cases`);
  }
  const gateway = gatewayWith({ runCreditCap: limit, isolateEvidence: true });
  if (limit > 0) await gateway.verifyAccount();
  const observations = await runConfiguration(configuration, gateway, cases);
  const score = scoreRuns(configuration, cases, observations, {
    now: now(),
    creditCap: limit,
  });
  emit(
    {
      ranAt: new Date(now()).toISOString(),
      commit: deps.commit(),
      casesSha256: digest,
      extractionVersion: EXTRACTION_VERSION,
      store: store.durable ? "postgres" : "memory",
      creditCap: limit,
      references: cases.map((c) => ({ id: c.id, ...c.reference })),
      score,
      observations: observations.map((o) => ({
        caseId: o.caseId,
        results: o.results.map((r) =>
          r.ok
            ? {
              ok: true,
              origin: r.origin,
              creditsSpent: r.creditsSpent,
              attempts: r.attempts,
              latencyMs: r.latencyMs,
              recordId: r.record.id,
              sourceId: r.record.sourceId,
              acquisitionMethod: r.record.acquisitionMethod,
              retrievedAt: r.record.retrievedAt,
              publicationDate: r.record.publicationDate,
              contentHash: r.record.contentHash,
              flags: r.record.flags,
              claims: r.record.assertions
                .filter((a) =>
                  cases.find((c) => c.id === o.caseId)?.expected.some((e) =>
                    e.field === a.field
                  )
                )
                .map(({ field, value, kind, status }) => ({
                  field,
                  value,
                  kind,
                  status,
                })),
            }
            : summarize(r)
        ),
      })),
    },
    `## Acquisition benchmark (${configuration})\n\n- failed requests: ${score.failedRequests} of ${score.requests}\n- credits: ${score.repeatTraffic.creditsConsumed}`,
  );
  return score.failedRequests || score.repeatFailures || !score.budgetEnforced
    ? 1
    : 0;
}

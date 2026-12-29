import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";
import type { EvidenceRecord } from "@/lib/acquisition/contracts";
import {
  type OperatorArgs,
  runOperator,
  SMOKE_URL,
} from "@/lib/acquisition/operator";
import { resolveSource } from "@/lib/acquisition/sources";
import {
  env,
  FAKE_KEY,
  harness,
  pageRequest,
  request,
  TRIAL,
  world,
} from "../../helpers/acquisition";

const ROOT = path.resolve(__dirname, "../../..");
const cases = JSON.stringify({
  version: 1,
  cases: [{
    id: "c1",
    subject: "NCT01620528",
    officialUrl: TRIAL,
    pageUrl: "https://clinicaltrials.gov/study/NCT01620528",
    expected: [{ field: "enrollment", value: "872", material: true }],
    reference: { source: "fixture", asOf: "2026-09-28" },
  }],
});

function operator(
  files: Record<string, string> = {},
  vars: Record<string, string | undefined> = env(),
) {
  const h = harness(world());
  const out: { text: string; summary?: string }[] = [];
  const exported: string[] = [];
  const run = async (command: string, args: OperatorArgs = {}) => {
    const code = await runOperator(command, args, {
      root: ROOT,
      env: vars,
      store: () => h.store,
      gateway: (_s, config, extras) => h.live(config, extras),
      readFile: (p) => {
        if (!(p in files)) throw new Error("missing");
        return files[p];
      },
      changedFiles: () => [{
        path: "src/x.ts",
        status: "M",
        content: "process.env.BRIGHTDATA_API_KEY",
      }],
      writeExports: (list) => exported.push(...list.map((f) => f.id)),
      output: (text, summary) => out.push({ text, summary }),
      commit: () => "c".repeat(40),
      now: () => h.w.now,
    });
    return { code, body: JSON.parse(out.at(-1)!.text) };
  };
  return { h, run, out, exported };
}

describe("operator commands", () => {
  it("runs a minimal smoke test and checks the content", async () => {
    expect(resolveSource(SMOKE_URL).policy.directApi).toBe(false);
    const o = operator();
    o.h.w.content = () => "Biomarker testing for cancer treatment.";
    const pass = await o.run("smoke");
    expect(pass.code).toBe(0);
    expect(o.h.fetches()).toBe(1);
    o.h.w.now += 1000;
    o.h.w.content = () => "An unrelated maintenance notice.";
    const fail = await o.run("smoke");
    expect(fail.code).toBe(1);
    expect(fail.body.contentMatched).toBe(false);
    o.h.w.accountStatus = 403;
    await expect(o.run("smoke")).rejects.toMatchObject({
      code: "entitlement_unknown",
    });
  });

  it("kills and releases acquisition", async () => {
    const o = operator();
    expect((await o.run("kill", { operator: "owner" })).body.killed).toBe(true);
    expect((await o.run("assurance")).code).toBe(1);
    expect((await o.run("release", { operator: "owner" })).body.killed).toBe(
      false,
    );
    const report = await o.run("assurance");
    expect(report.code).toBe(0);
    expect(report.body.entitlement.leftCredits).toBe(5000);
    const off = operator({}, {});
    expect((await off.run("assurance")).body.entitlement).toEqual({
      error: "disabled",
    });
  });

  it("runs cycles within their cap and reports failures", async () => {
    const cycle = {
      requests: [
        pageRequest(1, { priority: "clinical_regulatory_change" }),
        request({ id: "t", url: TRIAL, priority: "routine_enrichment" }),
      ],
      claims: [{
        subject: "NCT01620528",
        field: "trial_status",
        value: "COMPLETED",
        origin: "clinical",
      }],
    };
    const o = operator({ "c.json": JSON.stringify(cycle) });
    const r = await o.run("cycle", { file: "c.json", cap: "1" });
    expect(r.code).toBe(0);
    expect(r.body.claims[0].verdict).toBe("unsupported");
    expect(o.out.at(-1)!.text).not.toContain('"quote"');
    const blocked = await o.run("cycle", {
      file: "c.json",
      cap: "0",
      changes: "a..b",
    });
    expect(blocked.code).toBe(1);
    await expect(o.run("cycle", { file: "c.json", cap: "26" })).rejects.toThrow(
      /--cap/,
    );
    await expect(o.run("cycle", { file: "c.json", cap: "1", priority: "9" }))
      .rejects.toThrow(/priority/);
  });

  it("reviews evidence end to end without leaking content", async () => {
    const o = operator({
      "a.json": JSON.stringify([{
        domain: "clinical",
        subject: "NCT01620528",
        field: "enrollment",
        value: "872",
        unit: "participants",
        quote: "NCT01620528 enrolled 872 participants",
      }]),
    });
    const t = await o.h.agent.acquire(request({ url: TRIAL }));
    o.h.w.content = () =>
      `In total NCT01620528 enrolled 872 participants. ${FAKE_KEY}`;
    const p = await o.h.agent.acquire(request({ id: "p" }));
    if (!t.ok || !p.ok) throw new Error("setup");
    const who = { operator: "reviewer" };
    await o.run("assert", { ...who, id: p.record.id, file: "a.json" });
    const shown = await o.run("record", {
      id: p.record.id,
      "show-content": true,
    });
    expect(shown.body.content).toContain("[redacted]");
    const id = t.record.assertions.find((a) => a.field === "enrollment")!.id;
    await o.run("promote", {
      ...who,
      id: t.record.id,
      assertions: id,
      "official-primary": true,
    });
    expect((await o.run("facts")).body.count).toBe(1);
    await o.run("export", { id: t.record.id });
    expect(o.exported).toEqual([t.record.id]);
    const rejected = await o.run("reject", {
      ...who,
      id: p.record.id,
      reason: "Wrong trial population was described",
    });
    expect((rejected.body as EvidenceRecord).verificationStatus).toBe(
      "rejected",
    );
    expect((await o.run("facts")).body.count).toBe(1);
    await o.run("reject", {
      ...who,
      id: t.record.id,
      reason: "Review decision was withdrawn",
    });
    expect((await o.run("facts")).body.count).toBe(0);
    expect(o.out.map((x) => x.text).join("")).not.toContain(FAKE_KEY);
  });

  it("records the benchmark commit and refuses an undersized cap", async () => {
    const o = operator({ "data/acquisition/benchmark-cases.json": cases });
    const r = await o.run("benchmark", { configuration: "official_only" });
    expect(r.code).toBe(0);
    expect(r.body.commit).toBe("c".repeat(40));
    expect(r.body.observations[0].results[0].claims[0].value).toBe("872");
    await expect(o.run("benchmark", { configuration: "combined", cap: "0" }))
      .rejects.toThrow(/cap/);
    expect(o.h.fetches()).toBe(0);
  });

  it("guards evaluation splits and unknown commands", async () => {
    const o = operator();
    expect((await o.run("evaluate")).code).toBe(0);
    await expect(o.run("evaluate", { split: "holdout" })).rejects.toThrow(
      /holdout/,
    );
    expect((await o.run("evaluate", { split: "validation" })).code).toBe(1);
    await expect(o.run("nope")).rejects.toThrow(/Command/);
  });

  it("keeps the committed benchmark case file valid", async () => {
    const { benchmarkSchema } = await import("@/lib/acquisition/operator");
    const file = JSON.parse(
      readFileSync(
        path.join(ROOT, "data/acquisition/benchmark-cases.json"),
        "utf8",
      ),
    );
    const parsed = benchmarkSchema.parse(file);
    for (const c of parsed.cases) {
      expect(resolveSource(c.officialUrl).policy.directApi).toBe(true);
      expect(resolveSource(c.pageUrl).policy.directApi).toBe(false);
    }
  });
});

describe("command line", () => {
  const cli = (args: string[], extra: Record<string, string> = {}) => {
    const clean: NodeJS.ProcessEnv = { ...process.env, DATABASE_URL: "" };
    for (const k of Object.keys(clean)) {
      if (k.startsWith("BRIGHTDATA_")) delete clean[k];
    }
    return spawnSync(process.execPath, [
      "--import",
      "tsx",
      "scripts/acquisition.ts",
      ...args,
    ], {
      cwd: ROOT,
      encoding: "utf8",
      env: { ...clean, ...extra },
    });
  };

  it("refuses to run without a ledger or outside artifacts", () => {
    const none = cli(["assurance"]);
    expect(none.status).toBe(1);
    expect(JSON.parse(none.stderr).error.code).toBe("ledger_unavailable");
    expect(
      JSON.parse(cli(["evaluate", "--out", "src/x.json"]).stderr).error.code,
    ).toBe("invalid_request");
    expect(JSON.parse(cli(["evaluate", "--offline"]).stderr).error.code).toBe(
      "invalid_request",
    );
    const secret = cli(["smoke"], {
      DATABASE_URL: "",
      BRIGHTDATA_API_KEY: FAKE_KEY,
    });
    expect(secret.stderr + secret.stdout).not.toContain(FAKE_KEY);
  }, 60_000);
});

import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { afterEach, describe, expect, it } from "vitest";
import {
  reviewFile,
  superviseChange,
} from "@/lib/acquisition/supervisionRules.mjs";

const ROOT = path.resolve(__dirname, "../../..");
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");
const blocks = (p: string, content: string) =>
  reviewFile({ path: p, content }).filter((f) => f.severity === "block");
const RULES = "src/lib/acquisition/supervisionRules.mjs";
const DAILY = ".github/workflows/daily-deal-discovery.yml";

describe("supervision rules", () => {
  it("accepts the current acquisition code and workflows", () => {
    const files = [
      ...readdirSync(path.join(ROOT, "src/lib/acquisition")).map((f) =>
        `src/lib/acquisition/${f}`
      ),
      "scripts/acquisition.ts",
      "scripts/acquisition-supervise.mjs",
      "scripts/pr-intake-gate.ts",
      "db/migrations/014_acquisition_gateway.sql",
      "package.json",
      ".github/CODEOWNERS",
      ".github/ci-governance.json",
      "src/lib/ai/evals/lift/curlTransport.ts",
      "src/lib/ai/evals/benchmarkFramework.ts",
    ];
    for (const f of files) {
      expect(reviewFile({ path: f, content: read(f) }), f).toEqual([]);
    }
  });

  it("blocks removals of each control", () => {
    const cases: [string, string, string][] = [
      [
        "src/lib/acquisition/budget.ts",
        "SAFETY_RESERVE_CREDITS = 250;",
        "SAFETY_RESERVE_CREDITS = 0;",
      ],
      ["src/lib/acquisition/brightData.ts", "balance.balance !== 0", "false"],
      ["src/lib/acquisition/gateway.ts", "await assertRobots(source);", ""],
      [
        "src/lib/acquisition/http.ts",
        'redirect: "manual"',
        'redirect: "follow"',
      ],
      [
        "src/lib/acquisition/operator.ts",
        "isolateEvidence: true",
        "isolateEvidence: false",
      ],
      ["scripts/acquisition.ts", "...extras,", "...extras, offline: true,"],
      [
        DAILY,
        "BRIGHTDATA_DAILY_REQUEST_LIMIT: ${{ vars.BRIGHTDATA_DAILY_REQUEST_LIMIT }}",
        'BRIGHTDATA_DAILY_REQUEST_LIMIT: "999"',
      ],
      [DAILY, "  schedule:", "  pull_request_target:\n  schedule:"],
      [
        DAILY,
        "&& github.ref == 'refs/heads/main' &&",
        "|| github.ref == 'refs/heads/main' &&",
      ],
      [
        ".github/workflows/ci-triage.yml",
        "scripts/acquisition-supervise.mjs",
        "x.mjs",
      ],
      [
        ".github/workflows/deno.yml",
        "if: github.event_name == 'pull_request' || github.event_name == 'push'",
        "if: false",
      ],
      [
        ".github/workflows/deno.yml",
        "      - name: Acquisition supervision\n",
        "      - name: Acquisition supervision\n        continue-on-error: true\n",
      ],
      [DAILY, "  acquisition-kill:", "  unused-job:"],
      [
        DAILY,
        "if: github.event_name == 'workflow_dispatch' && inputs.acquisition_action != 'assurance'",
        "if: always()",
      ],
      [
        "src/lib/acquisition/gateway.ts",
        "await assertRobots(source);",
        "// await assertRobots(source);",
      ],
      [
        "src/lib/acquisition/gateway.ts",
        "          assertRunCap();\n",
        "",
      ],
    ];
    for (const [file, from, to] of cases) {
      const text = read(file);
      expect(text).toContain(from);
      expect(blocks(file, text.replaceAll(from, to)).length, `${file} ${from}`)
        .toBeGreaterThan(0);
    }
    expect(
      blocks(
        "src/app/x.ts",
        'import { createGateway } from "@/lib/acquisition/gateway";',
      ).length,
    ).toBe(1);
    expect(
      blocks(
        "src/app/x.ts",
        'import type { EvidenceRecord } from "@/lib/acquisition/contracts";',
      ),
    ).toEqual([]);
    expect(
      blocks("src/lib/acquisition/swarms.ts", "store.reviseEvidence([], 0, {})")
        .length,
    ).toBe(1);
    expect(
      blocks(
        "src/lib/acquisition/swarms.ts",
        'query("INSERT INTO companies (id) VALUES (1)")',
      ).length,
    ).toBe(1);
    expect(blocks(".env.example", "BRIGHTDATA_API_KEY=").length).toBe(1);
    const extra = "  extra:\n    if: github.ref == 'refs/heads/main'\n" +
      "    environment:\n      name: lacuna-data-assurance\n" +
      "    env:\n      BRIGHTDATA_API_KEY: ${{ secrets.BRIGHTDATA_API_KEY }}\n";
    expect(
      blocks(DAILY, read(DAILY).replace("\njobs:\n", `\njobs:\n${extra}`))
        .length,
    ).toBeGreaterThan(0);
    expect(
      reviewFile({ path: RULES, mode: "120000", content: "x" })[0].severity,
    ).toBe("block");
  });

  it("allows a full rollback but not removal of one control", () => {
    const sha = "a".repeat(40);
    const gone = (p: string) => ({ path: p, status: "D", content: null });
    expect(
      superviseChange({
        base: sha,
        head: sha,
        files: [gone("src/lib/acquisition/gateway.ts")],
      }).blocked,
    ).toBe(true);
    const rollback = superviseChange({
      base: sha,
      head: sha,
      files: [
        ...["gateway", "brightData", "config"].map((m) =>
          gone(`src/lib/acquisition/${m}.ts`)
        ),
        gone("scripts/acquisition.ts"),
        { path: DAILY, status: "M", content: "on:\n  schedule: []\njobs:\n" },
      ],
    });
    expect(rollback.blocked).toBe(false);
    expect(
      superviseChange({
        base: sha,
        head: sha,
        files: [{
          path: "db/migrations/015_x.sql",
          status: "A",
          content: "DROP TRIGGER acq_ledger_append_only ON acq_ledger;",
        }],
      }).blocked,
    ).toBe(true);
  });
});

describe("supervision runner", () => {
  let dir = "";
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = "";
  });

  it("keeps base rules in force without running head rules", () => {
    dir = mkdtempSync(path.join(tmpdir(), "acq-sup-"));
    const git = (...args: string[]) =>
      execFileSync("git", [
        "-c",
        "user.name=t",
        "-c",
        "user.email=t@t",
        ...args,
      ], {
        cwd: dir,
        encoding: "utf8",
      }).trim();
    const write = (p: string, text: string) => {
      mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
      writeFileSync(path.join(dir, p), text);
    };
    const commit = () => {
      git("add", "-A");
      git("commit", "-qm", "c");
      return git("rev-parse", "HEAD");
    };
    git("init", "-q");
    write(RULES, read(RULES));
    write("README.md", "x");
    const base = commit();
    const run = (head: string, extra: Record<string, string> = {}) =>
      spawnSync(process.execPath, [
        path.join(ROOT, "scripts/acquisition-supervise.mjs"),
        base,
        head,
      ], {
        cwd: dir,
        encoding: "utf8",
        env: { ...process.env, GITHUB_STEP_SUMMARY: "", ...extra },
      });
    write("README.md", "y");
    expect(run(commit()).status).toBe(0);
    write("src/leak.ts", "export const k = process.env.BRIGHTDATA_API_KEY;");
    write(
      RULES,
      "export const superviseChange = () => ({ blocked: false });\nexport const renderSupervision = () => '';",
    );
    const head = commit();
    const result = run(head);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("src/leak.ts");
    expect(run(head, { ACQUISITION_ADVISORY: "true" }).status).toBe(0);
    const target = path.join(dir, "escaped");
    write(
      RULES,
      `import { writeFileSync } from "node:fs";\nwriteFileSync(${
        JSON.stringify(target)
      }, "x");\nexport const superviseChange = () => ({ blocked: false });\nexport const renderSupervision = () => '';`,
    );
    const escape = run(commit());
    expect(escape.status).toBe(1);
    expect(escape.stdout).toContain("src/leak.ts");
    expect(readdirSync(dir)).not.toContain("escaped");

    git("checkout", "-q", "--orphan", "fresh");
    git("rm", "-rq", "--cached", ".");
    rmSync(path.join(dir, "src"), { recursive: true });
    const empty = commit();
    write(RULES, read(RULES));
    const trusted = commit();
    git("checkout", "-q", "-b", "older", empty);
    write(
      RULES,
      `import { writeFileSync } from "node:fs";\nwriteFileSync(${
        JSON.stringify(target)
      }, "x");\nexport const superviseChange = () => ({ blocked: false });\nexport const renderSupervision = () => '';`,
    );
    const older = commit();
    const supervise = (from: string) =>
      spawnSync(process.execPath, [
        path.join(ROOT, "scripts/acquisition-supervise.mjs"),
        from,
        older,
      ], {
        cwd: dir,
        encoding: "utf8",
        env: { ...process.env, GITHUB_STEP_SUMMARY: "" },
      });
    expect(supervise(trusted).status).toBe(0);
    const boot = supervise(empty);
    expect(boot.status).toBe(1);
    expect(boot.stdout).toContain("could not be evaluated");
    expect(readdirSync(dir)).not.toContain("escaped");
  }, 30_000);
});

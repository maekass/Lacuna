/**
 * Operator command for the acquisition gateway.
 *
 * npm run acquisition -- <evaluate|assurance|smoke|cycle|benchmark|record|facts|assert|promote|reject|export|kill|release>
 */

import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import process from "node:process";
import { parseArgs } from "node:util";
import { createBrightDataAdapter } from "../src/lib/acquisition/brightData";
import { redactionSecrets } from "../src/lib/acquisition/config";
import {
  AcquisitionError,
  describeError,
  toAcquisitionError,
} from "../src/lib/acquisition/errors";
import { createGateway } from "../src/lib/acquisition/gateway";
import { fetchTransport } from "../src/lib/acquisition/http";
import { runOperator } from "../src/lib/acquisition/operator";
import { createPostgresStore } from "../src/lib/acquisition/postgresStore";
import { redactValue } from "../src/lib/acquisition/security";
import { closePool } from "../src/lib/data/dbClient";

const ROOT = resolve(".");
const EXPORTS = join(ROOT, ".orchestra", "acquisition");
const SCANNABLE =
  /(^|\/)(Dockerfile|\.env[^/]*|Makefile|CODEOWNERS)$|\.(m?[jt]sx?|c[jt]s|py|sh|ya?ml|md|mdx|sql|jsonc?|example|toml|txt|env|bash|cs|html|ini|cfg|conf)$/;

function git(args: string[]): string {
  try {
    return execFileSync("git", args, {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    throw new AcquisitionError(
      "invalid_request",
      "Git could not read the requested commits",
    );
  }
}

function readFile(path: string): string {
  try {
    const full = realpathSync(resolve(ROOT, path));
    if (!full.startsWith(realpathSync(ROOT) + sep)) throw new Error("outside");
    if (statSync(full).size > 1024 * 1024) throw new Error("large");
    return readFileSync(full, "utf8");
  } catch {
    throw new AcquisitionError(
      "invalid_request",
      "Input file is missing, outside the repository or unreadable",
    );
  }
}

function changedFiles(range: string) {
  const [base, head, ...rest] = range.split("..");
  if (
    rest.length || !/^[0-9a-f]{40}$/.test(base ?? "") ||
    !/^[0-9a-f]{40}$/.test(head ?? "")
  ) {
    throw new AcquisitionError(
      "invalid_request",
      "--changes must be <base-sha>..<head-sha>",
    );
  }
  const parts = git([
    "diff",
    "--raw",
    "--no-renames",
    "-z",
    `${base}...${head}`,
  ])
    .split("\0").filter(Boolean);
  const files: {
    path: string;
    status: string;
    mode?: string;
    content: string | null;
  }[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const [, mode, , , status] = parts[i].split(" ");
    const path = parts[i + 1];
    files.push(
      status === "D" ? { path, status, content: null } : {
        path,
        status,
        mode,
        content: SCANNABLE.test(path) ? git(["show", `${head}:${path}`]) : "",
      },
    );
  }
  return files;
}

async function main(): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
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
        changes: { type: "string" },
        split: { type: "string" },
        priority: { type: "string" },
        "consumer-health": { type: "boolean" },
        "show-assertions": { type: "boolean" },
        "show-content": { type: "boolean" },
        "official-primary": { type: "boolean" },
        "issuer-filing": { type: "boolean" },
        holdout: { type: "boolean" },
      },
    });
  } catch {
    throw new AcquisitionError(
      "invalid_request",
      "Unknown or malformed option",
    );
  }
  const { out, ...args } = parsed.values;
  if (out !== undefined) {
    const target = resolve(ROOT, out);
    if (!target.startsWith(join(ROOT, "artifacts") + sep)) {
      throw new AcquisitionError(
        "invalid_request",
        "--out must be inside artifacts/",
      );
    }
  }
  return await runOperator(parsed.positionals[0], args, {
    root: ROOT,
    env: process.env,
    store: () => {
      if (!process.env.DATABASE_URL) {
        throw new AcquisitionError(
          "ledger_unavailable",
          "DATABASE_URL is required for the shared ledger",
        );
      }
      return createPostgresStore();
    },
    gateway: (store, config, extras) =>
      createGateway({
        config,
        store,
        transport: fetchTransport,
        provider: config.enabled && config.apiKey
          ? createBrightDataAdapter(config.apiKey, fetchTransport)
          : null,
        paceLiveRequests: true,
        log: (entry) => console.error(JSON.stringify(entry)),
        ...extras,
      }),
    readFile,
    changedFiles,
    writeExports: (files) => {
      rmSync(EXPORTS, { recursive: true, force: true });
      mkdirSync(EXPORTS, { recursive: true });
      for (const file of files) {
        if (!/^[A-Za-z0-9._-]+$/.test(file.id)) {
          throw new AcquisitionError("invalid_request", "Unsafe export name");
        }
        writeFileSync(join(EXPORTS, `${file.id}.txt`), file.text);
      }
    },
    output: (text, summary) => {
      console.log(text);
      if (out) {
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, `${text}\n`);
      }
      if (summary && process.env.GITHUB_STEP_SUMMARY) {
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
      }
    },
    commit: () => git(["rev-parse", "HEAD"]).trim(),
  });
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
          redactionSecrets(process.env),
        ),
      ),
    );
    process.exitCode = 1;
  })
  .finally(() => closePool().catch(() => undefined));

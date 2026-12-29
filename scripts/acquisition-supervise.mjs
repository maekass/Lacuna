/** Run acquisition supervision over an exact commit range. */

import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

const RULES = "src/lib/acquisition/supervisionRules.mjs";
const git = (args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });
const show = (sha, path) => {
  try {
    return git(["show", `${sha}:${path}`]);
  } catch {
    return null;
  }
};

/** Evaluate rules in a child that cannot write files or start processes. */
function evaluate(scratch, index, source) {
  const rules = join(scratch, `rules-${index}.mjs`);
  const runner = join(scratch, `runner-${index}.mjs`);
  writeFileSync(rules, source);
  writeFileSync(
    runner,
    `import { readFileSync } from "node:fs";
import process from "node:process";
import { renderSupervision, superviseChange } from "./rules-${index}.mjs";
const result = superviseChange(JSON.parse(readFileSync("change.json", "utf8")));
process.stdout.write(JSON.stringify({
  blocked: result.blocked !== false,
  text: String(renderSupervision(result)),
}));`,
  );
  const output = execFileSync(
    process.execPath,
    ["--permission", `--allow-fs-read=${scratch}`, runner],
    {
      cwd: scratch,
      env: {},
      encoding: "utf8",
      timeout: 60_000,
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  const parsed = JSON.parse(output);
  return {
    blocked: parsed.blocked !== false,
    text: String(parsed.text).slice(0, 200_000),
  };
}

/** Read a change set between two full SHAs as supervision input. */
function readChangeSet(base, head) {
  const mergeBase = git(["merge-base", base, head]).trim();
  const parts = git([
    "diff",
    "--raw",
    "--no-renames",
    "-z",
    mergeBase,
    head,
  ]).split("\0").filter((p) => p !== "");
  const files = [];
  for (let i = 0; i < parts.length; i += 2) {
    const [, mode, , , status] = parts[i].split(" ");
    const path = parts[i + 1];
    if (status === "D") {
      files.push({ path, status, content: null });
      continue;
    }
    const scannable =
      /(^|\/)(Dockerfile|\.env[^/]*|Makefile|CODEOWNERS)$|\.(m?[jt]sx?|c[jt]s|py|sh|ya?ml|md|mdx|sql|jsonc?|example|toml|txt|env|bash|cs|html|ini|cfg|conf)$/
        .test(path);
    const content = scannable ? (show(head, path) ?? "") : "";
    files.push({ path, status, mode, content });
  }
  return { mergeBase, files };
}

function main() {
  const base = process.argv[2] || process.env.ACQUISITION_BASE_SHA;
  const head = process.argv[3] || process.env.ACQUISITION_HEAD_SHA;
  if (
    !/^[0-9a-f]{40}$/.test(base ?? "") || !/^[0-9a-f]{40}$/.test(head ?? "")
  ) {
    console.error("usage: acquisition-supervise.mjs <base-sha> <head-sha>");
    process.exit(2);
  }
  const { mergeBase, files } = readChangeSet(base, head);
  // Only the rules the base commit already accepted run here. Head rules run
  // solely to bootstrap the first version.
  const trusted = show(mergeBase, RULES);
  const sources = [trusted ?? show(head, RULES)].filter(Boolean);
  const scratch = realpathSync(
    mkdtempSync(join(tmpdir(), "acquisition-supervise-")),
  );
  const rendered = new Set();
  let blocked = sources.length === 0;
  try {
    writeFileSync(
      join(scratch, "change.json"),
      JSON.stringify({ base: mergeBase, head, files }),
    );
    for (const [i, source] of sources.entries()) {
      try {
        const result = evaluate(scratch, i, source);
        rendered.add(result.text);
        blocked = blocked || result.blocked;
      } catch {
        rendered.add("Supervision rules could not be evaluated.\n");
        blocked = true;
      }
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  const text = [...rendered].join("\n") || "No supervision rules found.\n";
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  }
  process.exit(blocked && process.env.ACQUISITION_ADVISORY !== "true" ? 1 : 0);
}

main();

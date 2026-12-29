/** Run acquisition supervision over an exact commit range. */

import { execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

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

const base = process.argv[2] || process.env.ACQUISITION_BASE_SHA;
const head = process.argv[3] || process.env.ACQUISITION_HEAD_SHA;
if (!/^[0-9a-f]{40}$/.test(base ?? "") || !/^[0-9a-f]{40}$/.test(head ?? "")) {
  console.error("usage: acquisition-supervise.mjs <base-sha> <head-sha>");
  process.exit(2);
}

const mergeBase = git(["merge-base", base, head]).trim();
const parts = git([
  "diff",
  "--name-status",
  "--no-renames",
  "-z",
  mergeBase,
  head,
]).split("\0").filter(Boolean);
const files = [];
for (let i = 0; i < parts.length; i += 2) {
  const status = parts[i];
  const path = parts[i + 1];
  if (status === "D") {
    files.push({ path, status, content: null });
    continue;
  }
  const scannable =
    /(^|\/)(Dockerfile|\.env[^/]*)$|\.(m?[jt]sx?|cjs|py|sh|ya?ml|md|sql|json|example|toml|txt|env|bash)$/
      .test(path);
  const content = scannable ? show(head, path) ?? "" : "";
  files.push({ path, status, content });
}

// Rules from the base commit still apply when a change rewrites them.
const sources = [
  ...new Set([show(mergeBase, RULES), show(head, RULES)].filter(Boolean)),
];
const scratch = mkdtempSync(join(tmpdir(), "acquisition-supervise-"));
const rendered = new Set();
let blocked = sources.length === 0;
try {
  for (const [i, source] of sources.entries()) {
    const file = join(scratch, `rules-${i}.mjs`);
    writeFileSync(file, source);
    const rules = await import(pathToFileURL(file).href);
    const result = rules.superviseChange({ base: mergeBase, head, files });
    rendered.add(rules.renderSupervision(result));
    blocked = blocked || result.blocked;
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

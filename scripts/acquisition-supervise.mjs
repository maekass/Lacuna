/** Run acquisition supervision over an exact commit range. */

import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const rulesUrl = process.argv[4]
  ? pathToFileURL(resolve(process.argv[4])).href
  : "../src/lib/acquisition/supervisionRules.mjs";
const { renderSupervision, superviseChange } = await import(rulesUrl);
const [base, head] = process.argv.slice(2, 4);
const git = (args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

if (!/^[0-9a-f]{40}$/.test(base ?? "") || !/^[0-9a-f]{40}$/.test(head ?? "")) {
  console.error(
    "usage: acquisition-supervise.mjs <base-sha> <head-sha> [rules-module]",
  );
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
    /\.(m?[jt]sx?|cjs|py|sh|ya?ml|md|sql|json|example|toml|txt|env)$/.test(
      path,
    );
  const content = scannable ? git(["show", `${head}:${path}`]) : "";
  files.push({ path, status, content });
}
const result = superviseChange({ base: mergeBase, head, files });
const text = renderSupervision(result);
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
}
process.exit(result.blocked ? 1 : 0);

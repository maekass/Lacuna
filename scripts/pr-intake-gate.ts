/**
 * Pull-request intake checks that reject spam and low-quality drive-by PRs.
 * Maintainers keep a smaller set of hard stops. The gate never closes a PR.
 */

import { pathToFileURL } from "node:url";

export const INTAKE_LAYERS = [
  "empty-diff",
  "secret-files",
  "title",
  "body",
  "spam-phrases",
  "sensitive-paths",
  "first-timer-size",
  "open-pr-flood",
  "readme-driveby",
] as const;

export type IntakeLayer = (typeof INTAKE_LAYERS)[number];

export interface PrIntakeInput {
  title: string;
  body: string;
  author: string;
  association: string;
  changedFiles: string[];
  /** Unique changed files. Rename sources stay in `changedFiles` for path checks. */
  changedFileCount?: number;
  additions: number;
  deletions: number;
  openPrCountForAuthor: number;
}

export interface PrIntakeFinding {
  layer: IntakeLayer;
  message: string;
}

const MAINTAINER_ASSOCIATIONS = new Set([
  "OWNER",
  "MEMBER",
  "COLLABORATOR",
]);

const FIRST_TIMER_ASSOCIATIONS = new Set([
  "FIRST_TIME_CONTRIBUTOR",
  "FIRST_TIMER",
  "NONE",
]);

const PLACEHOLDER_TITLES =
  /^(update|fix|test|wip|asdf|pr|changes|misc|stuff|hello|hi)$/i;

const SPAM_PHRASES =
  /\b(hacktoberfest|add my name|please merge( this)?|first contribution|update readme\.md|typo fix only)\b/i;

const SECRET_FILE =
  /(^|\/)(\.env(\..+)?|id_rsa|id_ed25519|credentials\.json|.+\.pem|.+\.p12|.+\.pfx)$/i;

const PUBLIC_ENV_TEMPLATE = /(^|\/)\.env\.example$/i;

const SENSITIVE_PATH =
  /(^|\/)(\.github\/|CODEOWNERS$|SECURITY\.md$|scripts\/pr-intake-gate\.ts$|scripts\/configure-branch-protection\.sh$|src\/data\/dataset\.verified\.json$|src\/lib\/acquisition\/|scripts\/acquisition\.ts$|scripts\/acquisition-supervise\.mjs$|db\/migrations\/014_acquisition_gateway\.sql$)/;

const TEMPLATE_LINES = new Set([
  "## Summary",
  "What does this pull request change?",
  "## Why",
  "Why is this change needed?",
  "## Test plan",
  "How did you verify it? Name the commands or pages you checked.",
  "## Checklist",
  "- [ ] The change uses the verified dataset and does not invent figures.",
  "- [ ] I did not commit secrets, credentials, or local environment files.",
  "- [ ] This is not a README-only, contributor-list, or other drive-by edit.",
  "- [x] The change uses the verified dataset and does not invent figures.",
  "- [x] I did not commit secrets, credentials, or local environment files.",
  "- [x] This is not a README-only, contributor-list, or other drive-by edit.",
]);

const README_ONLY = /^(README\.md|CONTRIBUTORS\.md|CONTRIBUTORS)$/i;

const FIRST_TIMER_MAX_FILES = 25;
const FIRST_TIMER_MAX_LINES = 800;
const MAX_OPEN_PRS = 3;
const MIN_TITLE_LENGTH = 12;
const MIN_BODY_LENGTH = 80;

/** True when GitHub reports the author as a repository maintainer. */
export function isMaintainer(association: string): boolean {
  return MAINTAINER_ASSOCIATIONS.has(association.trim().toUpperCase());
}

function isFirstTimer(association: string): boolean {
  return FIRST_TIMER_ASSOCIATIONS.has(association.trim().toUpperCase());
}

function normalizeFiles(files: string[]): string[] {
  return files.map((file) => file.trim()).filter((file) => file.length > 0);
}

function isSecretFile(file: string): boolean {
  return !PUBLIC_ENV_TEMPLATE.test(file) && SECRET_FILE.test(file);
}

/** Body text with the stock pull request template removed. */
export function contributorAuthoredBody(body: string): string {
  return body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !TEMPLATE_LINES.has(line))
    .join("\n")
    .trim();
}

/**
 * Evaluate one pull request against the intake layers.
 * An empty finding list means the PR may proceed to the rest of CI.
 */
export function evaluatePrIntake(input: PrIntakeInput): PrIntakeFinding[] {
  const findings: PrIntakeFinding[] = [];
  const files = normalizeFiles(input.changedFiles);
  const maintainer = isMaintainer(input.association);
  const title = input.title.trim();
  const body = input.body.trim();
  const changedLines = Math.max(0, input.additions) +
    Math.max(0, input.deletions);
  const fileCount = input.changedFileCount ?? files.length;

  if (files.length === 0) {
    findings.push({
      layer: "empty-diff",
      message: "The pull request changes no files.",
    });
  }

  const secretFiles = files.filter((file) => isSecretFile(file));
  if (secretFiles.length > 0) {
    findings.push({
      layer: "secret-files",
      message: "Secret-bearing files are not allowed: " +
        secretFiles.join(", "),
    });
  }

  if (!maintainer) {
    if (title.length < MIN_TITLE_LENGTH || PLACEHOLDER_TITLES.test(title)) {
      findings.push({
        layer: "title",
        message:
          "Use a specific title of at least 12 characters. Placeholder titles are rejected.",
      });
    }

    if (contributorAuthoredBody(body).length < MIN_BODY_LENGTH) {
      findings.push({
        layer: "body",
        message:
          "Describe the change, the reason, and how it was tested. Stock template text does not count.",
      });
    }

    if (SPAM_PHRASES.test(title) || SPAM_PHRASES.test(body)) {
      findings.push({
        layer: "spam-phrases",
        message:
          "The title or body matches a known contribution-farming or spam phrase.",
      });
    }

    const sensitive = files.filter((file) => SENSITIVE_PATH.test(file));
    if (sensitive.length > 0) {
      findings.push({
        layer: "sensitive-paths",
        message:
          "Only maintainers may change workflow, security, or verified-dataset files: " +
          sensitive.join(", "),
      });
    }

    if (isFirstTimer(input.association)) {
      if (
        fileCount > FIRST_TIMER_MAX_FILES ||
        changedLines > FIRST_TIMER_MAX_LINES
      ) {
        findings.push({
          layer: "first-timer-size",
          message:
            `First-time contributors are limited to ${FIRST_TIMER_MAX_FILES} files and ${FIRST_TIMER_MAX_LINES} changed lines.`,
        });
      }
    }

    if (input.openPrCountForAuthor > MAX_OPEN_PRS) {
      findings.push({
        layer: "open-pr-flood",
        message:
          `This author already has ${input.openPrCountForAuthor} open pull requests. The limit is ${MAX_OPEN_PRS}.`,
      });
    }

    if (
      files.length > 0 && files.every((file) => README_ONLY.test(file)) &&
      changedLines < 20
    ) {
      findings.push({
        layer: "readme-driveby",
        message:
          "README-only or contributor-list drive-by changes are rejected.",
      });
    }
  }

  return findings;
}

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? "";
}

function readChangedFiles(): string[] {
  const raw = process.env.PR_CHANGED_FILES ?? "";
  return raw.split(/\r?\n/);
}

function readCount(name: string): number {
  const value = Number.parseInt(readEnv(name), 10);
  return Number.isFinite(value) ? value : 0;
}

function readOptionalCount(name: string): number | undefined {
  const raw = readEnv(name);
  if (raw.length === 0) return undefined;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) ? value : undefined;
}

/** CLI entry used by the PR intake workflow. */
export function main(): number {
  const findings = evaluatePrIntake({
    title: readEnv("PR_TITLE"),
    body: process.env.PR_BODY ?? "",
    author: readEnv("PR_AUTHOR"),
    association: readEnv("PR_ASSOCIATION"),
    changedFiles: readChangedFiles(),
    changedFileCount: readOptionalCount("PR_CHANGED_FILE_COUNT"),
    additions: readCount("PR_ADDITIONS"),
    deletions: readCount("PR_DELETIONS"),
    openPrCountForAuthor: readCount("PR_OPEN_COUNT"),
  });

  if (findings.length === 0) {
    console.log("PR intake gate passed.");
    return 0;
  }

  for (const finding of findings) {
    console.error(`[${finding.layer}] ${finding.message}`);
  }
  return 1;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.exitCode = main();
}

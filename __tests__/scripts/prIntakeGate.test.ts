import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  evaluatePrIntake,
  type PrIntakeInput,
} from "../../scripts/pr-intake-gate";

const ROOT = path.resolve(__dirname, "../..");

function baseInput(
  overrides: Partial<PrIntakeInput> = {},
): PrIntakeInput {
  return {
    title: "Add verified deal citation for Ro",
    body:
      "Adds the missing SEC citation for the Ro acquisition and covers it with the existing dataset validator.",
    author: "outside-contributor",
    association: "CONTRIBUTOR",
    changedFiles: ["src/data/notes.md"],
    additions: 12,
    deletions: 2,
    openPrCountForAuthor: 1,
    ...overrides,
  };
}

describe("PR intake gate", () => {
  it("lets a maintainer pull request through the spam layers", () => {
    const findings = evaluatePrIntake(baseInput({
      association: "OWNER",
      title: "SEO",
      body: "short",
      changedFiles: [".github/workflows/deno.yml"],
      openPrCountForAuthor: 8,
    }));
    expect(findings).toEqual([]);
  });

  it("rejects an empty diff for every author", () => {
    const findings = evaluatePrIntake(baseInput({
      association: "OWNER",
      changedFiles: [],
    }));
    expect(findings.map((finding) => finding.layer)).toContain("empty-diff");
  });

  it("rejects secret-bearing files for every author", () => {
    const findings = evaluatePrIntake(baseInput({
      association: "OWNER",
      changedFiles: [".env.local"],
    }));
    expect(findings.map((finding) => finding.layer)).toContain("secret-files");
  });

  it("allows updates to the tracked public environment template", () => {
    const findings = evaluatePrIntake(baseInput({
      association: "OWNER",
      changedFiles: [".env.example"],
    }));
    expect(findings.map((finding) => finding.layer)).not.toContain(
      "secret-files",
    );
  });

  it("rejects placeholder titles from outside contributors", () => {
    const findings = evaluatePrIntake(baseInput({ title: "update" }));
    expect(findings.map((finding) => finding.layer)).toContain("title");
  });

  it("rejects short bodies from outside contributors", () => {
    const findings = evaluatePrIntake(baseInput({ body: "please review" }));
    expect(findings.map((finding) => finding.layer)).toContain("body");
  });

  it("rejects an unanswered pull request template", () => {
    const template = readFileSync(
      path.join(ROOT, ".github", "PULL_REQUEST_TEMPLATE.md"),
      "utf8",
    );
    const findings = evaluatePrIntake(baseInput({ body: template }));
    expect(findings.map((finding) => finding.layer)).toContain("body");
  });

  it("rejects contribution-farming phrases", () => {
    const findings = evaluatePrIntake(baseInput({
      body:
        "Hacktoberfest contribution that adds my name to the README for credit.",
    }));
    expect(findings.map((finding) => finding.layer)).toContain("spam-phrases");
  });

  it("blocks outside edits to workflow and verified-dataset files", () => {
    const findings = evaluatePrIntake(baseInput({
      changedFiles: [".github/workflows/deno.yml"],
    }));
    expect(findings.map((finding) => finding.layer)).toContain(
      "sensitive-paths",
    );
  });

  it("caps first-time contributor pull request size", () => {
    const findings = evaluatePrIntake(baseInput({
      association: "FIRST_TIME_CONTRIBUTOR",
      changedFiles: Array.from(
        { length: 26 },
        (_, index) => `docs/n${index}.md`,
      ),
      additions: 40,
      deletions: 0,
    }));
    expect(findings.map((finding) => finding.layer)).toContain(
      "first-timer-size",
    );
  });

  it("counts a rename once toward the first-time file cap", () => {
    const changedFiles = Array.from({ length: 13 }, (_, index) => [
      `src/lib/n${index}.ts`,
      `src/lib/old-n${index}.ts`,
    ]).flat();
    const findings = evaluatePrIntake(baseInput({
      association: "FIRST_TIME_CONTRIBUTOR",
      changedFiles,
      changedFileCount: 13,
      additions: 0,
      deletions: 0,
    }));
    expect(findings.map((finding) => finding.layer)).not.toContain(
      "first-timer-size",
    );
  });

  it("still blocks a rename away from a sensitive path", () => {
    const findings = evaluatePrIntake(baseInput({
      changedFiles: [
        "docs/deno.yml",
        ".github/workflows/deno.yml",
      ],
      changedFileCount: 1,
    }));
    expect(findings.map((finding) => finding.layer)).toContain(
      "sensitive-paths",
    );
  });

  it("caps how many open pull requests one outside author may hold", () => {
    const findings = evaluatePrIntake(baseInput({ openPrCountForAuthor: 4 }));
    expect(findings.map((finding) => finding.layer)).toContain("open-pr-flood");
  });

  it("rejects README-only drive-by edits", () => {
    const findings = evaluatePrIntake(baseInput({
      changedFiles: ["README.md"],
      additions: 1,
      deletions: 1,
    }));
    expect(findings.map((finding) => finding.layer)).toContain(
      "readme-driveby",
    );
  });

  it("wires a read-only pull_request intake workflow", () => {
    const workflow = readFileSync(
      path.join(ROOT, ".github", "workflows", "pr-intake.yml"),
      "utf8",
    );
    expect(workflow).toContain("pull_request:");
    expect(workflow).not.toContain("pull_request_target");
    expect(workflow).toContain("contents: read");
    expect(workflow).toContain("pull-requests: read");
    expect(workflow).toContain("github.event.pull_request.base.sha");
    expect(workflow).toContain("pulls.listFiles");
    expect(workflow).toContain("pulls.get");
    expect(workflow).toContain("previous_filename");
    expect(workflow).toContain("PR_CHANGED_FILE_COUNT");
    expect(workflow).toContain("scripts/pr-intake-gate.ts");
    expect(workflow).toContain("cancel-in-progress: true");
    expect(workflow).not.toContain("npm ci");
  });

  it("runs intake inside the required ci job", () => {
    const workflow = readFileSync(
      path.join(ROOT, ".github", "workflows", "deno.yml"),
      "utf8",
    );
    const protection = readFileSync(
      path.join(ROOT, "scripts", "configure-branch-protection.sh"),
      "utf8",
    );
    expect(workflow).toContain("PR intake gate");
    expect(workflow).toContain("trusted-intake/scripts/pr-intake-gate.ts");
    expect(workflow).not.toContain('["ci"]');
    expect(workflow).toContain('fs.rmSync("trusted-intake"');
    expect(workflow).toContain(
      "types: [opened, edited, synchronize, reopened]",
    );
    expect(workflow).toContain("pulls.get");
    expect(workflow).toContain("PR_CHANGED_FILE_COUNT");
    expect(workflow).toContain(
      "github.event.pull_request.head.repo.full_name == github.repository",
    );
    expect(protection).toContain('"intake"');
  });
});

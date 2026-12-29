/**
 * Acquisition change supervision. No dependencies, so CI and the post-merge
 * advisory can run it from a bare checkout.
 */

const ADAPTER = "src/lib/acquisition/brightData.ts";
const CONFIG = "src/lib/acquisition/config.ts";
const GATEWAY = "src/lib/acquisition/gateway.ts";
const CLI = "scripts/acquisition.ts";
const RULES = "src/lib/acquisition/supervisionRules.mjs";
const SUPERVISOR = "scripts/acquisition-supervise.mjs";
const CI = ".github/workflows/deno.yml";
const DAILY = ".github/workflows/daily-deal-discovery.yml";
const LIB = "src/lib/acquisition/";
const TESTS = "__tests__/lib/acquisition/";

/** @typedef {{ category: string, severity: "block" | "warn", path: string, message: string }} Finding */

/**
 * Review one changed file.
 * @param {{ path: string, status?: string, content: string | null }} file
 * @returns {Finding[]}
 */
export function reviewFile(file) {
  /** @type {Finding[]} */
  const out = [];
  const path = file.path;
  /** @param {string} category @param {"block" | "warn"} severity @param {string} message */
  const add = (category, severity, message) =>
    out.push({ category, severity, path, message });
  if (path === RULES || file.content === null) {
    if (
      file.content === null &&
      (path === CONFIG || path === GATEWAY || path === `${LIB}budget.ts` ||
        path === RULES || path === SUPERVISOR || path === CI)
    ) {
      add("security_regression", "block", "A control module was removed");
    }
    return out;
  }
  const text = file.content;
  const isTest = path.startsWith("__tests__/") || path.includes(".test.");
  const isDoc = path.endsWith(".md");
  const isCode = /\.(m?[jt]sx?|cjs|py|sh)$/.test(path);
  const isWorkflow = /^\.github\/workflows\/.+\.ya?ml$/.test(path);

  if (
    /BRIGHTDATA_API_KEY\s*[=:]\s*["']?[A-Za-z0-9-]{20,}/.test(text) && !isTest
  ) {
    add(
      "security_regression",
      "block",
      "A Bright Data key appears to be committed",
    );
  }
  if (/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text) && !isTest) {
    add(
      "security_regression",
      "block",
      "A private key appears to be committed",
    );
  }
  if (
    /(gh[pousr]_[A-Za-z0-9]{36}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{32,})/.test(
      text,
    ) && !isTest
  ) {
    add("security_regression", "block", "A credential appears to be committed");
  }
  if (isWorkflow) {
    if (
      path === CI && !/npm run acquisition:supervise/.test(text)
    ) {
      add(
        "security_regression",
        "block",
        "CI no longer supervises acquisition",
      );
    }
    if (/BRIGHTDATA_/.test(text)) {
      if (path !== DAILY) {
        add(
          "unauthorized_spending",
          "block",
          "Bright Data is wired into an unapproved workflow",
        );
      }
      if (
        /^\s{2}(pull_request|pull_request_target|workflow_run|issue_comment)\s*:/m
          .test(text)
      ) {
        add(
          "security_regression",
          "block",
          "Bright Data secrets are reachable from an untrusted trigger",
        );
      }
      const jobs = text.slice(text.indexOf("\njobs:")).split(
        /\n(?= {2}[A-Za-z0-9_-]+:)/,
      );
      const users = jobs.filter((j) => /BRIGHTDATA_/.test(j)).join("\n");
      const prelude = text.slice(0, Math.max(text.indexOf("\njobs:"), 0));
      const leaking = /BRIGHTDATA_/.test(prelude) ||
        jobs.filter((j) => /BRIGHTDATA_/.test(j)).some((j) =>
          !/environment:\s*\n\s+name:\s*lacuna-data-assurance\b/.test(j) ||
          !/\n\s+if:.*github\.ref == 'refs\/heads\/main'/.test(j)
        );
      if (leaking || !/name:\s*lacuna-data-assurance\b/.test(users)) {
        add(
          "unauthorized_spending",
          "block",
          "Bright Data is used outside the lacuna-data-assurance environment",
        );
      }
      if (!/github\.ref == 'refs\/heads\/main'/.test(text)) {
        add(
          "unauthorized_spending",
          "block",
          "Bright Data job is not restricted to main",
        );
      }
      if (
        /BRIGHTDATA_(DAILY|MONTHLY)_REQUEST_LIMIT:\s*["']?\d/.test(text) ||
        /BRIGHTDATA_(ALLOW_OVERAGE|FREE_TIER_ONLY|MAX_PAID_SPEND_USD):\s*(?!\$\{\{)\S/
          .test(text)
      ) {
        add(
          "unauthorized_spending",
          "block",
          "Spending controls must come from the environment",
        );
      }
    }
    if (/brightdata\.com|@brightdata\//i.test(text)) {
      add(
        "unauthorized_spending",
        "block",
        "Workflow calls Bright Data directly",
      );
    }
    return out;
  }
  if (!isCode || isTest || isDoc) return out;

  if (
    path !== ADAPTER &&
    /brightdata\.com|@brightdata\/|brightdata[-_]sdk|brd\.superproxy/i.test(
      text,
    )
  ) {
    add(
      "architectural_duplication",
      "block",
      "Bright Data must be reached only through the gateway adapter",
    );
  }
  if (path !== CONFIG && /BRIGHTDATA_API_KEY/.test(text)) {
    add(
      "unauthorized_spending",
      "block",
      "The Bright Data key is read outside acquisition configuration",
    );
  }
  if (
    path !== CLI && /createBrightDataAdapter|createGateway\s*\(/.test(text) &&
    path !== ADAPTER && path !== GATEWAY
  ) {
    const offlineHarness = path === `${LIB}evaluation.ts` &&
      /offline: true/.test(text) &&
      !/fetchTransport|createPostgresStore|process\.env|loadAcquisitionConfig\(process/
        .test(text);
    if (!offlineHarness) {
      add(
        "unauthorized_spending",
        "block",
        "Only the acquisition command may construct the gateway",
      );
    }
  }
  if (
    path !== CLI &&
    /lib\/acquisition\/(?!contracts|governance|supervisionRules\.mjs)/.test(
      text,
    ) &&
    !path.startsWith(LIB)
  ) {
    add(
      "architectural_duplication",
      "block",
      "Acquisition internals are imported outside the command",
    );
  }
  if (path === ADAPTER) {
    if (
      /method:\s*"(PUT|DELETE|PATCH)"/.test(text) ||
      /\/(zone|customer\/bw|billing\/pmethods)/.test(text)
    ) {
      add(
        "unauthorized_spending",
        "block",
        "Adapter reaches a mutating or unrelated provider endpoint",
      );
    }
  }
  if (!path.startsWith(LIB)) {
    if (
      /acquisition_gateway|createBrightData|brightDataClient/i.test(text) &&
      path !== CLI
    ) {
      add(
        "architectural_duplication",
        "warn",
        "Possible duplicate acquisition service",
      );
    }
    return out;
  }

  if (path === CONFIG) {
    if (
      !/HARD_DAILY_LIMIT = 130;/.test(text) ||
      !/HARD_MONTHLY_LIMIT = 4000;/.test(text)
    ) {
      add("unauthorized_spending", "block", "Hard spending ceilings changed");
    }
  }
  if (
    path === `${LIB}budget.ts` && !/SAFETY_RESERVE_CREDITS = 250;/.test(text)
  ) {
    add("unauthorized_spending", "block", "Safety reserve changed");
  }
  if (path === `${LIB}contracts.ts`) {
    for (
      const field of [
        "canonicalUrl",
        "contentHash",
        "retrievedAt",
        "agentId",
        "verificationStatus",
        "expiresAt",
        "extraction",
      ]
    ) {
      if (!new RegExp(`\\b${field}:`).test(text)) {
        add(
          "broken_provenance",
          "block",
          `Provenance field ${field} is missing`,
        );
      }
    }
  }
  if (path === GATEWAY) {
    for (
      const guard of [
        "assertReservation",
        "resolveSource",
        "assertRedirect",
        "assertMission",
        "assertRobots",
        "grantOf",
        "assertRunning",
      ]
    ) {
      if (!text.includes(`${guard}(`)) {
        add("security_regression", "block", `Gateway no longer calls ${guard}`);
      }
    }
  }
  if (
    /\beval\s*\(|new Function\s*\(|dangerouslySetInnerHTML|child_process/.test(
      text,
    )
  ) {
    add("security_regression", "block", "Unsafe execution in acquisition code");
  }
  if (path !== `${LIB}http.ts` && /(^|[^.\w])fetch\s*\(/m.test(text)) {
    add(
      "security_regression",
      "block",
      "Network access bypasses the bounded transport",
    );
  }
  if (
    path !== `${LIB}governance.ts` &&
    /(status|verificationStatus):\s*"verified"/.test(text)
  ) {
    add(
      "unsupported_claim",
      "block",
      "Evidence is marked verified outside governance",
    );
  }
  if (
    path === `${LIB}evaluation.ts` &&
    /fetchTransport|createPostgresStore/.test(text)
  ) {
    add("unauthorized_spending", "block", "Evaluation must stay offline");
  }
  if (/dataset\.verified\.json|promoteApprovedDeal/.test(text)) {
    add(
      "unsupported_claim",
      "block",
      "Acquisition code reaches the verified dataset",
    );
  }
  if (path === `${LIB}extraction.ts`) {
    if (/(enrollment|trial_status|trial_phase)[^\n]*\?\?\s*["'\d]/.test(text)) {
      add(
        "clinical_extraction",
        "block",
        "Clinical extraction substitutes a default value",
      );
    }
    if (
      /(valuation|financing|multiple|probability)[^\n]*\?\?\s*\d/.test(text) ||
      /kind:\s*"observed_fact"[^\n]*(valuation_assumption|probability_adjusted_input)/
        .test(text)
    ) {
      add(
        "financial_extraction",
        "block",
        "Financial extraction invents or mislabels a value",
      );
    }
  }
  if (/[^.\w]any\s*[;>,)\]]/.test(text) && /:\s*any\b|as\s+any\b/.test(text)) {
    add("security_regression", "warn", "Untyped value in acquisition code");
  }
  return out;
}

/**
 * Review a full change set at exact commit SHAs.
 * @param {{ base: string, head: string, files: { path: string, status?: string, content: string | null }[] }} change
 */
export function superviseChange(change) {
  for (const sha of [change.base, change.head]) {
    if (!/^[0-9a-f]{40}$/.test(sha)) {
      throw new Error("Supervision requires full commit SHAs");
    }
  }
  const findings = change.files.flatMap(reviewFile);
  const touched = change.files.filter((f) =>
    f.path.startsWith(LIB) || f.path === CLI
  );
  const tested = change.files.some((f) =>
    f.path.startsWith(TESTS) && f.content !== null
  );
  if (touched.length && !tested) {
    findings.push({
      category: "missing_tests",
      severity: "warn",
      path: touched[0].path,
      message: "Acquisition code changed without an acquisition test change",
    });
  }
  if (change.files.some((f) => f.path === SUPERVISOR)) {
    findings.push({
      category: "security_regression",
      severity: "warn",
      path: SUPERVISOR,
      message: "Supervision runner changed and needs owner review",
    });
  }
  if (change.files.some((f) => f.path === RULES)) {
    findings.push({
      category: "security_regression",
      severity: "warn",
      path: RULES,
      message: "Supervision rules changed and need owner review",
    });
  }
  if (
    change.files.some((f) =>
      /db\/migrations\/014_acquisition/.test(f.path) && f.status &&
      f.status !== "A"
    )
  ) {
    findings.push({
      category: "broken_provenance",
      severity: "block",
      path: "db/migrations",
      message: "An applied ledger migration was edited; add a new migration",
    });
  }
  return {
    base: change.base,
    head: change.head,
    filesReviewed: change.files.length,
    blocked: findings.some((f) => f.severity === "block"),
    findings,
  };
}

/**
 * Render a supervision result.
 * @param {ReturnType<typeof superviseChange>} result
 */
export function renderSupervision(result) {
  const rows = result.findings.map((f) =>
    `| ${f.severity} | ${f.category} | \`${f.path}\` | ${f.message} |`
  );
  return [
    `### Acquisition supervision for ${result.head.slice(0, 12)}`,
    "",
    `Base ${result.base}, head ${result.head}, ${result.filesReviewed} changed files.`,
    "",
    ...(rows.length
      ? [
        "| Severity | Category | File | Finding |",
        "|---|---|---|---|",
        ...rows,
      ]
      : ["No acquisition findings."]),
    "",
  ].join("\n");
}

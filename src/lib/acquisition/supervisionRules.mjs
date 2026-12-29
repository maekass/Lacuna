/**
 * Acquisition change supervision. No dependencies, so CI and the post-merge
 * advisory can run it from a bare checkout.
 */

import { createHash } from "node:crypto";

const ADAPTER = "src/lib/acquisition/brightData.ts";
const CONFIG = "src/lib/acquisition/config.ts";
const GATEWAY = "src/lib/acquisition/gateway.ts";
const CLI = "scripts/acquisition.ts";
const RULES = "src/lib/acquisition/supervisionRules.mjs";
const SUPERVISOR = "scripts/acquisition-supervise.mjs";
const CI = ".github/workflows/deno.yml";
const DAILY = ".github/workflows/daily-deal-discovery.yml";
const TRIAGE = ".github/workflows/ci-triage.yml";
const MIGRATION = "db/migrations/014_acquisition_gateway.sql";
const GOVERNANCE = ".github/ci-governance.json";
const LIB = "src/lib/acquisition/";
const TESTS = "__tests__/lib/acquisition/";

/** @typedef {{ category: string, severity: "block" | "warn", path: string, message: string }} Finding */

/** @type {Record<string, [string, string, string[]]>} */
const REQUIRED = {
  [CONFIG]: ["unauthorized_spending", "Configuration control", [
    "HARD_DAILY_LIMIT = 130;",
    "HARD_MONTHLY_LIMIT = 4000;",
    "MAX_CACHE_TTL_HOURS = 24;",
    'flag(env, "BRIGHTDATA_ALLOW_OVERAGE")',
    '!flag(env, "BRIGHTDATA_FREE_TIER_ONLY")',
    'env.BRIGHTDATA_MAX_PAID_SPEND_USD !== "0"',
  ]],
  [`${LIB}budget.ts`]: ["unauthorized_spending", "Budget control", [
    "SAFETY_RESERVE_CREDITS = 250;",
    "MAX_FREE_CREDITS = 5000;",
    "RATE_LIMIT_PER_MINUTE = 10;",
    "RUN_CREDIT_CAP = 25;",
    "validateEntitlement(entitlement, params.now);",
    "entitlement.leftCredits - lag - SAFETY_RESERVE_CREDITS",
    "function assertReservation(",
    'if (decision.providerRemaining < credits) { throw new AcquisitionError( "entitlement_exhausted",',
    'if (decision.monthlyRemaining < credits) { throw new AcquisitionError( "monthly_limit",',
    'if (decision.dailyRemaining < credits) { throw new AcquisitionError("daily_limit",',
  ]],
  [ADAPTER]: ["unauthorized_spending", "Provider protection", [
    "CREDITS_PER_FETCH = 1;",
    "recharge.regular.enabled || recharge.dataset.enabled",
    "balance.pending_costs !== 0",
    "balance.balance !== 0 || balance.credit !== 0",
    "balance.prepayment !== 0",
    "current[0].precommit !== 0",
    "!tier.is_enabled",
    "input: [{ url }], limit_per_input: 1",
    "payload.length > 1",
  ]],
  [GATEWAY]: ["security_regression", "Gateway guard", [
    "!options.offline && !store.durable",
    "new WeakMap<Capability, Grant>()",
    "grantOf(capability)",
    "ACQUIRING_ROLES.has(grant.role)",
    "await assertRunning();",
    "assertMission(request,",
    "resolveSource(request.url)",
    "chooseMethod(request, source, grant.role)",
    "assertPublicHost(",
    "await assertRobots(source);",
    "assertRedirect(",
    "await verifyAccount();",
    "await checkDrift(checked);",
    "store.reserve(",
    "assertReservation(evaluateBudget(params)",
    "assertRunCap(); runCredits += CREDITS_PER_FETCH;",
    "const runCap = Math.min( options.runCreditCap ?? RUN_CREDIT_CAP, RUN_CREDIT_CAP, );",
    "detectPromptInjection(",
    "checkProvenance(",
    "redactValue(",
    "withDeadline(",
  ]],
  [`${LIB}postgresStore.ts`]: ["broken_provenance", "Ledger control", [
    "UPDATE acq_control SET lock_version = lock_version + 1",
    "withTransaction(",
    "nextRevision(",
    "auditLedger(",
  ]],
  [`${LIB}ledger.ts`]: ["broken_provenance", "Ledger control", [
    "function verifyChain(",
    "function auditLedger(",
    "function nextRevision(",
    '"write_conflict"',
  ]],
  [`${LIB}governance.ts`]: ["unsupported_claim", "Governance control", [
    "function checkProvenance(",
    "function reconcile(",
    "function promoteRecord(",
    "function validatedFacts(",
    "function groundAssertion(",
    "originFamily(",
  ]],
  [`${LIB}routing.ts`]: ["unauthorized_spending", "Routing control", [
    '"gap_not_documented"',
    '"unauthorized_agent"',
  ]],
  [`${LIB}security.ts`]: ["security_regression", "Security control", [
    "function detectPromptInjection(",
    "function parseJsonSafely(",
    "function redactValue",
    "function robotsAllows(",
  ]],
  [`${LIB}sources.ts`]: ["security_regression", "Source control", [
    "function resolveSource(",
    "function assertRedirect(",
  ]],
  [`${LIB}http.ts`]: ["security_regression", "Transport control", [
    'redirect: "manual"',
    "function assertPublicHost(",
  ]],
  [`${LIB}mission.ts`]: ["unsupported_claim", "Mission control", [
    "function assertMission(",
  ]],
  [`${LIB}review.ts`]: ["unsupported_claim", "Review control", [
    "reviseEvidence(",
    "validatedFacts(",
  ]],
  [`${LIB}queue.ts`]: ["unauthorized_spending", "Queue control", [
    '"kill_switch"',
    '"paid_exposure"',
  ]],
  [`${LIB}operator.ts`]: ["unauthorized_spending", "Operator control", [
    "RUN_CREDIT_CAP",
    "redactValue(",
    "isolateEvidence: true",
  ]],
  [CLI]: ["unauthorized_spending", "Command control", [
    "createPostgresStore()",
    "runOperator(",
    "redactionSecrets(",
  ]],
  [MIGRATION]: ["broken_provenance", "Ledger schema control", [
    "acq_ledger_append_only",
    "acq_evidence_supersede",
    "acq_evidence_append",
    "head_id TEXT UNIQUE",
    "acq_reservations_settle_once",
    "acq_ledger_no_truncate",
    "acq_control_no_delete",
  ]],
};

const sha256 = (/** @type {string} */ text) =>
  createHash("sha256").update(text).digest("hex");

/** The approved CI supervision step. */
const SUPERVISION_STEP =
  'Acquisition supervision\n        if: github.event_name == \'pull_request\' || github.event_name == \'push\'\n        env:\n          ACQUISITION_BASE_SHA: ${{ github.event.pull_request.base.sha || github.event.before }}\n          ACQUISITION_HEAD_SHA: ${{ github.event.pull_request.head.sha || github.sha }}\n        run: |\n          if [ "$ACQUISITION_BASE_SHA" = "0000000000000000000000000000000000000000" ] || ! git cat-file -e "$ACQUISITION_BASE_SHA^{commit}" 2>/dev/null; then\n            echo "::error::Acquisition supervision cannot find the base commit."\n            exit 1\n          fi\n          supervisor=scripts/acquisition-supervise.mjs\n          if git cat-file -e "$ACQUISITION_BASE_SHA:$supervisor" 2>/dev/null; then\n            git show "$ACQUISITION_BASE_SHA:$supervisor" > "$RUNNER_TEMP/acquisition-supervise.mjs"\n            node "$RUNNER_TEMP/acquisition-supervise.mjs" "$ACQUISITION_BASE_SHA" "$ACQUISITION_HEAD_SHA"\n          else\n            node "$supervisor" "$ACQUISITION_BASE_SHA" "$ACQUISITION_HEAD_SHA"\n          fi';
/** The approved kill job. */
const KILL_JOB =
  "  acquisition-kill:\n    if: github.event_name == 'workflow_dispatch' && inputs.acquisition_action == 'kill' && github.ref == 'refs/heads/main'\n    runs-on: ubuntu-latest\n    timeout-minutes: 10\n    environment:\n      name: lacuna-data-assurance\n    permissions:\n      contents: read\n    steps:\n      - name: Checkout\n        uses: actions/checkout@v4\n        with:\n          persist-credentials: false\n      - name: Setup Node\n        uses: actions/setup-node@v4\n        with:\n          node-version: 24\n      - name: Install deps\n        run: npm ci --ignore-scripts\n      - name: Engage the acquisition kill switch\n        env:\n          DATABASE_URL: ${{ secrets.DATABASE_URL }}\n        run: npm run acquisition -- kill --operator \"$GITHUB_TRIGGERING_ACTOR\"\n";
/** Digest of the approved acquisition workflow steps. */
const ASSURANCE_DIGEST =
  "1ee83d43f304cfb89d3fd1cc715cf714f684e68de41f21ae2ec1b24b009c4bf4";

/** Digest of the approved budget policy. */
const BUDGET_DIGEST =
  "d9b123c45bd1668255c24510d82d9f88f76cf487b710af9f5afee22b50f4f206";

const PROVENANCE = [
  "schemaVersion",
  "revision",
  "canonicalUrl",
  "finalUrl",
  "sourceId",
  "sourceOrganization",
  "publicationDate",
  "retrievedAt",
  "contentHash",
  "acquisitionMethod",
  "acquisitionGap",
  "extraction",
  "agentId",
  "verificationStatus",
  "evidenceClassification",
  "assertions",
  "conflictingEvidence",
  "expiresAt",
  "freshnessHours",
];

/**
 * Review one changed file.
 * @param {{ path: string, status?: string, mode?: string, content: string | null }} file
 * @returns {Finding[]}
 */
export function reviewFile(file) {
  /** @type {Finding[]} */
  const out = [];
  const path = file.path;
  /** @param {string} category @param {"block" | "warn"} severity @param {string} message */
  const add = (category, severity, message) =>
    out.push({ category, severity, path, message });
  if (file.content === null) {
    if (
      path in REQUIRED || path === `${LIB}contracts.ts` || path === RULES ||
      path === SUPERVISOR || path === CI || path === DAILY || path === TRIAGE
    ) {
      add("security_regression", "block", "A control file was removed");
    }
    return out;
  }
  const text = file.content;
  const isTest = path.startsWith("__tests__/");
  const isDoc = path.endsWith(".md");
  const isAcquisition = path.startsWith(LIB) || path === CLI ||
    path === SUPERVISOR || path === MIGRATION ||
    path.startsWith("data/acquisition/");
  const isCode = /\.(m?[jt]sx?|c[jt]s|py|sh|bash|cs)$/.test(path) ||
    /(^|\/)(Dockerfile|Makefile)$/.test(path);
  const isWorkflow = /^\.github\/workflows\/.+\.ya?ml$/.test(path);

  if (file.mode === "120000" && (isAcquisition || isWorkflow)) {
    add(
      "security_regression",
      "block",
      "Acquisition files may not be symlinks",
    );
    return out;
  }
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
  if (path === RULES) return out;

  const required = REQUIRED[path];
  if (required) {
    const [category, label, needles] = required;
    // Comments do not satisfy a control, and whitespace is ignored.
    const code = text.replace(/^\s*\/\*[\s\S]*?\*\//gm, "").replace(
      /^\s*\/\/.*$/gm,
      "",
    ).replace(/\s+\/\/[^"'`]*$/gm, "").replace(/\s+/g, " ");
    for (const needle of needles) {
      if (!code.includes(needle)) {
        add(category, "block", `${label} is missing: ${needle}`);
      }
    }
  }
  if (
    path === "src/lib/acquisition/budget.ts" && sha256(text) !== BUDGET_DIGEST
  ) {
    add(
      "unauthorized_spending",
      "block",
      "The budget policy differs from the approved policy",
    );
  }
  if (path === MIGRATION) return out;

  if (path === "package.json") {
    if (
      !text.includes('"acquisition": "tsx scripts/acquisition.ts"') ||
      !text.includes(
        '"acquisition:supervise": "node scripts/acquisition-supervise.mjs"',
      )
    ) {
      add("security_regression", "block", "Acquisition commands changed");
    }
  }
  if (
    /(^|\/)(\.env[^/]*|vercel\.json)$/.test(path) &&
    /BRIGHTDATA_API_KEY/.test(text)
  ) {
    add(
      "security_regression",
      "block",
      "The Bright Data key belongs only in the GitHub environment",
    );
  }
  if (
    /package(-lock)?\.json$/.test(path) &&
    /"(@brightdata\/[^"]+|brightdata[^"]*)"/i.test(text)
  ) {
    add(
      "architectural_duplication",
      "block",
      "A Bright Data SDK would bypass the gateway",
    );
  }
  if (path === GOVERNANCE && !text.includes('"acquisition-supervision"')) {
    add(
      "security_regression",
      "block",
      "Acquisition supervision left CI governance",
    );
  }
  if (path === "scripts/pr-intake-gate.ts" && !text.includes("acquisition")) {
    add(
      "security_regression",
      "block",
      "PR intake no longer protects acquisition",
    );
  }
  if (path === ".github/CODEOWNERS" && !text.includes("src/lib/acquisition/")) {
    add("security_regression", "block", "Acquisition code lost its owner");
  }

  if (isWorkflow) {
    if (path === CI) {
      const ci = text.split(/\n(?= {2}[A-Za-z0-9_-]+:)/).find((j) =>
        j.startsWith("  ci:")
      ) ?? "";
      const steps = ci.split("      - name: ").slice(1);
      const step = steps.findIndex((s) =>
        s.startsWith("Acquisition supervision\n")
      );
      const install = steps.findIndex((s) =>
        /npm ci/.test(s)
      );
      if (
        step < 0 || (install >= 0 && install < step) ||
        steps[step].trimEnd() !== SUPERVISION_STEP ||
        /\n {4}(if|continue-on-error):/.test(ci) ||
        steps.slice(0, step).some((s) =>
          !s.startsWith("Setup repo\n") && !s.startsWith("Setup Node\n")
        )
      ) {
        add(
          "security_regression",
          "block",
          "CI acquisition supervision was changed or disabled",
        );
      }
      if (!text.includes("__tests__/lib/acquisition/postgres.test.ts")) {
        add("security_regression", "block", "CI no longer tests the ledger");
      }
    }
    if (path === DAILY) {
      const jobs = text.split(/\n(?= {2}[A-Za-z0-9_-]+:)/);
      const kill = jobs.find((j) => j.startsWith("  acquisition-kill:"));
      if (!kill || kill !== KILL_JOB) {
        add(
          "security_regression",
          "block",
          "The acquisition kill job changed or is gone",
        );
      }
      const watch = jobs.find((j) => j.startsWith("  acquisition-assurance:"));
      const runner = (watch ?? "").split("      - name: ").slice(1).join("");
      if (
        !watch || sha256(runner) !== ASSURANCE_DIGEST ||
        /\n {4}continue-on-error:/.test(watch)
      ) {
        add(
          "unauthorized_spending",
          "block",
          "Acquisition workflow steps differ from the approved steps",
        );
      }
    }
    if (
      path === TRIAGE && !text.includes("scripts/acquisition-supervise.mjs")
    ) {
      add(
        "security_regression",
        "block",
        "Post-merge acquisition advisory is gone",
      );
    }
    if (path === DAILY && !text.includes("acquisition -- assurance")) {
      add(
        "security_regression",
        "block",
        "Daily acquisition assurance is gone",
      );
    }
    const at = text.indexOf("\njobs:");
    const jobs = text.slice(Math.max(at, 0)).split(/\n(?= {2}[A-Za-z0-9_-]+:)/);
    const users = jobs.filter((j) =>
      /BRIGHTDATA_|lacuna-data-assurance|npm run acquisition\s+--|scripts\/acquisition\.ts/
        .test(j)
    );
    const prelude = text.slice(0, Math.max(at, 0));
    if (users.length || /BRIGHTDATA_|lacuna-data-assurance/.test(prelude)) {
      if (path !== DAILY) {
        add(
          "unauthorized_spending",
          "block",
          "Bright Data is wired into an unapproved workflow",
        );
      }
      if (
        /(^|\n)\s*['"]?(pull_request|pull_request_target|workflow_run|issue_comment|repository_dispatch|workflow_call)['"]?\s*:/
          .test(prelude) ||
        /(^|\n)['"]?on['"]?:[ \t]*(\[|[a-z_])/.test(prelude)
      ) {
        add(
          "security_regression",
          "block",
          "Bright Data secrets are reachable from an untrusted trigger",
        );
      }
      if (
        /BRIGHTDATA_|lacuna-data-assurance/.test(prelude) ||
        users.some((j) =>
          !/^ {2}acquisition-(kill|assurance):/.test(j) ||
          !/\n {4}environment:\s*\n\s+name:\s*lacuna-data-assurance\s*(\n|$)/
            .test(j) ||
          !/\n {4}if: [^\n]*github\.ref == 'refs\/heads\/main'/.test(j) ||
          /\n {4}if: [^\n]*\|\|/.test(j)
        )
      ) {
        add(
          "unauthorized_spending",
          "block",
          "Bright Data is used outside the main-only lacuna-data-assurance job",
        );
      }
      const mappings = [
        ...text.matchAll(/^\s*(BRIGHTDATA_[A-Z_]+):\s*(.*)$/gm),
      ];
      for (const [, name, value] of mappings) {
        const from = name === "BRIGHTDATA_API_KEY" ? "secrets" : "vars";
        if (value.trim() !== `\${{ ${from}.${name} }}`) {
          add(
            "unauthorized_spending",
            "block",
            `${name} must come from the environment`,
          );
        }
      }
      const mentions = text.match(/secrets\.BRIGHTDATA_API_KEY/g) ?? [];
      const mapped = mappings.filter(([line]) =>
        /BRIGHTDATA_API_KEY:\s*\$\{\{ secrets\.BRIGHTDATA_API_KEY \}\}\s*$/
          .test(line)
      );
      if (mentions.length !== mapped.length) {
        add(
          "security_regression",
          "block",
          "The Bright Data secret is referenced outside its mapping",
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
  if (
    !isWorkflow && /\.ya?ml$/.test(path) &&
    /BRIGHTDATA_API_KEY|brightdata\.com/i.test(text)
  ) {
    add(
      "unauthorized_spending",
      "block",
      "Bright Data is configured outside its workflow",
    );
  }
  if (!isCode || isTest || isDoc) return out;

  if (
    path !== ADAPTER &&
    /brightdata\.com|@brightdata\/|brightdata[-_]sdk|brd\.superproxy|superproxy\.io/i
      .test(text)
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
    path !== CLI && path !== ADAPTER && /createBrightDataAdapter/.test(text)
  ) {
    add(
      "unauthorized_spending",
      "block",
      "Only the acquisition command may construct the provider adapter",
    );
  }
  if (
    path !== CLI && path !== GATEWAY && path !== `${LIB}evaluation.ts` &&
    path.startsWith(LIB) && /\bcreateGateway\b/.test(text)
  ) {
    add(
      "unauthorized_spending",
      "block",
      "Only the acquisition command may construct the gateway",
    );
  }
  if (
    path !== CLI && path !== `${LIB}postgresStore.ts` &&
    /\bcreatePostgresStore\b/.test(text)
  ) {
    add(
      "unauthorized_spending",
      "block",
      "Only the acquisition command may open the live ledger",
    );
  }
  if (path === CLI) {
    if (
      /offline|memoryStore|runCreditCap|\.\.\.extras,[^}]*[A-Za-z]/.test(text)
    ) {
      add(
        "unauthorized_spending",
        "block",
        "The command weakens gateway options",
      );
    }
    if ((text.match(/\bcreateGateway\(/g) ?? []).length !== 1) {
      add(
        "architectural_duplication",
        "block",
        "The command builds another gateway",
      );
    }
  }
  if (path === `${LIB}evaluation.ts`) {
    if (
      !/offline: true/.test(text) ||
      /fetchTransport|process\.env|dbClient|brightData|node:(http|https|net|tls)/
        .test(text.replace(/^import type [^;]*;/gm, ""))
    ) {
      add("unauthorized_spending", "block", "Evaluation must stay offline");
    }
  }
  if (
    path !== CLI && !path.startsWith(LIB) &&
    /(from|import|require)\s*\(?\s*["'][^"']*\/acquisition(\/(?!(contracts|supervisionRules\.mjs)["'])|["'])/
      .test(text)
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
      /\/(zone|customer\/bw|billing\/pmethods|datasets\/v3\/trigger)/.test(
        text,
      ) ||
      (text.match(/method:\s*"POST"/g) ?? []).length !== 1
    ) {
      add(
        "unauthorized_spending",
        "block",
        "Adapter reaches a mutating or unrelated provider endpoint",
      );
    }
  }
  if (
    ![`${LIB}postgresStore.ts`, `${LIB}ledger.ts`].includes(path) &&
    path !== MIGRATION &&
    /\bacq_(ledger|reservations|control|evidence)\b/.test(text)
  ) {
    add(
      "broken_provenance",
      "block",
      "Ledger tables are used outside the store",
    );
  }
  if (!path.startsWith(LIB) && path !== CLI) {
    if (
      /createBrightData|brightDataClient|scrapingbee|firecrawl|zyte\.com|scraperapi/i
        .test(text)
    ) {
      add(
        "architectural_duplication",
        "warn",
        "Possible duplicate acquisition service",
      );
    }
    if (
      /fetch|axios|http/.test(text) &&
      /src\/lib\/acquisition|AcquisitionStore/.test(text) && path !== SUPERVISOR
    ) {
      add(
        "architectural_duplication",
        "warn",
        "Code references acquisition internals",
      );
    }
    return out;
  }

  if (path === `${LIB}contracts.ts`) {
    for (const field of PROVENANCE) {
      if (!new RegExp(`\\b${field}:`).test(text)) {
        add(
          "broken_provenance",
          "block",
          `Provenance field ${field} is missing`,
        );
      }
    }
    if (!/freshnessHours:[^\n]*168/.test(text)) {
      add(
        "broken_provenance",
        "block",
        "Evidence freshness is no longer bounded",
      );
    }
  }
  if (path !== CLI) {
    if (
      /\beval\s*\(|new Function\s*\(|dangerouslySetInnerHTML|child_process|node:vm/
        .test(text)
    ) {
      add(
        "security_regression",
        "block",
        "Unsafe execution in acquisition code",
      );
    }
    if (
      path !== `${LIB}http.ts` &&
      (/(^|[^.\w])fetch\s*\(/m.test(text) ||
        /globalThis\.fetch|node:(http|https|net|tls|dgram)\b/.test(
          text.replace('import { isIP } from "node:net";', ""),
        ))
    ) {
      add(
        "security_regression",
        "block",
        "Network access bypasses the bounded transport",
      );
    }
    if (
      path !== `${LIB}postgresStore.ts` && /\bdbClient\b|from "pg"/.test(text)
    ) {
      add("broken_provenance", "block", "Database access bypasses the store");
    }
    if (
      path !== `${LIB}governance.ts` &&
      /(status|verificationStatus)\s*[:=]\s*"verified"/.test(text)
    ) {
      add(
        "unsupported_claim",
        "block",
        "Evidence is marked verified outside governance",
      );
    }
    if (
      !["review", "gateway", "ledger", "memoryStore", "postgresStore"].some(
        (m) => path === `${LIB}${m}.ts`,
      ) && /\.(reviseEvidence|saveEvidence)\(/.test(text)
    ) {
      add(
        "broken_provenance",
        "block",
        "Evidence is written outside the review service",
      );
    }
    if (
      !["governance", "review", "evaluation"].some((m) =>
        path === `${LIB}${m}.ts`
      ) && /\bpromoteRecord\(/.test(text)
    ) {
      add(
        "unsupported_claim",
        "block",
        "Promotion bypasses the review service",
      );
    }
  } else if (/execSync|\bexec\(|shell:/.test(text)) {
    add("security_regression", "block", "The command runs a shell");
  }
  if (
    /\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM|TRUNCATE(\s+TABLE)?|DROP\s+TABLE|ALTER\s+TABLE|CREATE\s+(OR\s+REPLACE\s+)?(TABLE|TRIGGER|FUNCTION))\s+(?!(IF\s+NOT\s+EXISTS\s+)?acq_)["A-Za-z_$]/
      .test(text) || /\blacuna_(deals|funding_events)\b/.test(text)
  ) {
    add(
      "unsupported_claim",
      "block",
      "Acquisition code writes outside its own tables",
    );
  }
  if (
    /dataset\.verified\.json|promoteApprovedDeal|rnpv[B]enchmarks/.test(text)
  ) {
    add(
      "unsupported_claim",
      "block",
      "Acquisition code reaches the verified dataset or excluded benchmarks",
    );
  }
  if (path === `${LIB}postgresStore.ts`) {
    if (
      /\b(TRUNCATE|DROP|ALTER TABLE)\b/i.test(text) ||
      /\bDELETE\s+FROM\s+(?!acq_(cache|leases)\b)/i.test(text)
    ) {
      add("broken_provenance", "block", "The store removes ledger state");
    }
    if (/query[^\n]*`[^`]*\$\{/.test(text)) {
      add("security_regression", "block", "The store interpolates SQL");
    }
  }
  if (path === `${LIB}extraction.ts`) {
    if (
      /(enrollment|trial_status|trial_phase|overallStatus|\bcount)\b[^\n]*(\?\?|\|\|)\s*["'\d]/
        .test(
          text.replace(/type \?\? "unstated"/g, "").replace(
            /\[1\] \?\? ""/g,
            "",
          ),
        )
    ) {
      add(
        "clinical_extraction",
        "block",
        "Clinical extraction substitutes a default value",
      );
    }
    if (
      !/function classifySource\(/.test(text) ||
      !/literature_integrity_notice/.test(text) ||
      !/"structured"/.test(text)
    ) {
      add(
        "clinical_extraction",
        "block",
        "Clinical evidence classification is incomplete",
      );
    }
    if (
      /(valuation|financing|multiple|probability|val)[^\n]*(\?\?|\|\|)\s*\d/
        .test(text) ||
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
  if (/:\s*any\b|as\s+any\b/.test(text)) {
    add("security_regression", "warn", "Untyped value in acquisition code");
  }
  return out;
}

/**
 * Review a full change set at exact commit SHAs.
 * @param {{ base: string, head: string, files: { path: string, status?: string, mode?: string, content: string | null }[] }} change
 */
export function superviseChange(change) {
  for (const sha of [change.base, change.head]) {
    if (!/^[0-9a-f]{40}$/.test(sha)) {
      throw new Error("Supervision requires full commit SHAs");
    }
  }
  let findings = change.files.flatMap(reviewFile);
  const removed = new Set(
    change.files.filter((f) => f.content === null).map((f) => f.path),
  );
  // A complete rollback removes the spending path itself.
  const rollback =
    [GATEWAY, ADAPTER, CLI, CONFIG].every((p) => removed.has(p)) &&
    change.files.some((f) => f.path === DAILY) &&
    !change.files.some((f) =>
      f.content !== null &&
      /BRIGHTDATA_|brightdata\.com|lib\/acquisition\//.test(f.content) &&
      !f.path.endsWith(".md") && f.path !== GOVERNANCE
    );
  if (rollback) {
    findings = findings.filter((f) =>
      f.category === "security_regression" &&
      f.message.includes("committed")
    );
    findings.push({
      category: "security_regression",
      severity: "warn",
      path: GATEWAY,
      message: "The acquisition gateway is being removed",
    });
  }
  for (const f of change.files) {
    if (
      f.path !== MIGRATION && f.path.endsWith(".sql") && f.content &&
      /\b(DROP|TRUNCATE|UPDATE|DELETE\s+FROM|DISABLE\s+TRIGGER)\b[^;]*\bacq_/i
        .test(f.content)
    ) {
      findings.push({
        category: "broken_provenance",
        severity: "block",
        path: f.path,
        message: "A migration alters or removes acquisition ledger state",
      });
    } else if (
      f.path !== MIGRATION && f.path.endsWith(".sql") && f.content &&
      /\bacq_/.test(f.content)
    ) {
      findings.push({
        category: "broken_provenance",
        severity: "warn",
        path: f.path,
        message:
          "A migration touches acquisition tables and needs owner review",
      });
    }
  }
  const touched = change.files.filter((f) =>
    f.path.startsWith(LIB) || f.path === CLI
  );
  const tested = change.files.some((f) =>
    f.path.startsWith(TESTS) && f.content !== null
  );
  if (touched.length && !tested && !rollback) {
    findings.push({
      category: "missing_tests",
      severity: "warn",
      path: touched[0].path,
      message: "Acquisition code changed without an acquisition test change",
    });
  }
  if ([...removed].some((p) => p.startsWith(TESTS)) && !rollback) {
    findings.push({
      category: "missing_tests",
      severity: "block",
      path: TESTS,
      message: "An acquisition test file was removed",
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
      f.path === MIGRATION && f.status && f.status !== "A"
    ) && !rollback
  ) {
    findings.push({
      category: "broken_provenance",
      severity: "block",
      path: MIGRATION,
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

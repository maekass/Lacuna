# Evidence acquisition architecture

The acquisition gateway is one command-line service in `src/lib/acquisition`. It
retrieves official and supplementary evidence, records provenance, and accounts
for every Bright Data credit in the existing Postgres database. The Next.js
application does not import it and never receives the Bright Data key.

## Baseline

| Repository       | Ref    | Commit                                     |
| ---------------- | ------ | ------------------------------------------ |
| `maekass/Lacuna` | `main` | `c537f55a06b52faaa0ec4b63adaedf35f0a3e206` |
| `maekass/i3`     | `main` | `06783a6f420d67a008fa12deac1b0114bb22fca4` |

## Existing components

| Area                  | Found at baseline                                                                                                    | How acquisition uses it                                                |
| --------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Acquisition adapters  | `src/lib/ingestion/publicRecords/ctgovClient.ts`, `src/lib/ingestion/secFairAccess.ts`, `src/lib/ingestion/freeApi/` | Reuses the user agents, SEC permits and pacing constants               |
| Ingestion pipelines   | `src/lib/ingestion/secIngestPipeline.ts`, `pendingDeals.ts`, `promoteApprovedDeals.ts`                               | Left unchanged; acquisition never writes to them                       |
| Agent orchestration   | `src/lib/ai/orchestration`, `scripts/orchestra.ts`                                                                   | `acquisition export` writes isolated mission inputs for it             |
| Clinical intelligence | `src/lib/therapeutics/adapters/clinicalTrialsGov.ts`, `src/lib/deals/keyedRegulatoryCitations.ts`                    | Reuses trial and openFDA normalizers; dossiers stay reviewer-keyed     |
| Valuation             | `src/lib/valuation`, `src/lib/deals/dealMetricModels.ts`, rNPV modules                                               | Not connected; valuation inputs stay labeled estimates                 |
| PostgreSQL            | `db/migrations/001` to `013`, `src/lib/data/dbClient.ts`                                                             | New migration `014_acquisition_gateway.sql` on the same database       |
| Evidence registries   | `src/data/evidence.verified.json`, `citations.sidecar.json`, `data/cited-year-end-2026`                              | Read-only reference for benchmark cases                                |
| Security policy       | `SECURITY.md`, `.github/CODEOWNERS`, `codeql.yml`, `scripts/compliance-lint.ts`                                      | CODEOWNERS extended to acquisition files                               |
| CI/CD                 | `deno.yml`, `.github/ci-governance.json`, branch checks `ci` and `build`                                             | Supervision runs inside required `ci`                                  |
| Evaluation            | `src/lib/ai/evals` (30 response cases, classification, clinical evidence, lift)                                      | Adds `benchmarkFramework.ts` beside them                               |
| Daily assurance       | `daily-deal-discovery.yml`                                                                                           | `acquisition-assurance` on the same schedule and a separate `kill` job |
| PR supervision        | `pr-intake.yml`, `pr-intake-gate.ts`, CI intake step                                                                 | Supervision runs before install; intake flags acquisition paths        |
| Post-merge advisory   | None; `ci-triage.yml` handles failed runs                                                                            | New advisory job in `ci-triage.yml`                                    |

No 100-case framework with the eight requested categories existed. The framework
was created for this work and holds an eight-case development slice.

## Modules

| Module                                            | Responsibility                                               |
| ------------------------------------------------- | ------------------------------------------------------------ |
| `config.ts`                                       | Parses settings and hides the key                            |
| `sources.ts`                                      | Allowlist, URL checks, redirects, publisher families         |
| `security.ts`, `http.ts`                          | Redaction, safe parsing, bounded transport                   |
| `brightData.ts`                                   | The only Bright Data client                                  |
| `budget.ts`                                       | Free-tier budget decisions                                   |
| `ledger.ts`, `postgresStore.ts`, `memoryStore.ts` | Shared ledger contract; the memory store is for offline runs |
| `routing.ts`                                      | Roles, channel choice and cache keys                         |
| `gateway.ts`                                      | Request lifecycle and agent capabilities                     |
| `queue.ts`, `mission.ts`, `swarms.ts`             | Priority queue and the five swarms                           |
| `extraction.ts`, `governance.ts`, `contracts.ts`  | Extraction, provenance and promotion rules                   |
| `review.ts`                                       | Persistent review service with conflict retries              |
| `assurance.ts`                                    | Daily report                                                 |
| `benchmark.ts`, `evaluation.ts`                   | Configuration comparison and offline slice                   |
| `supervisionRules.mjs`                            | Change review shared by CI and the advisory                  |
| `operator.ts`, `scripts/acquisition.ts`           | Operator commands and their entry point                      |

## Provider

Bright Data documentation version 2026-12-15.1
(https://docs.brightdata.com/llms.txt) describes the following.

- Product: Fetch API
  (https://docs.brightdata.com/api-reference/scrapers/web-content-apis/fetch-api-collect-by-url).
  It needs no zone.
- Endpoint: `POST https://api.brightdata.com/datasets/v3/scrape` with
  `dataset_id=gd_m6gjtfmeh43we6cqc`, one URL per call.
- Billing unit: one credit per delivered record
  (https://docs.brightdata.com/general/account/billing-and-pricing/free-tier).
- Free tier: 5,000 credits a month in one pool shared by every Bright Data
  product, including the MCP server. Credits renew on the first of the month.
- Spending protection: none from the provider. Usage continues past the free
  credits and is charged from the prepaid balance, or runs negative until the
  account is suspended.

Before each attempt the gateway reads `/billing/autorecharge`,
`/customer/balance`, `/pricing_plans` and `/trials/free_tier`. These need the
`billing.read` permission, which Admin and Finance keys have. A single key used
for both retrieval and these checks therefore has to be an Admin key.

## Request lifecycle

1. Check the agent capability, the request schema, the role's priority and the
   kill switch.
2. Check mission alignment and resolve the URL against the allowlist.
3. Choose the channel. Official APIs are used directly. Bright Data requires a
   documented gap.
4. Return fresh cached content or join an identical in-flight request.
5. Take a ledger lease, recheck the cache and retrieve.
6. For Bright Data: confirm `robots.txt`, check the circuit breaker, re-read the
   account, reserve a credit atomically, then fetch.
7. Validate the redirect, sanitize, screen for access barriers and injected
   instructions, extract, hash, reconcile and store the record.

Cache entries last the shorter of the configured TTL and the source's own TTL
(12 or 24 hours). A stored evidence record stays valid for 72 hours.

## Swarms

Each swarm is a deterministic function over the shared gateway and ledger.

| Swarm                       | Function        | Output                                                                                                     |
| --------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------- |
| Model and scientific review | `reviewClaims`  | Supported, corroborated, contradicted, conflicted or unsupported verdicts with the evidence classification |
| Strategic advisory          | `advise`        | Channel choice, credit allocation by priority and missing diligence fields per subject                     |
| Dreaming                    | `dream`         | A hash-linked learning record; later advice can defer low-priority work on repeatedly failing sources      |
| Engineering                 | `engineer`      | Supervision findings for a commit range                                                                    |
| Mission alignment           | `screenMission` | Accepted and rejected requests                                                                             |

Only scientific review, strategic advisory and the operator may acquire.
Scientific review can claim priority 2 or lower and strategic advisory priority
3 or lower unless the operator grants a higher one for a cycle. The other swarms
work from ledger contents. Learning records cannot change policy or spending
limits. Mission alignment screens the URL and stated materiality. For
`precision_medicine` it also refuses targets excluded from that review scope.
The screen is a keyword list and can miss or over-refuse.

## Boundaries

- Acquisition never writes to `dataset.verified.json`, deal ingestion or
  valuation. `acquisition facts` is the read path for validated facts, and no
  application code consumes it yet.
- `acquisition export` writes bounded, hash-checked inputs that an operator can
  reference from an orchestration mission. Each assertion keeps its own status.

## i3 migration alignment

`maekass/i3` was inspected at the `main` commit above and on its private
`integration/lacuna-research-100` branch at
`7a2382dddb37942ac2eff3bffc3e22f35c7b437f`. i3 is private and separately
licensed, so only the outcome is recorded here.

| Disposition     | Result                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| Integrate (A)   | None                                                                      |
| Isolate (B)     | Prevalence lookup clients and the private Lacuna review bridge stay in i3 |
| Reject (C to F) | The remaining parsers, models, valuation, API, prompt and workflow code   |

Lacuna reconstructed the needed capabilities in TypeScript. i3 is not retired:
no parity target, dependency resolution or independent acceptance exists.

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
| Clinical intelligence | `src/lib/therapeutics/adapters/clinicalTrialsGov.ts`, `src/lib/deals/keyedRegulatoryCitations.ts`                    | Reuses `normalizeClinicalTrialsGovStudy`; dossiers stay reviewer-keyed |
| Valuation             | `src/lib/valuation`, `src/lib/deals/dealMetricModels.ts`, rNPV modules                                               | Not connected; valuation inputs stay labeled estimates                 |
| PostgreSQL            | `db/migrations/001` to `013`, `src/lib/data/dbClient.ts`                                                             | New migration `014_acquisition_gateway.sql` on the same database       |
| Evidence registries   | `src/data/evidence.verified.json`, `citations.sidecar.json`, `data/cited-year-end-2026`                              | Read-only reference for benchmark cases                                |
| Security policy       | `SECURITY.md`, `.github/CODEOWNERS`, `codeql.yml`, `scripts/compliance-lint.ts`                                      | CODEOWNERS extended to acquisition files                               |
| CI/CD                 | `deno.yml`, `.github/ci-governance.json`, branch checks `ci` and `build`                                             | Supervision runs inside required `ci`                                  |
| Evaluation            | `src/lib/ai/evals` (30 response cases, classification, clinical evidence, lift)                                      | Adds `benchmarkFramework.ts` beside them                               |
| Daily assurance       | `daily-deal-discovery.yml`                                                                                           | One new job on the same schedule                                       |
| PR supervision        | `pr-intake.yml`, `pr-intake-gate.ts`, CI intake step                                                                 | Supervision step follows intake                                        |
| Post-merge advisory   | None; `ci-triage.yml` handles failed runs                                                                            | New advisory job in `ci-triage.yml`                                    |

No 100-case framework with the eight requested categories existed. The framework
was created for this work and holds an eight-case development slice.

## Modules

| Module                                            | Responsibility                                   |
| ------------------------------------------------- | ------------------------------------------------ |
| `config.ts`                                       | Parses settings and hides the key                |
| `sources.ts`                                      | Allowlist, URL checks, redirects                 |
| `security.ts`, `http.ts`                          | Redaction, safe parsing, bounded transport       |
| `brightData.ts`                                   | The only Bright Data client                      |
| `budget.ts`                                       | Free-tier budget decisions                       |
| `ledger.ts`, `postgresStore.ts`, `memoryStore.ts` | Shared ledger; memory store is for offline tests |
| `gateway.ts`                                      | Request lifecycle and agent capabilities         |
| `queue.ts`, `mission.ts`, `swarms.ts`             | Priority queue and the five swarms               |
| `extraction.ts`, `governance.ts`, `contracts.ts`  | Extraction, provenance and promotion             |
| `assurance.ts`                                    | Daily report                                     |
| `benchmark.ts`, `evaluation.ts`                   | Configuration comparison and offline slice       |
| `supervisionRules.mjs`                            | Change review shared by CI and the advisory      |
| `scripts/acquisition.ts`                          | Operator entry point                             |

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

1. Check the agent capability, the request schema and the kill switch.
2. Check mission alignment and resolve the URL against the allowlist.
3. Choose the channel. Official APIs are used directly. Bright Data requires a
   documented gap.
4. Return fresh cached content or join an identical in-flight request.
5. Take a ledger lease, recheck the cache, and retrieve.
6. For Bright Data: confirm `robots.txt`, check the circuit breaker, re-read the
   account, reserve a credit atomically, then fetch.
7. Validate the redirect, sanitize, screen for access barriers and injected
   instructions, extract, hash and store the record.

## Swarms

Each swarm is a deterministic function over the shared gateway and ledger.

| Swarm                       | Function        | Output                                               |
| --------------------------- | --------------- | ---------------------------------------------------- |
| Model and scientific review | `reviewClaims`  | Supported, contradicted or unsupported verdicts      |
| Strategic advisory          | `advise`        | Channel choice, allocation and coverage gaps         |
| Dreaming                    | `dream`         | A new hash-linked learning record; no policy changes |
| Engineering                 | `engineer`      | Supervision findings for a commit range              |
| Mission alignment           | `screenMission` | Accepted and rejected requests                       |

Only scientific review, strategic advisory and the operator may acquire. The
other swarms work from ledger contents.

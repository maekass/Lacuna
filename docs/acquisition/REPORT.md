# Evidence acquisition implementation report

## Decision

**Not accepted for production acquisition.** The latest independent reviews
graded most dimensions below A, the final remediation commit was not
re-reviewed, and no live Bright Data call has been made.

| Criterion                                                 | Status                                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------------ |
| A grade on every material dimension                       | Not met. See `REVIEWS.md`.                                               |
| Zero known critical security failures                     | Met. Reviewers reported no critical findings; high findings were raised. |
| Zero unauthorized paid expenditure                        | Met. No Bright Data credits or money were spent.                         |
| Zero quota bypasses in acceptance testing                 | Met in the offline and Postgres probes run by reviewers.                 |
| Complete provenance for accepted assertions               | Met in code and tests.                                                   |
| Passing deterministic tests                               | Met at `bacb1d5e`.                                                       |
| Verified budget enforcement                               | Verified offline only. Live entitlement is unconfirmed.                  |
| Independently supported clinical and financial assertions | Not met. No independently corroborated facts exist in practice.          |
| Documented rollback                                       | Met. See `OPERATIONS.md`.                                                |

## What was built

Baseline `c537f55a06b52faaa0ec4b63adaedf35f0a3e206`.

| Deliverable             | Location                                                        |
| ----------------------- | --------------------------------------------------------------- |
| Architecture assessment | `docs/acquisition/ARCHITECTURE.md`                              |
| Gateway and budget      | `src/lib/acquisition/gateway.ts`, `brightData.ts`, `budget.ts`  |
| Usage ledger            | `db/migrations/014_acquisition_gateway.sql`, `postgresStore.ts` |
| Provenance schema       | `src/lib/acquisition/contracts.ts`, `PROVENANCE.md`             |
| Swarms and queue        | `src/lib/acquisition/swarms.ts`, `queue.ts`, `mission.ts`       |
| Environment and runbook | `docs/acquisition/OPERATIONS.md`                                |
| Threat model            | `docs/acquisition/SECURITY.md`                                  |
| GitHub Actions          | `daily-deal-discovery.yml`, `deno.yml`, `ci-triage.yml`         |
| Tests                   | `__tests__/lib/acquisition/`                                    |
| Benchmark               | `docs/acquisition/BENCHMARK.md`, `data/acquisition/results/`    |
| Review records          | `docs/acquisition/REVIEWS.md`                                   |

Commit history:

| Commit                                     | Change                                             |
| ------------------------------------------ | -------------------------------------------------- |
| `51c14c022781bdb4ee238ee5b350109291aa2afb` | Gateway, ledger and evidence governance            |
| `087a7db2c490c41706757f04d7f3e7d5497c5554` | Workflows and supervision                          |
| `490454f171447099c6a70b450e726b02a84dba83` | Fresh-only reconciliation and bounded parsing      |
| `e05b4b1e7ec80bdeee42eaafa6fa926d0b0db5c9` | Documentation                                      |
| `e7e5166aa50d575424255e7f6675a0a0cd52f38f` | Hardening after the dimension reviews              |
| `5d7c968836fe3679326bec00095284e031ad60fa` | Benchmark and documentation update                 |
| `859159cf8a635038dd9f18caf858649d1a632abf` | Stricter grounding and evidence storage            |
| `2b63ee8b35ad7dec8270a79e25ab58412bd002a7` | Documentation and benchmark update                 |
| `bacb1d5e946b7bad8d49572951023c1874bc43dd` | Structured-only verification and supervision fixes |

A later commit makes supervision read its rules from the requested base commit
instead of the merge base, so an older branch is judged by current rules. A
further commit fixes three review findings: reviewer attribution per assertion,
recovery after a usage drift stop, and the discovery freshness monitor. None of
these later commits has been independently reviewed.

## Verification at `bacb1d5e`

- `npx vitest run __tests__/lib/acquisition` with a local Postgres 16 server:
  143 tests passed in 8 files.
- `npm run acquisition:evaluate`: 8 of 8 development cases passed.
- `node scripts/acquisition-supervise.mjs` from the baseline: passed with two
  warnings for the introduction of the supervision files.

## Live execution

No authenticated Bright Data request was made. The key is restricted to the
`main` branch in the `lacuna-data-assurance` environment, so the provider's
remaining free credits and the live billing response shapes are unverified. The
smoke test and benchmark configurations B and C have not run.

The official-only benchmark retrieved 4 of 4 registry cases and matched 15 of 15
expected fields. Its reference set comes from the same registry.

## Behavior after merge

The environment currently sets `BRIGHTDATA_ENABLED=true`. Scheduled runs only
apply migration `014` and read billing state for the assurance report. Credits
are spent only when someone dispatches `smoke`, `cycle` or `benchmark` on
`main`. Set `BRIGHTDATA_ENABLED=false` before merging to keep the provider
untouched until the blockers are resolved.

## Blockers and unresolved risks

1. Live entitlement, zero-cost operation and the minimum smoke test remain to be
   confirmed on `main`.
2. The single key needs Admin rights to read billing. Narrower credentials would
   need support for a second key.
3. The ledger uses the shared `DATABASE_URL`. A dedicated role stored in
   `lacuna-data-assurance` would limit its reach.
4. Supervision runs inside the pull request's own workflow and mostly matches
   code patterns. Branch protection was not changed, and `CODEOWNERS` review is
   the remaining backstop.
5. Verification is limited to structured official API facts. Bright Data pages,
   narrative fields and analyst assertions cannot currently be verified, and
   cross-publisher corroboration rarely occurs with the present extractors.
6. Grounding, mission screening and injection screening are heuristic.
7. DNS lookups are checked before connecting and are not pinned to the
   connection. Bright Data redirects are validated after the provider follows
   them.
8. Up to 100 provider credits used outside this ledger are tolerated before the
   kill switch engages.
9. The benchmark has four registry cases and no financial cases. 92 of the 100
   evaluation slots are empty.
10. Bright Data provides no spending stop of its own, and other users of the
    account share the free pool.
11. `bacb1d5e` needs a new independent acceptance review.

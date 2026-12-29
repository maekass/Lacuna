# Evidence acquisition operations

## Configuration

GitHub environment `lacuna-data-assurance` (ID `32466523285`) holds the Bright
Data settings and is restricted to the `main` branch. Only the
`acquisition-assurance` job in `.github/workflows/daily-deal-discovery.yml` maps
them. Local shells, pull request CI and the Vercel application do not receive
them.

| Name                               | Kind                          | Required value                                          |
| ---------------------------------- | ----------------------------- | ------------------------------------------------------- |
| `BRIGHTDATA_API_KEY`               | Environment secret            | Admin key, needed for `billing.read`                    |
| `BRIGHTDATA_ENABLED`               | Environment variable          | `true`; absent or `false` disables Bright Data          |
| `BRIGHTDATA_ALLOW_OVERAGE`         | Environment variable          | `false`                                                 |
| `BRIGHTDATA_FREE_TIER_ONLY`        | Environment variable          | `true`                                                  |
| `BRIGHTDATA_MAX_PAID_SPEND_USD`    | Environment variable          | `0`                                                     |
| `BRIGHTDATA_DAILY_REQUEST_LIMIT`   | Environment variable          | 1 to 130                                                |
| `BRIGHTDATA_MONTHLY_REQUEST_LIMIT` | Environment variable          | 1 to 4000                                               |
| `BRIGHTDATA_CACHE_ENABLED`         | Environment variable          | `true` or `false`                                       |
| `BRIGHTDATA_CACHE_TTL_HOURS`       | Environment variable          | 1 to 24                                                 |
| `BRIGHTDATA_KILL_SWITCH`           | Optional environment variable | Any value other than empty or `false` stops acquisition |
| `DATABASE_URL`                     | Repository secret             | Existing Postgres ledger database                       |
| `SEC_EDGAR_USER_AGENT`             | Repository secret             | Required for SEC sources                                |

Any other spending value fails with `invalid_config`.

## Budget

- Days and months are UTC calendar periods.
- Each attempt, retry and page reserves one credit before the provider call.
  Reservations are never refunded, even when Bright Data would not bill a failed
  record.
- Available credits are the lowest of the daily remainder, the monthly
  remainder, and the provider's remaining credits less a 250-credit reserve and
  any local usage the provider has not yet reflected. Unsettled reservations and
  reservations settled in the 15 minutes before the reading count as
  unreflected.
- Entitlement readings older than five minutes, or above 5,000 included credits,
  are refused.
- Lower priorities stop early. Shares of the allowance by priority 1 to 6 are
  100%, 95%, 85%, 75%, 60% and 50%.
- Alerts at 50%, 75% and 90% are written to the ledger and surfaced as workflow
  warnings by the daily report.
- The ledger allows 10 reservations per minute.
- Enabled auto-recharge, any nonzero balance or credit, pending cost or
  prepayment, a committed plan, an HTTP 402, more than one returned record, or
  more than 100 provider credits used beyond this ledger's reservations engages
  the kill switch. The daily assurance run also performs the usage drift check.
  Releasing after that stop accepts the usage seen so far and measures drift
  from there.
- One command may spend at most 25 credits.

## Commands

Run `npm run acquisition -- <command>` from the repository root. Every command
except `evaluate` needs `DATABASE_URL` and a migrated schema.

| Command                                                                                                                          | Purpose                                                            |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `evaluate [--split development\|validation\|holdout]`                                                                            | Offline cases; no network or database. `holdout` needs `--holdout` |
| `assurance`                                                                                                                      | Daily report; reads billing state and spends nothing               |
| `smoke`                                                                                                                          | One uncached attempt against a fixed NCI biomarker-testing page    |
| `cycle --file f.json --cap N [--changes base..head] [--priority N]`                                                              | Five-swarm cycle                                                   |
| `benchmark --configuration official_only\|brightdata_only\|combined [--cap N]`                                                   | Isolated comparison run                                            |
| `record --id ev_... [--show-assertions] [--show-content]`                                                                        | Show provenance and assertions                                     |
| `facts [--show-assertions]`                                                                                                      | List validated facts                                               |
| `export --id ev_...[,ev_...]`                                                                                                    | Replace isolated inputs under `.orchestra/acquisition/`            |
| `assert --id ev_... --operator name --file assertions.json`                                                                      | Ground and attach assertions, then reconcile                       |
| `promote --id ev_... --operator name --assertions as_... [--publication-date YYYY-MM-DD] [--official-primary] [--issuer-filing]` | Verify supported facts                                             |
| `reject --id ev_... --operator name --reason text [--assertions as_...]`                                                         | Reject assertions, or the whole record                             |
| `kill [--operator name] [--reason text]` / `release --operator name`                                                             | Shared kill switch                                                 |

`--out` saves JSON output under `artifacts/`. Input files must be inside the
repository and at most 1 MiB. `--consumer-health` explicitly authorizes
consumer-health requests for one local run. The reviewer must differ from the
acquiring agent.

`--priority` sets the most urgent priority both acquiring swarms may claim in a
cycle. `1` permits integrity and security investigations.

A cycle file looks like this:

```json
{
  "requests": [
    {
      "id": "status-check",
      "swarm": "scientific_review",
      "url": "https://clinicaltrials.gov/api/v2/studies/NCT06446882",
      "priority": "clinical_regulatory_change",
      "objective": "clinical_evidence",
      "materiality": "Status change for a cited precision trial"
    }
  ],
  "claims": [
    {
      "subject": "NCT06446882",
      "field": "trial_status",
      "value": "RECRUITING",
      "origin": "clinical"
    }
  ]
}
```

A page without an official API also needs a gap:

```json
"gap": {
  "reason": "no_official_api",
  "detail": "State Medicaid coverage notice is published only as a web page"
}
```

`cycle` and `benchmark` exit nonzero on failed acquisitions.

## Workflow

Scheduled runs of **Daily deal discovery** only produce the assurance report.
Each report covers the previous 36 hours.

- To act, dispatch the workflow on `main` and choose `acquisition_action`. Every
  action other than `assurance` skips deal discovery.
- `acquisition_file` names a committed JSON input for `cycle`, `benchmark` or
  `assert`. `acquisition_cap` limits credits for `cycle` and `benchmark`.
- `acquisition_record` names the evidence record for review actions.
- `acquisition_options` takes `key=value` pairs separated by `;`, for example
  `assertions=as_0123456789abcdef;publication-date=2026-12-01`.
- The GitHub user who triggered the run is recorded as the operator.
- Reruns of an acquisition action are refused. Dispatch a new run.
- `kill` runs in its own `acquisition-kill` job, without the Bright Data key and
  without waiting for a running cycle.

Reports appear in the run summary and in the `acquisition-assurance` artifact.
Unsettled reservations are counted across all months. An unreadable entitlement
is a warning and leaves acquisition closed. Integrity failures, missing
credentials and an engaged kill switch fail the job.

## Evidence handling

1. Retrieval creates an `unverified` record. Reconciliation runs on save.
2. Attach analyst assertions with `assert`. Matching uses the same `subject`,
   `field`, `metric` and a compatible `unit`.
3. Conflicts are quarantined. Agreement between structured assertions from
   different publisher families marks them `corroborated`.
4. A named reviewer runs `promote` on structured facts before the 72-hour
   expiry. Use `--official-primary` for registry or regulator facts and
   `--issuer-filing` for company-reported facts from the SEC API. Analyst and
   page-text assertions stay unverified.
5. `reject` removes the wrong side of a conflict.
6. A later retrieval with identical content keeps the review state. Changed
   content supersedes the earlier record, including after it expires.

## Runbook

| Symptom                                       | Action                                                                                                |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `entitlement_unknown`                         | Confirm the key is Admin and the free tier is active. Acquisition stays stopped until then.           |
| `paid_exposure`                               | Inspect Bright Data billing and other users of the shared credit pool. Fix the cause, then `release`. |
| `missing_credentials`                         | Replace `BRIGHTDATA_API_KEY` in the environment, then `release` if the switch tripped.                |
| `circuit_open`                                | Wait 15 minutes or inspect provider status.                                                           |
| `entitlement_exhausted`                       | Wait for the monthly renewal. Do not add funds.                                                       |
| `run_cap`                                     | Reduce the batch or dispatch another run with a deliberate cap.                                       |
| `target_rejected`                             | Check that the page exists and is public.                                                             |
| `access_restricted`                           | Leave the source refused. Do not work around site restrictions.                                       |
| `unsafe_url` on an official host              | Check whether local DNS maps public hosts into reserved ranges.                                       |
| `write_conflict`                              | Rerun the review action after concurrent acquisition finishes.                                        |
| `ledger_unavailable`                          | Check `DATABASE_URL`, TLS and `npm run db:migrate`.                                                   |
| Data integrity failure                        | Engage `kill` and preserve the ledger before restoring from backup.                                   |
| Suspected key exposure                        | `kill`, revoke the key in Bright Data, rotate the GitHub secret.                                      |
| A legitimate change is blocked by supervision | Land a reviewed rule change first, then the code change.                                              |

## Local verification

`npx vitest run __tests__/lib/acquisition` runs the suite. Set
`ACQUISITION_TEST_DATABASE_URL` to a disposable Postgres database to include the
multi-process ledger tests. CI runs those against a Postgres 16 service.

## Rollback

1. Stop usage with `kill` or set `BRIGHTDATA_ENABLED=false` in
   `lacuna-data-assurance`.
2. Revoke the Bright Data key if exposure is possible.
3. Revert the integration merge. Supervision treats removal of the gateway,
   adapter, CLI and configuration together with the daily workflow change as a
   rollback and only warns. The application and verified dataset do not depend
   on acquisition.
4. Keep the `acq_*` tables. They preserve the usage history, so a later
   reintroduction still counts credits already spent this month.
   `scripts/migrate.ts` ignores applied migrations that are no longer present.

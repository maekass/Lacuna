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
  remainder, and the provider's remaining credits less unreflected local usage
  and a 250-credit reserve.
- Lower priorities stop early. Shares of the allowance by priority 1 to 6 are
  100%, 95%, 85%, 75%, 60% and 50%.
- Alerts at 50%, 75% and 90% are written to the ledger and surfaced as workflow
  warnings by the daily report.
- The ledger allows 10 reservations per minute.
- Enabled auto-recharge, pending cost, prepayment, a negative balance, a
  committed plan or an HTTP 402 engages the kill switch.
- One command may spend at most 25 credits.

## Commands

Run `npm run acquisition -- <command>` from the repository root. Every command
except `evaluate` needs `DATABASE_URL` and a migrated schema.

| Command                                                                                   | Purpose                                               |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `evaluate`                                                                                | Offline eight-case slice; no network or database      |
| `assurance`                                                                               | Daily report; reads billing state and spends nothing  |
| `smoke`                                                                                   | One attempt against a fixed ClinicalTrials.gov page   |
| `cycle --file f.json --cap N [--changes base..head]`                                      | Five-swarm cycle                                      |
| `benchmark --configuration official_only\|brightdata_only\|combined [--cap N]`            | Live comparison run                                   |
| `record --id ev_...`                                                                      | Show provenance and assertions                        |
| `export --id ev_...[,ev_...]`                                                             | Write isolated inputs under `.orchestra/acquisition/` |
| `assert --id ev_... --file assertions.json`                                               | Ground and attach assertions, then reconcile          |
| `promote --id ev_... --operator name --assertions as_... [--publication-date YYYY-MM-DD]` | Verify corroborated facts                             |
| `kill [--operator name]` / `release --operator name`                                      | Shared kill switch                                    |

Add `--out path` to save the JSON output. `--show-assertions` includes extracted
text in acquisition output. `--consumer-health` explicitly authorizes
consumer-health requests for one local run.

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

## Workflow

Scheduled runs only produce the assurance report. To act, dispatch **Daily deal
discovery** on `main` and choose `acquisition_action`. Manual dispatch also runs
deal discovery. For `cycle`, commit the input file and pass its path in
`acquisition_file`, plus `acquisition_cap`.

Reports appear in the run summary and in the `acquisition-assurance` artifact.

## Evidence handling

1. Retrieval creates an `unverified` record.
2. Attach analyst assertions with `assert`. Give both records the same `subject`
   and `field`.
3. Agreement across independent sources marks an assertion `corroborated`.
   Conflicting single-valued facts are quarantined.
4. A named reviewer runs `promote` before the record expires. Only validated
   facts appear in `validatedFacts`.

## Runbook

| Symptom                          | Action                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------- |
| `entitlement_unknown`            | Confirm the key is Admin and the free tier is active. Acquisition stays stopped until then. |
| `paid_exposure`                  | Inspect Bright Data billing, disable auto-recharge, then `release`.                         |
| `missing_credentials`            | Replace `BRIGHTDATA_API_KEY` in the environment, then `release` if the switch tripped.      |
| `circuit_open`                   | Wait 15 minutes or inspect provider status.                                                 |
| `entitlement_exhausted`          | Wait for the monthly renewal. Do not add funds.                                             |
| `access_restricted`              | Leave the source refused. Do not work around site restrictions.                             |
| `unsafe_url` on an official host | Check whether local DNS maps public hosts into reserved ranges.                             |
| `ledger_unavailable`             | Check `DATABASE_URL`, TLS and `npm run db:migrate`.                                         |
| Data integrity failure           | Engage `kill` and preserve the ledger before restoring from backup.                         |
| Suspected key exposure           | `kill`, revoke the key in Bright Data, rotate the GitHub secret.                            |

## Rollback

1. Stop usage with `kill` or set `BRIGHTDATA_ENABLED=false` in
   `lacuna-data-assurance`.
2. Revoke the Bright Data key if exposure is possible.
3. Revert the integration commit. The application and verified dataset do not
   depend on it.
4. Keep the `acq_*` tables. They preserve the usage history, so a later
   reintroduction still counts credits already spent this month.
   `scripts/migrate.ts` ignores applied migrations that are no longer present.

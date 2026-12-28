# Hands-off weekly deal pipeline

The weekly GitHub Action was retired. Promotion into `dataset.verified.json` now
goes through a reviewer.

## What runs automatically (daily 03:17 UTC)

GitHub Action
[`.github/workflows/daily-deal-discovery.yml`](../.github/workflows/daily-deal-discovery.yml):

```
coverage-gap list → SEC scan → classify → staging (Postgres)
    → validate → compute:all → confirm the verified dataset is unchanged
```

A reviewer then approves rows in the review console and runs
[`.github/workflows/promote-approved-deals.yml`](../.github/workflows/promote-approved-deals.yml),
which opens a pull request.

### Vercel cron opt-in

Vercel cron [`/api/cron/sec-ingest`](../src/app/api/cron/sec-ingest/route.ts)
can still auto-approve and promote high-confidence candidates in the database
when `LACUNA_HANDS_OFF_INGEST=true` (best with `LACUNA_DATA_MODE=db`). Leave
that variable unset to keep every promotion with a reviewer.

## One-time setup

### GitHub repo secrets

| Secret                 | Example                                                |
| ---------------------- | ------------------------------------------------------ |
| `DATABASE_URL`         | `postgresql://...@...neon.tech/lacuna?sslmode=require` |
| `SEC_EDGAR_USER_AGENT` | `Lacuna Research you@example.edu`                      |

### Vercel production env (optional — db-mode live app without waiting for git)

| Variable                     | Value                       |
| ---------------------------- | --------------------------- |
| `DATABASE_URL`               | same as GitHub              |
| `CRON_SECRET`                | random bearer token         |
| `SEC_EDGAR_USER_AGENT`       | same as GitHub              |
| `LACUNA_HANDS_OFF_INGEST`    | unset (or `true` to opt in) |
| `LACUNA_DATA_MODE`           | `db`                        |
| `LACUNA_INGEST_RUN_TRACKING` | `true`                      |
| `SEC_USE_DB_CURSOR`          | `true`                      |

Run once locally: `npm run db:migrate && npm run db:import`

## Safety rails (still on)

| Gate                  | Rule                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Women's health filter | Non-WH filings never enter staging                                                        |
| Auto-approve          | **High** confidence only (default); set `LACUNA_AUTO_APPROVE_CONFIDENCE=medium` to loosen |
| Low confidence        | Stays in review queue for manual approve                                                  |
| Validation            | The daily workflow fails if `dataset.verified.json` changes                               |
| Duplicate filings     | Same SEC URL won't merge twice                                                            |

## Manual override

The review queue lives at `/deals#review`.

```bash
npm run pipeline:daily   # run discovery locally
```

## Env reference

| Variable                         | Default | Purpose                      |
| -------------------------------- | ------- | ---------------------------- |
| `LACUNA_HANDS_OFF_INGEST`        | `false` | Opt in to cron auto-approval |
| `LACUNA_AUTO_APPROVE_CONFIDENCE` | `high`  | `high` or `medium`           |
| `LACUNA_PROMOTE_TARGET`          | `both`  | `json`, `db`, or `both`      |

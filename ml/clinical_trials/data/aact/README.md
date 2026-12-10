# AACT bulk ingest (Tier 2)

[AACT](https://aact.ctti-clinicaltrials.org/) provides a full ClinicalTrials.gov
PostgreSQL dump — best for training at scale.

## Quick start

```bash
# Register free at https://aact.ctti-clinicaltrials.org/
export AACT_USERNAME=you@example.edu
export AACT_PASSWORD=your-password

npm run download:aact
# Or schema/docs only:
npm run download:aact -- --pipe-only
```

Place downloaded files here (gitignored). Load them into the dedicated `aact`
database, then export a validated snapshot. This does not train a model and does
not write `cached_training.json`.

```bash
docker compose up -d
npm run ml:ct:aact:load
npm run ml:ct:aact:export -- --limit 2000 --min-labeled 1
npm run ml:ct:aact:export -- --terminal-only --interventional-only --min-studies 500000
npm run ml:ct:aact:validate
```

Outputs (gitignored), next to each other under `ml/clinical_trials/data/`:

- `aact_training.json`
- `aact_training.meta.json` (`source` is `aact_postgres`)
- `aact_training.validation.json`

The production trainer still refuses any snapshot whose source is not
`clinicaltrials_gov_api_v2`. Training on this export needs the owner's approval
to widen that allowlist, and it must use a new model version. See
[AACT_PIPELINE_HANDOFF.md](../../../../docs/AACT_PIPELINE_HANDOFF.md).

## Live API fallback (Tier 1)

When AACT is unavailable, use live REST ingest:

```bash
npm run ml:ct:ingest -- --max-pages 20
npm run ml:ct:train
```

## Labels (completion proxy)

| Label                 | Definition                             |
| --------------------- | -------------------------------------- |
| `label_completed = 1` | `overallStatus = COMPLETED`            |
| `label_completed = 0` | `TERMINATED`, `WITHDRAWN`, `SUSPENDED` |
| `null`                | Still recruiting / unknown             |

Operational status only — not primary-endpoint success.

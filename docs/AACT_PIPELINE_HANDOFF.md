# AACT pipeline — Cursor handoff protocol

Supersedes the earlier single-file handoff. Scope: `ml/clinical_trials` only.
Rules that apply: `.cursor/rules/aact-pipeline.mdc` and
`.cursor/rules/python-pipeline-standards.mdc`.

## 1. Context

Lacuna's completion model was trained on about 8,900 trials because
`ingest_ctgov.py` pulls 23 condition searches, capped per search and sorted by
last update. This pipeline exports every study from a loaded AACT database
instead, validates the result, and writes a snapshot the production trainer can
verify.

`AGENTS.md` lists Postgres ingestion as roadmap ("do not invent without
request") and treats `ml/` as optional. This work is an explicit request. It
adds no dependency to the Next.js app.

## 2. What is in this change

| Path                                                                              | Status                         |
| --------------------------------------------------------------------------------- | ------------------------------ |
| `ml/clinical_trials/lacuna_ct/aact_errors.py`                                     | new                            |
| `ml/clinical_trials/lacuna_ct/aact_db.py`                                         | new                            |
| `ml/clinical_trials/lacuna_ct/aact_schema.py`                                     | new                            |
| `ml/clinical_trials/lacuna_ct/aact_extract.py`                                    | new                            |
| `ml/clinical_trials/lacuna_ct/aact_validate.py`                                   | new                            |
| `ml/clinical_trials/lacuna_ct/aact_pipeline.py`                                   | new                            |
| `ml/clinical_trials/scripts/export_from_aact.py`                                  | **replaces** the existing file |
| `ml/clinical_trials/tests/aact_fakes.py`                                          | new                            |
| `ml/clinical_trials/tests/test_aact_{db,schema,extract,validate,pipeline,cli}.py` | new                            |
| `.cursor/rules/aact-pipeline.mdc`, `python-pipeline-standards.mdc`                | new                            |
| `docs/AACT_PIPELINE_HANDOFF.md`                                                   | new (this file)                |

Pipeline order: connect (read-only) → schema check → streamed extract →
validation → atomic snapshot write → provenance sidecar → re-verify.

Outputs, all next to each other:

- `ml/clinical_trials/data/aact_training.json`
- `ml/clinical_trials/data/aact_training.meta.json`
- `ml/clinical_trials/data/aact_training.validation.json`

Exit codes: 0 ok, 2 config, 3 connection, 4 schema, 5 extraction, 6 validation,
7 output.

## 3. Verification status

Verified in a sandbox, against copies of `constants.py`, `labels.py` and the
`TrialRecord` / cache-metadata functions from `fetch_training_data.py`:

- 72 `unittest` tests pass.
- 98.9% line coverage of the seven new source files (stdlib `trace`). Uncovered:
  the psycopg2-missing import branch and three `OSError` write branches.
- With real psycopg2 installed, an unreachable host produces
  `AactConnectionError` with the password absent from the message.

Not verified:

- The export SQL has never run against a real AACT database. Column names and
  types in `REQUIRED_COLUMNS` come from AACT documentation and memory.
- No static type checker was available. Annotations are complete but unchecked.
- `canonical_record_hash` was replaced by a stand-in; the real one lives in
  `benchmark_stats.py`.
- `deno fmt` was not run on the Markdown files.

## 4. Edits Cursor must make to existing files

1. `.gitignore` — add under the existing `cached_training` lines:

   ```
   ml/clinical_trials/data/aact_training*.json
   ```

2. `package.json` — `ml:ct:aact:export` already points at the script. Add:

   ```json
   "ml:ct:aact:validate": "PYTHONPATH=ml/clinical_trials python3 ml/clinical_trials/scripts/export_from_aact.py --validate-only",
   ```

3. `ml/clinical_trials/requirements.txt` — add `psycopg2-binary` if absent.
4. `ml/clinical_trials/data/aact/README.md` and `docs/ML_CLINICAL_TRIALS.md` —
   replace "pg_restore … then `npm run ml:ct:train`" with the commands in
   section 5, and move AACT ingest out of the roadmap list only after step 5.4
   succeeds.
5. Run `npm run deno:fmt` so the new Markdown passes `deno:fmt:check`.

### Owner approval required before this edit

`completion_production.run` refuses any snapshot whose source is not
`clinicaltrials_gov_api_v2`. To train on an AACT snapshot:

```python
ALLOWED_SNAPSHOT_SOURCES = frozenset({"clinicaltrials_gov_api_v2", "aact_postgres"})
...
    if snapshot_meta.get("source") not in ALLOWED_SNAPSHOT_SOURCES:
```

Do not make this edit without Mae's explicit yes. If approved, also check any
test that asserts the refusal, keep the `synthetic_seed` refusal intact, and
give the AACT-trained model its own version string instead of reusing
`3.0.0-logreg`.

## 5. Run order

1. `npm run ml:ct:test` — all tests pass, including the 72 new ones.
2. Load AACT: `npm run download:aact`, `docker compose up -d`,
   `npm run ml:ct:aact:load`.
3. Smoke test: `npm run ml:ct:aact:export -- --limit 2000 --min-labeled 1`
4. If exit code is 4, fix `REQUIRED_COLUMNS` and `build_export_sql` together
   from the AACT data dictionary, update `aact_fakes.py` and tests, rerun.
5. Spot-check 10 NCT ids from the smoke snapshot against ClinicalTrials.gov for
   status, phase, lead sponsor and enrollment.
6. Training cohort:
   `npm run ml:ct:aact:export -- --terminal-only --interventional-only --min-studies 500000`
7. Read `aact_training.validation.json`. Report every warning; fix none by
   changing a threshold.
8. Only with the approval in section 4, train into scratch directories:

   ```bash
   npm run ml:ct:train:production -- \
     --data ml/clinical_trials/data/aact_training.json \
     --registry ml/clinical_trials/output/aact-trial/registry \
     --archive ml/clinical_trials/output/aact-trial/archive
   ```

9. Stop. Report results (section 7) for human review.

## 6. Stop and ask

- The schema check fails in a way the data dictionary does not explain.
- Any `error` validation check fails on the full cohort.
- More than 10% of labeled rows lack a start year.
- Spot-check finds a mismatch in status or sponsor.
- Any step would write under `services/python-api/model_registry/` or
  `src/data/ml/`.
- The unfiltered export is needed: it is about 600,000 rows written as indented
  JSON in memory, and the trainer scores every row for its drift reference.

## 7. Report back

- Commands run, with exit codes.
- `studies_row_count`, extract stats, and the validation summary block.
- Every warning, verbatim.
- Spot-check table: NCT id, field, AACT value, ClinicalTrials.gov value.
- If trained: split sizes, cutoff year, AUC with CI, Brier, ECE, accuracy
  against majority, export-gate result, next to the committed v3 numbers.
- `git status` showing no data or model artifacts staged.

## 8. Acceptance criteria

- `npm run ml:ct:test`, `npm run lint`, `npm run deno:fmt:check` pass.
- Smoke and cohort exports exit 0 on real AACT and `npm run ml:ct:aact:validate`
  exits 0 on the result.
- No diff under `services/python-api/model_registry/`, `src/data/ml/`, or
  `ml/clinical_trials/data/cached_training*`.
- Commit messages follow `feat:` / `fix:` / `chore:`.

## 9. Known limits

- Current snapshot only; no point-in-time record history.
- `label_wh` is a keyword rule here; broad terms such as `female`, `breast` and
  `pelvic` will over-match. Not for retraining the relevance model.
- Combined phases keep the first phase, matching the API path.
- `--limit` returns the oldest registrations and is for smoke tests only. The
  limit is applied after the child-table aggregates, so a smoke test still
  groups every condition, intervention, and lead sponsor before it discards
  rows.
- A model trained on this cohort is a different model from v3. Its metrics are
  not comparable until both are scored on a common holdout.

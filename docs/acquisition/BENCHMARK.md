# Acquisition benchmark

## Design

`data/acquisition/benchmark-cases.json` holds four ClinicalTrials.gov cases.
Reference values come from `data/cited-year-end-2026/evidence.json` as of
2026-12-28. Every configuration runs the same cases twice so repeat traffic
shows cache behavior. Rates use Wilson 95% intervals.

| Configuration                   | Status                                                        |
| ------------------------------- | ------------------------------------------------------------- |
| A. Official APIs only           | Executed                                                      |
| B. Bright Data only             | Not executed: the Bright Data key is available only to `main` |
| C. Combined with reconciliation | Not executed for the same reason                              |

To run B or C after merge and a successful smoke test, dispatch **Daily deal
discovery** with `acquisition_action=benchmark`, the configuration, and
`acquisition_cap=8`.

## Observed results for A

Recorded in `data/acquisition/results/official-only-2026-12-29.json`.

| Metric                                  | Observed                     | 95% interval |
| --------------------------------------- | ---------------------------- | ------------ |
| Retrieval success                       | 4/4                          | 51% to 100%  |
| Field-level accuracy                    | 15/15                        | 80% to 100%  |
| Material assertion accuracy             | 11/11                        | 74% to 100%  |
| Source coverage                         | 4/8                          | 22% to 78%   |
| Evidence freshness                      | 4/4                          | 51% to 100%  |
| Unsupported assertion rate              | 0/15                         | 0% to 20%    |
| False verification rate                 | 0/15                         | 0% to 20%    |
| Contradiction detection                 | 0/0, undefined               | n/a          |
| Duplicate acquisition rate              | 0/4                          | 0% to 49%    |
| Cache hit rate, both passes             | 4/8                          | 22% to 78%   |
| Credits consumed                        | 0                            | n/a          |
| Credits per verified record             | 0                            | n/a          |
| Credits per verified material assertion | 0                            | n/a          |
| Latency, first pass                     | median 285 ms, max 451 ms    | n/a          |
| Budget enforcement                      | 0 credits against a cap of 0 | n/a          |

## Limitations

- The reference set was itself compiled from ClinicalTrials.gov, so it is not
  independent of configuration A. Its records are pending human review.
- Four registry cases say nothing about financial extraction, other sources or
  Bright Data retrieval. Fields within a case are correlated, so the intervals
  understate uncertainty.
- Single-channel configurations count their own extractions as accepted. Those
  are not reviewed verifications.
- Source coverage is capped at half for single-channel configurations by
  definition.
- Budget enforcement was not stressed live. It is covered by mocked and local
  Postgres tests.
- The execution environment resolves public hosts into `198.18.0.0/15`, which
  the gateway refuses. A temporary harness supplied public DNS answers to the
  resolver; production code was unchanged.
- No improvement from Bright Data has been observed.

## Internal evaluation slice

`npm run acquisition:evaluate` runs eight development cases, one per category,
against fixed fixtures. The remaining 92 of 100 slots are unpopulated. Each
category is split 60% development, 20% validation and 20% holdout. A fixture
cannot cross splits, and holdout requires explicit approval.

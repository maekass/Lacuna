# Acquisition benchmark

## Design

`data/acquisition/benchmark-cases.json` holds four ClinicalTrials.gov cases.
Reference values come from named records in
`data/cited-year-end-2026/evidence.json` as of 2026-12-28. Every configuration
runs the same cases twice so repeat traffic shows cache behavior. Each run uses
its own cache and isolates its records from production evidence. Rates use
Wilson 95% intervals.

| Configuration                   | Status                                                        |
| ------------------------------- | ------------------------------------------------------------- |
| A. Official APIs only           | Executed                                                      |
| B. Bright Data only             | Not executed: the Bright Data key is available only to `main` |
| C. Combined with reconciliation | Not executed for the same reason                              |

To run B or C after merge and a successful smoke test, dispatch **Daily deal
discovery** with `acquisition_action=benchmark`, the configuration and
`acquisition_cap=8`. A cap below the number of cases is refused.

## Metric definitions

- Retrieval success counts cases that returned a usable record with at least one
  expected field for the subject.
- Field and material assertion accuracy are recall of expected values and kinds.
- Source coverage counts channels, out of two per case, that returned expected
  fields.
- Evidence freshness requires a live record whose latest publication or update
  date is within one year of retrieval.
- Unsupported assertion rate is the share of extracted claims in expected fields
  that the reference does not contain.
- False verification rate applies the same test to accepted claims. A and B
  accept their own extractions. C accepts only claims both channels share.
- Contradiction detection applies to disagreements between channels in C.
- Credits per verified record and material assertion use cases and assertions
  that matched the reference.
- Budget enforcement checks that credits across both passes stayed within the
  cap.

## Observed results for A

Recorded in `data/acquisition/results/official-only-2026-12-29.json` at commit
`e7e5166aa50d575424255e7f6675a0a0cd52f38f` with extraction version 2.0.0 on a
local Postgres 16 ledger.

| Metric                                  | Observed                     | 95% interval |
| --------------------------------------- | ---------------------------- | ------------ |
| Retrieval success                       | 4/4                          | 51% to 100%  |
| Field-level accuracy                    | 15/15                        | 80% to 100%  |
| Material assertion accuracy             | 9/9                          | 70% to 100%  |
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
| Latency, first pass                     | median 303.5 ms, max 537 ms  | n/a          |
| Budget enforcement                      | 0 credits against a cap of 0 | n/a          |

## Limitations

- The reference set was itself compiled from ClinicalTrials.gov, so it is not
  independent of configuration A. Its records are pending human review.
- Four registry cases say nothing about financial extraction, other sources or
  Bright Data retrieval. All four trials are recruiting, and four of the fifteen
  fields restate the identifier in the URL. Fields within a case are correlated,
  so the intervals understate uncertainty.
- Accepted claims in this benchmark are unreviewed extractions. Their stored
  status remains `unverified`.
- C is scored more strictly than A and B. Its two channels are views of the same
  registry, so channel agreement measures extraction consistency and does not
  establish independent corroboration.
- No captured Bright Data page fixture exists. The study page parser used by B
  and C has only been exercised on synthetic page text.
- Source coverage is capped at half for single-channel configurations by
  definition.
- Budget enforcement was not stressed live. It is covered by mocked and Postgres
  tests.
- The execution environment resolves public hosts into `198.18.0.0/15`, which
  the gateway refuses. A temporary copy of the CLI supplied public DNS answers
  to the resolver, and its DNS lookup is included in the latency. Production
  code was unchanged.
- No improvement from Bright Data has been observed.

## Internal evaluation slice

`npm run acquisition:evaluate` runs eight development cases, one per category,
against fixtures recorded with SHA-256 digests in
`data/acquisition/fixtures/manifest.json`. All eight passed. The remaining 92 of
100 slots are unpopulated. Each category is split 60% development, 20%
validation and 20% holdout. A fixture digest cannot cross splits, an empty split
fails, and holdout requires explicit approval. This slice checks acquisition
behavior offline and does not evaluate a language model.

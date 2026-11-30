# Public dataset census

The public homepage, the global honesty line, and `GET /api/dataset/summary`
read one census: `buildPublicDatasetCensus` in
`src/lib/data/publicDatasetCensus.ts`. Counts are row counts from the dataset
object just loaded. They are not typed into the interface.

## What a row is

| Term                           | Rule                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deal, acquisition, transaction | One row in `acquisitions[]`. Those words are the same row in this file.                                                                                                   |
| Verified                       | The row was promoted into `dataset.verified.json` and carries a public `source`. The file has no unverified transaction rows, so the verified count equals the row count. |
| Catalog company                | One row in `companies[]`: a target or another tracked entity. Not a buyer.                                                                                                |
| Acquirer                       | One row in `acquirers[]`. Not added to the company count. A shared display name is not a merge.                                                                           |
| Medicine & biotech deal        | The target passes `isMedBiotechRelevantCompany`.                                                                                                                          |
| Consumer health deal           | The target is in the catalog and is not in the medicine-and-biotech scope.                                                                                                |
| Unassigned deal                | The `targetId` is not in `companies[]`.                                                                                                                                   |

Dedup: counts are row counts. Identity is the row id. A shared display name is
not a merge, and acquirer ids are not merged with company ids.

## Missing, zero, and unavailable

- No `dealValue` means the number is omitted. It is not stored or displayed as
  zero.
- `dealValue: 0` is a recorded zero.
- On a deal page, a stored number is a recorded amount. The value note says
  whether it was officially disclosed. A milestone mentioned only in the value
  note is not treated as a missing earnout.
- Staging and review-queue counts are outside this file. When that queue is not
  connected, the public UI says unavailable. It does not show zero.
- `provenance.lastUpdated` and `provenance.datasetVersion` are shown when
  present. A blank value is "not recorded." The deploy time and today's date are
  not used.
- A caller that passes a fixture sets `isSampleData`. The public line then
  starts with "Sample data." The curated file does not.

## Scope on the homepage

`getRequestDatasetSnapshot` builds one census for the header and the page.
`formatCuratedDatasetLine` is the full file. `formatWorkspacePopulationLine`
names a workspace, the curated total, and the other workspace. Those counts are
not added together.

## Removed homepage comparison

The homepage previously compared mean `lastKnownValuation` for Precision
Medicine and Pelvic Health and rendered the gap as a multiple (about 72× on the
current file, n=6 vs n=2). Those ledger rows mix enterprise value, fully diluted
value, upfront cash, approximate prices, and stated prices, in USD millions,
across different observation dates. Contingent consideration is not on a shared
basis. That multiple is not shown.

Restoring a comparison needs a recorded value basis, currency, and observation
date on every included row, a stated rule for contingent consideration, and
sample sizes next to the mean or median. Until then it stays off the homepage.
`getValuationDisparity` remains in the repo and is not a public claim.

## Sector record count

The homepage may name the sector with the most verified deals whose announcement
year falls in a window ending in the file's update year. The sentence names the
population it counted. It is a record count, not a rate, and it does not say
"velocity." The window length is the previous product choice, pinned to the file
date. Changing that length is a product decision.

## Pilot limits

- This is a curated file, not a market census. Omitted transactions are not
  estimated.
- Public-source text can name people. The file is not a patient registry.
  Genomics tools can store identifiable records when an operator turns that mode
  on. The public demo is written for de-identified summaries. Revised wording is
  not a HIPAA or GDPR assessment.
- SEC filing ingest is not part of the static demo. The public status says it is
  not running. It does not say the feed is healthy, and it does not print setup
  steps.
- The homepage example is one sourced row (`FEATURED_DEAL_ID`). It is not a
  typical deal. A keyed trial citation does not mean the trial caused the
  acquisition.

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

Dedup: counts are row counts. Duplicate ids are reported on the census and are
not collapsed. Each `targetId` is expected on one deal.

## Missing, zero, and unavailable

- No `dealValue` means the number is omitted. It is not stored or displayed as
  zero.
- `dealValue: 0` is a recorded zero.
- A stored number is a recorded amount. It is not labeled an official
  disclosure. Notes that say "estimate" or "not officially disclosed" stay
  estimates. A milestone mentioned only in the value note is not treated as a
  missing earnout, and it is not folded into a separate earnout field.
- `dataMode: "static"` is the committed file. `dataMode: "db"` is the database
  copy and can differ from that file. A caller that omits the mode is labeled
  unspecified, not as the file.
- Staging and review-queue counts are outside this file. When that queue is not
  connected, the public UI says unavailable. It does not show zero.
- `provenance.lastUpdated` is the substantive file date. The deploy time and
  today's date are not used. A value that is not `YYYY-MM-DD` is unavailable.
- `provenance.datasetVersion` is shown when present. An empty version is
  unavailable.

## Scope on the homepage

The homepage states the full file and the two target scopes in the same note.
The Deals workspace uses the medicine-and-biotech subset. The consumer workspace
uses the complement. Those pages keep their own scope banners. The global bar
stays on the full file so the two numbers are not unlabeled copies of each
other.

`source` is `curated_verified_file`. There is no sample or fallback catalog
behind this census. `dataMode` records whether the caller loaded the static file
or the database. It does not change the counts.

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

The homepage may name the medicine-and-biotech sector with the most acquisitions
whose `announcedDate` falls in a window. The window starts on 1 January four
years before the file's update year and ends on `provenance.lastUpdated`. The
sentence is a record count, not a rate, and it does not say "velocity." The
four-year length is the previous window, now pinned to the file date so it does
not move on 1 January. Changing that length is a product decision.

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

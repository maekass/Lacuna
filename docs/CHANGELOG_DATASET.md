# Dataset changelog

Human-readable notes when verified acquisitions are promoted from staging.

## Current snapshot baseline

Compared against `src/data/computed-dataset-summary.json`:

| Field           | Baseline value |
| --------------- | -------------- |
| Verified deals  | 80             |
| Last updated    | 2026-12-28     |
| Dataset version | v13            |

2026-12-28 — v13. Opened CooperSurgical releases, filings, and independent trade
pages were used to promote six in-frame deals. AOA Dx Follow the Exits stays a
2000–2024 coverage frame, not a deal list. No founding year was filled.

Corrected `deal3` from an unsourced Ro/Nurx acquisition to the Thirty Madison
and Nurx merger announced 2022-02-09. The stored $300M figure was removed: the
opened release uses $300M as expected 2022 revenue, and Healthcare IT News says
the all-stock terms were not disclosed. Added `acquirer-thirtymadison`.

`deal12` `closedDate` was removed. The Cooper FY2023 10-K records a $45.0M
termination fee paid 2023-08-09. The row stores the 10-K asset-purchase
consideration of $875.0M; the agreement did not close.

`deal23` headquarters corrected from Redwood City, CA to Austin, TX. The Hologic
FY2020 10-K completion date is 2020-08-23, two days before the stored
announcement date, so `closedDate` was removed. The lifecycle records completion
on the announcement date 2020-08-25, the same treatment used when a filing close
precedes the announcement. `dealValue` stays 80, the cash figure on the opened
announcement coverage. The 10-K purchase price of $161.3 million is recorded in
the value note only.

`deal57` `dealValue` corrected from 190 to 131.6, the Sep 30, 2021 10-Q
accounting purchase price. The announcement and close pages say financial
details were not disclosed.

`deal58` `dealValue` 534 was removed. Fresenius states up to €500 million
including earn-outs for the whole Eugin Group. Fertility Bridge says IVI RMA
declined to break out North American terms. `announcedDate` corrected from
2023-11-01 to 2023-11-08.

Added `deal75`–`deal80` and catalog rows `c164`–`c169`:

- `deal75` CooperSurgical / EndoSee, announced and completed 2014-10-08,
  approximately $44 million.
- `deal76` CooperSurgical / Reprogenetics, announced 2015-08-10, approximately
  $46.5 million. No `closedDate`.
- `deal77` CooperSurgical / Research Instruments, announced and completed
  2015-12-17, approximately $51 million.
- `deal78` CooperSurgical / Genesis Genetics, announced 2016-04-04,
  approximately $60 million. No `closedDate`: the 10-Q completion date is before
  the announcement.
- `deal79` CooperSurgical / Wallace IVF segment of Smiths Medical, announced
  2016-11-06, closed 2016-11-07, approximately $168 million. No USD conversion
  of the Smiths sterling figure. Headquarters omitted.
- `deal80` CooperSurgical / Cook Medical select obstetrics, Doppler, and
  gynecology surgery assets, announced and closed 2023-11-01, $300 million.
  Distinct from terminated `deal12`. Headquarters omitted.

Citation backfill attached opened URLs on `deal45`, `deal53`, `deal57`,
`deal58`, and `deal59`. `deal5` and `deal6` were left unchanged.

Catalog: companies 163 → 169; acquirers 46 → 47; deals 74 → 80. Women's-health
completed disclosed total is $21.9B. 2000–2024 AOA Dx frame: 64/272. The six new
deals are inside that frame. Out-of-frame deals remain the 2025–2026 rows.

2026-12-22 — v12. FutureFemHealth and other recent public reports were used only
to discover candidates. Each promoted row was checked against opened primary
filings or company releases plus an independent secondary source. Newsletter
pages are not stored as deal citations.

Added `deal62`–`deal74` and catalog rows `c153`–`c163`. Updated `c3` Elvie,
`c104` Gameto, and `c131` Willow. New acquirers: Sun Pharma, Ferring
Pharmaceuticals, Cinven, Flo Health, Ennogen Healthcare International, The
Quality Group, Therabody, Willow. Willow remains catalog company `c131` and is
`acquirer-willow` on `deal69`, `deal70`, and `deal72`.

- `deal62` Sun Pharma / Organon, announced 2026-04-26, closed 2026-12-11,
  enterprise value US$11.75 billion. Scope `adjacency`: the EV covers Women's
  Health and General Medicines, including biosimilars, and is not allocated by
  line. Organon remains `acquirer-organon` for its earlier catalog deals.
- `deal63` Ferring / Gameto, announced 2026-10-27, pending. No `dealValue`: the
  companies disclosed only an up-to $1.3825 billion ceiling.
- `deal64` Cinven / Theramex, announced 2026-11-03, pending. Terms undisclosed.
  An unofficial euro figure was not stored.
- `deal65` Gedeon Richter / Mayne Pharma, announced 2026-11-16, pending. Equity
  value AUD 604 million. No USD conversion stored. Scope `adjacency` because
  Mayne's disclosed business includes women's health, dermatology and contract
  manufacturing. Mayne remains `acquirer-maynepharma` for `deal38`.
- `deal66` Labcorp / Myriad prenatal health testing business, announced
  2026-10-20, pending, $210 million cash plus inventory. Carve-out row `c156`.
- `deal67` Hologic / Reveal Genomics, announced 2026-10-19, pending. Terms
  undisclosed.
- `deal68` Flo Health / Elektra Health, announced 2026-12-03 and completed as of
  that reporting date. Terms undisclosed. No `closedDate`: Healthcare Dive
  reported an October 2026 close without a calendar day.
- `deal69` and `deal70` Willow / Swehl and Momtech, announced and closed
  2026-10-27. Terms undisclosed. Primary citation is Willow's Business Wire
  release as syndicated on Yahoo Finance; WWD and MedCity News corroborate.
- `deal71` Ennogen / Ovestin European commercialisation rights, announced
  2026-11-02, closed 2026-11-03. EUR 197 million plus inventory. No USD
  conversion stored. Carve-out row `c161`.
- `deal72` Willow / Elvie, announced and closed 2025-03-28. Terms undisclosed.
  The catalog had still listed Elvie as private.
- `deal73` The Quality Group / Lemme, announced 2026-12-15, pending. Terms
  undisclosed. A reported $1 billion figure was not stored as `dealValue`.
- `deal74` Therabody / Embr Labs thermal technology, announced and completed
  2026-11-18. IP carve-out row `c163`. Terms undisclosed.

Founding years for new rows stay blank, with open ledger rows. Companies 152 →
163; acquirers 38 → 46; deals 61 → 74. Women's-health completed disclosed total
stays $22.1B because the new priced rows are pending, adjacency, or non-USD.
Completed women's-health deals in that filter are 49, including `deal68`, which
has no stored price. AOA Dx 2000–2024 coverage stays 58/272: the new deals are
outside that frame.

Left out after review: reported Lemme price, Oura/Counsel, Essity consumer
brands, clinic roll-ups, the earlier Hologic take-private, Fertifa/Tuune, EMD
Serono/PostEra, and Ivy/Kindbody clinic deals. Those lacked a dual-attested
women's-health acquisition row, an official price, or both.

2026-12-14 — citation locators on 22 existing deals. No new deals and no
announced-date edits. Each URL below was opened and names the buyer and the
target. SEC archive URLs are also in
`staging/source-backfill/manual-verified.json`. deal3 (Ro/Nurx), deal5
(Teladoc/Maven), and deal6 (Teladoc/Kindbody) are unchanged: no page was found.
Press URLs that returned a bot block (Business Wire, PR Newswire, Medtronic,
MassDevice, AuntMinnie, Astellas, Axios, Hims & Hers IR, Sumitomo close) were
not added.

Pages whose printed date disagrees with `announcedDate` were still attached, and
the date was left as stored: deal8 Endomag (page 2024-04-29, stored 2024-05-20),
deal9 Gynesonics (page 2024-10-14, stored 2024-09-15), deal22 Flatiron agreement
(page 2018-02-15, stored 2018-01-08), deal34 Myovant (page 2022-10-23, stored
2022-10-24), deal46 SuperSonic 8-K (filed 2019-08-30, stored announcement
2019-06-21).

2026-10-19 — v11. Added `deal61` Labcorp / BioReference Health select assets
(announced **2024-03-28**; Asset Purchase Agreement dated 2024-03-27; closed
**2024-09-16**; `dealValue` 237.5, cash) on new catalog row `c152`. Scope:
clinical diagnostics and reproductive and women's health testing outside New
York and New Jersey; oncology, urology and NY/NJ excluded. Primary: OPKO 8-K
Item 1.01
https://www.sec.gov/Archives/edgar/data/944809/000143774924009695/opk20240311_8k.htm
and Item 2.01
https://www.sec.gov/Archives/edgar/data/944809/000143774924029310/opk20240903_8k.htm.
Acquirer releases:
https://ir.labcorp.com/news-releases/news-release-details/labcorp-announces-acquisition-select-assets-bioreference-healths
and
https://ir.labcorp.com/news-releases/news-release-details/labcorp-completes-acquisition-select-assets-bioreference-healths.
Independent: MedTech Dive
https://www.medtechdive.com/news/labcorp-buys-bioreference-reproductive-women-health-assets/711713/.

Modeling: asset carve-outs are separate catalog rows named for the business
sold, with the seller's HQ (precedents c34, c54, c67). `c152` is the 2024
bundle; `c151` is renamed to the 2026 bundle (`deal60`). Every target keeps one
deal. `deal61` is annotated `scope: adjacency` because its price is not
allocated between general clinical diagnostics and women's health, the same rule
used for `deal60`, so the WH-only total stays $22.1B. Companies 151 → 152;
missing founded years 48 → 49 (open `c152` ledger row).
`observedCatalogComposition` now counts acquired companies rather than deals (a
guard; no number changes under one-deal-per-target). Follow-ups from the PR #287
review: asset-scoped names, a `pending_regulatory` transition on `deal60`, and
`c151.hq` re-sourced to explicit headquarters statements. Coverage uses the #289
2000–2024 AOA Dx frame: 58/272 (deal61 is in frame; deal50, deal18 and deal60
are not).

2026-10-17 — v10. Added `deal60` Labcorp / BioReference Health select assets
(announced 2026-10-15; Asset Purchase Agreement dated 2026-10-14) and target
company `c151`. Primary: OPKO Health 8-K Item 1.01
https://www.sec.gov/Archives/edgar/data/944809/000119312526422877/opk-20261014.htm.
Acquirer release:
https://ir.labcorp.com/news-releases/news-release-details/labcorp-enters-agreement-opko-health-acquire-select-assets.
Independent: CLP Magazine
https://clpmag.com/lab-management/company-news/labcorp-acquires-bioreference-health-assets-4kscore-test/.
`dealValue` 722 is cash at closing, subject to a revenue-based adjustment;
earnout up to $150M on 4Kscore revenue. Pending HSR clearance (outside date
2027-04-14), so no `closedDate`. Annotated `scope: adjacency` (mixed clinical,
women's health, urology, corrections and prostate-test carve-out), so it is
excluded from women's-health-only totals and, while pending, from
completed-lifecycle totals. Founding year left blank with an open ledger row.

2026-09-20 — Teladoc/Livongo (`deal1`) announcement corrected to 2020-08-05
(Teladoc 8-K + IR). Close stays 2020-10-30. Hologic/Biotheranostics (`deal7`)
acquisition `source` now includes the 8-K so dual-source is not inferred from
`preDealValuationSource`. Appended 19 identity-checked SEC accession URLs from
source backfill. Portfolio `Diagnostic` renamed to `Diagnostic (portfolio)`. No
new deals.

2026-09-05 — pre-deal valuation as-of backfill: impossible mark dates reset to
the announced year, year-only sources forced to `YYYY-01-01` +
`preDealValuationDatePrecision: "year"`, and rounding-grid annotations where the
cited mark is a round $100M increment. No new deals.

Live count comes from `dataset.verified.json` → `provenance.lastUpdated`.

2026-09-20 — citation and taxonomy repair (no new deals): 19 identity-checked
SEC accession URLs appended from `staging/source-backfill`; Teladoc/Livongo
announcement date corrected to 2020-08-05; Hologic/Biotheranostics 8-K added to
the deal source; portfolio sector `Diagnostic` renamed `Diagnostic (portfolio)`
so it is not merged with acquired Diagnostics.

## Hub strip

`getDatasetChangelog()` in `src/lib/data/getDatasetChangelog.ts` diffs current
JSON vs computed snapshot. Hub and Methods use `DatasetCoverageFootnote` to show
**N verified · M staging candidates** (M from `GET /api/deals/pending/metrics`).
When deals are added and `npm run compute:all` has not yet refreshed the
snapshot, hub shows **"+N verified deals since …"**.

## After promoting new deals

1. Run `npm run compute:all` to refresh headline stats and snapshot.
2. Update this file with date, deal IDs, and primary sources.
3. Optional PR template snippet:

```markdown
## Dataset

- [ ] `npm run validate:dataset` passes
- [ ] `docs/CHANGELOG_DATASET.md` updated if acquisitions changed
- [ ] Promotion checklist completed for each new deal (dual-source gates)
```

## Candidate vs verified

| Layer    | Location                | Visible in charts?                   |
| -------- | ----------------------- | ------------------------------------ |
| Verified | `dataset.verified.json` | Yes                                  |
| Staging  | Postgres `lacuna_deals` | No — review queue on `/deals#review` |

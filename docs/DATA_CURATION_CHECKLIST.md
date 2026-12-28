# Data curation checklist

Use this before merging any row into `src/data/dataset.verified.json` or
`src/data/evidence.verified.json`. Staging candidates live in
`staging/deals_candidates.csv` (copy from
`staging/deals_candidates.template.csv`). **Never auto-merge** from SEC scans or
CSV imports.

**Step-by-step workflow:** [NEW_DEAL_WORKFLOW.md](./NEW_DEAL_WORKFLOW.md)
(discover → review → JSON merge → `compute:all` → commit).

## JSON schema — required fields

### `provenance`

| Field         | Required    | Rule                                             |
| ------------- | ----------- | ------------------------------------------------ |
| `lastUpdated` | Yes         | ISO date `YYYY-MM-DD`; bump on every release     |
| `purpose`     | Yes         | Educational scope statement                      |
| `disclaimer`  | Yes         | Independent verification warning                 |
| `sources[]`   | Yes         | Global source categories (SEC, press, etc.)      |
| `notes[]`     | Recommended | Effective n, boundary cases, methodology caveats |

### `companies[]`

| Field           | Required | Rule                                                                                                                                                                                       |
| --------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`            | Yes      | Stable slug (`c1`, `c23`); never reuse after publish                                                                                                                                       |
| `name`          | Yes      | Legal or brand name at time of curation                                                                                                                                                    |
| `sector`        | Yes      | One of: Fertility, Mental Health, General Wellness, Wearables, Pelvic Health                                                                                                               |
| `stage`         | Yes      | Verifiable label (funding round, acquired, public)                                                                                                                                         |
| `founded`       | No       | Omit when unknown. Add an integer year only with an accepted row in `src/data/foundingYearReview.json`. Do not infer it. See [FOUNDING_YEAR_PROVENANCE.md](./FOUNDING_YEAR_PROVENANCE.md). |
| `hq`            | Yes      | City, region/country                                                                                                                                                                       |
| `description`   | Yes      | One sentence from website or filing                                                                                                                                                        |
| `sources[]`     | Yes      | **≥2 URLs or citations** per company                                                                                                                                                       |
| Economic values | N/A      | Do not add `lastKnownValuation`, `valuationSource`, or `totalFunding` here; add a ledger record instead                                                                                    |

### `evidence.verified.json` economic records

`evidence.verified.json` is the canonical static source for current funding and
valuation fields. A **value** correction adds a new record with `supersedesId`;
do not overwrite or delete the earlier row's number. Filling a null vintage,
`valueBasis`, or `sourceUrl` on an unchanged value updates that same row.

`publicAsOfDate` is the first day the figure is known to have been public. When
the citation only names a month or year, store the last calendar day of that
window (`effectiveDate` is the first day). A month may be sharpened to a day
only when that day is already written in the company's `sources[]` or in the
matching deal's `source` / `dealValueNote`. Do not copy
`acquisitions.announcedDate` onto the ledger. `publicAsOfDate: null` means the
value may appear in the current descriptive catalog but is **not** eligible for
a dated replay. Keep null for an unquoted FX conversion and for a figure no
company source states (`valueBasis` `unquoted_fx` or `unstated_conflict`).

A `totalFunding` citation that does not state the total (`locator_only`) cannot
keep a `publicAsOfDate`. An acquisition filing's date is not a funding vintage
unless that filing states the funding total. When no company source states the
stored total — including when the only nearby number is deal consideration, a
milestone, or trailing revenue — set `valueBasis` to `unstated_conflict` and
leave the vintage null. Do not overwrite the stored dollars; append a new row
with `supersedesId` only when the number itself changes.

`valueBasis` is required. It records whether the number is a stated point, an
approximation, the high end of a range, a floor (`at_least`), a ceiling
(`up_to`), upfront cash, a fully diluted total, enterprise value, equity value,
a partial stake, or a sum of cited rounds. The citation has to state the figure
those labels describe. `npm run validate:dataset` checks the static ledger
against those rules.

The basis also decides whether a figure may divide a deal value (exit/funding
multiples, last-known-valuation premiums). Only `stated`, `approximate`,
`sum_of_cited_rounds`, `fully_diluted`, `equity_value`, and `enterprise_value`
are admitted (`RATIO_DENOMINATOR_BASES` in `src/lib/data/evidenceLedger.ts`).
Bounds, partial figures, unquoted FX, unstated totals, `locator_only`, a missing
basis, and contested or retracted rows stay displayable but are excluded as
`funding_basis_inadmissible` / `valuation_basis_inadmissible`. Upgrading a basis
therefore changes published ratios: run `npm run compute:all` after the edit.

```json
{
  "id": "c136:totalFunding:v1",
  "companyId": "c136",
  "field": "totalFunding",
  "value": 85,
  "unit": "USD_M",
  "valueBasis": "stated",
  "sourceCitation": "Company Series B press release, $85M (Mar 12, 2024)",
  "sourceUrl": "https://example.com/series-b",
  "effectiveDate": "2024-03-12",
  "publicAsOfDate": "2024-03-12",
  "datePrecision": "day",
  "verificationStatus": "verified",
  "recordedAt": "2026-09-25"
}
```

### `acquirers[]`

| Field          | Required | Rule                             |
| -------------- | -------- | -------------------------------- |
| `id`           | Yes      | Stable slug (`acquirer-teladoc`) |
| `name`         | Yes      |                                  |
| `ticker`       | Optional | For SEC scans                    |
| `sector`, `hq` | Yes      |                                  |

Corporate buyers that are also portfolio companies (e.g. Ro) may appear as
`companies.id` on `acquisitions.acquirerId`. Document in `dealValueNote` or
provenance `notes[]`.

### `acquisitions[]`

| Field                        | Required                | Rule                                                                      |
| ---------------------------- | ----------------------- | ------------------------------------------------------------------------- |
| `id`                         | Yes                     | Stable slug (`deal7`)                                                     |
| `targetId`, `acquirerId`     | Yes                     | Must resolve to `companies` or `acquirers`                                |
| `targetName`, `acquirerName` | Yes                     | Denormalized for export/display                                           |
| `announcedDate`              | Yes                     | ISO date; match primary source                                            |
| `closedDate`                 | Optional                | Omit if unknown                                                           |
| `dealType`                   | Yes                     | `Acquisition` \| `Strategic Investment` \| `Partnership`                  |
| `source`                     | Yes                     | Best single citation (filing > PR > press)                                |
| `strategicRationale`         | Yes                     | One sentence from primary source language — not an LLM summary of the 8-K |
| `dealValue`                  | Optional                | **Only if disclosed** in A/B source                                       |
| `dealValueNote`              | If no value or estimate | Required when `dealValue` omitted or estimated                            |

## Evidence grades (internal)

| Grade | Source                           | Merge rule                        |
| ----- | -------------------------------- | --------------------------------- |
| A     | SEC 8-K / DEFM14A / 10-K note    | Price OK if in filing             |
| B     | Acquirer or target press release | Cross-check date with A or C      |
| C     | Tier-1 trade press               | Estimates need `dealValueNote`    |
| D     | Crunchbase / aggregator          | Discovery only; never sole source |
| E     | Social / unnamed                 | Reject                            |

**Dual-attestation:** primary + secondary URL before `status=approved` in
staging CSV.

## Pre-merge checklist

- [ ] Parties and `announcedDate` match primary source
- [ ] `targetId` exists; create company row first if needed
- [ ] `acquirerId` resolves; add acquirer row or document corporate buyer
- [ ] `dealValue` omitted OR cited with `dealValueNote`
- [ ] `sources[]` on new company rows have ≥2 entries
- [ ] Inclusion boundary documented (women's health or noted exception)
- [ ] Run `npm run validate:dataset` (0 errors)
- [ ] Run `npm run compute:all` and commit updated `computed-*.json`
- [ ] Run `npm test`
- [ ] Bump `provenance.lastUpdated`

## CLI

```bash
npm run validate:dataset          # FK checks, dual-source warnings, disclosure stats
npm run compute:all               # refresh all quantitative artifacts after merge
npm run verify:computed           # CI check — artifacts match dataset
npm run sec:scan                  # SEC 8-K candidates → staging/sec_candidates.csv
cp staging/deals_candidates.template.csv staging/deals_candidates.csv
```

Generated staging CSVs are gitignored; templates and this checklist are tracked.

## VC portfolio overlays (not `acquirers[]`)

Curated VC portfolio company names live in `src/data/verifiedData.ts` as
**thematic overlays** for network highlighting, similarity centroids, and pitch
brief fit signals. They are **not** M&A acquirers and do not belong in
`dataset.verified.json` unless the firm itself is a verified deal party.

| Overlay            | Source URL                                                     | Constant              |
| ------------------ | -------------------------------------------------------------- | --------------------- |
| Foreground Capital | https://rhcapital.vc/portfolio/ (RH Capital Funds I & II)      | `foregroundPortfolio` |
| Amboy Street VC    | https://www.amboystreet.vc/portfolio                           | `amboyPortfolio`      |
| Portfolia          | Fund portfolio listing (as of 5/31/26); no public URL recorded | `fundPortfolio`       |

Rules:

- Company names are copied from the VC's public portfolio page with
  `portfolioUrl` on the integration object (`VcPortfolioOverlay`).
- Most portfolio names will **not** appear in the verified M&A dataset — UI must
  warn when centroid overlap is thin (see `CompanySimilarity`).
- Do not add portfolio companies to `companies[]` without the standard
  dual-source evidence checklist above.

## Sidecars

These files sit beside `dataset.verified.json`. Leave the verified file's
contents alone when you add to them.

- `src/data/citations.sidecar.json` holds public https URLs. Store the exact
  citation text when a URL resolves an existing citation. A field URL needs the
  stored value it was checked against, and that page must state the value. A
  homepage supports only `name` and `description`. Use `discrepancies` when a
  source disagrees and `unresolved` when no public source confirms the row.
- `src/data/postCloseLedger.json` holds `integration`, `product_continuity`, and
  `later_financing` events after close. Each needs a date and a public source.
- `src/data/regulatoryKeyCandidates.json` holds NCT and CPT proposals. A dossier
  shows one only after a reviewer sets `reviewStatus` to `approved` and fills
  `reviewer` and `reviewedOn`.
- `src/data/coverageGapFrames.ts` holds cited WOW Health, AOA Dx, and PitchBook
  counts and candidates for review. Store aggregate WOW Health counts only. A
  candidate enters the dataset only through the review console.

# Data boundaries

Honest rules for what may enter **verified** data vs **staging** vs **enrichment
only**. Pair with [DATA_CURATION_CHECKLIST.md](./DATA_CURATION_CHECKLIST.md) and
[NEW_DEAL_WORKFLOW.md](./NEW_DEAL_WORKFLOW.md).

---

## Three tiers

| Tier                     | Storage                           | Grows `acquisitions[]`?  |
| ------------------------ | --------------------------------- | ------------------------ |
| **Verified**             | `src/data/dataset.verified.json`  | Yes — human promote only |
| **Staging candidates**   | `lacuna_deals`, CSV import        | No — review queue        |
| **Context / enrichment** | APIs, side panels, export folders | **Never**                |

---

## Deferred capabilities (allowed patterns)

### Unbounded web crawl

- **Forbidden:** Spider the open web into deals or verified JSON.
- **Allowed:** Bounded SEC cron/EFTS (WH filter, rate caps), manual CSV, named
  public record connectors documented in
  [PUBLIC_RECORDS_INGEST.md](./PUBLIC_RECORDS_INGEST.md).

### Auto-promote on LLM classification alone

- **Forbidden:** Merge because a model classified “M&A” or “women’s health.”
- **Forbidden:** Replace `strategicRationale` with an LLM summary of the 8-K.
  That field is curated copy from primary source language and lands in
  `dataset.verified.json` as written.
- **Allowed:** LLM for triage and other field suggestions. Human submits
  promotion form; `LACUNA_AUTO_PROMOTE` only after explicit `approved` +
  checklist.

### NIH / PubMed as deal discovery

- **Forbidden:** Create acquisition rows from grants or papers.
- **Allowed:** Company/research enrichment (grants, literature, name-search
  trials) with disclaimer: _not M&A evidence_.
- **Forbidden on `/deals/[id]`:** Live ClinicalTrials.gov / openFDA / CMS search
  by company name. Those APIs are enrichment. Show them on a deal dossier only
  when a reviewer has keyed the row to `targetId` with a public NCT or CPT
  citation (`keyedRegulatoryCitationsForTarget`).

### ClinicalTrials / FDA / CMS on deal pages

- **Forbidden:** Hydrate `/deals/[id]` from `/api/enrichment/company`,
  `/api/clinical-trials`, `/api/evidence/clinical-trials`, or
  `/api/evidence/fda` using the target or acquirer name.
- **Allowed later:** A curated `KeyedRegulatoryCitation` with `targetId` + NCT
  (`clinicaltrials.gov/study/NCT…`) or CPT/HCPCS (`cms.gov` / `*.cms.gov`).
  Until that catalog has rows, the dossier omits the panel.

### Crunchbase as universe expansion

- **Forbidden:** Bulk Crunchbase → verified `companies[]` / `acquisitions[]`
  without SEC or press dual attestation.
- **Allowed:** Grade D discovery queue; optional `crunchbaseUrl` /
  `totalFunding` with `sources[]` after curation
  ([evidence grade D](./DATA_CURATION_CHECKLIST.md)).

### Form D → verified M&A merge

- **Forbidden:** Promote `lacuna_funding_events` into `acquisitions[]`.
- **Allowed:** Separate Funding tab in Review Console; read-only cross-link on
  verified company pages (“SEC Form D · funding, not acquisition”).

---

## Promotion gate

Only **`lacuna_deals`** rows (or human-approved CSV) with dual-attested sources
and passing `promotionChecklist` may merge into `dataset.verified.json`.

```text
New data source?
├─ M&A announcement (8-K, PR)?     → lacuna_deals → review → promote
├─ Form D / funding?               → lacuna_funding_events only
├─ Grant / trial / paper?          → enrichment on existing entity
├─ Crunchbase / aggregator?        → discovery queue OR link field only
└─ Unbounded crawl?                → out of scope; define bounds first
```

---

## Founding years

Missing `founded` stays missing. Do not infer a year from company age, funding
date, product launch, domain-registration date, or model output. Do not copy
`portfolioInitialInvestment`. A year is added only with an accepted row in
`src/data/foundingYearReview.json`. Rules and the current backlog:
[FOUNDING_YEAR_PROVENANCE.md](./FOUNDING_YEAR_PROVENANCE.md).

The catalog is not a company-year panel. Observed non-null years are not an
eight-year window, and companies without a year are excluded from time-to-event
displays rather than imputed.

## Public counts

Homepage, header, and workspace notes read `buildPublicDatasetCensus()` in
`src/lib/data/publicDatasetCensus.ts`, built from the same snapshot that is then
scoped for a workspace.

- **Curated file:** every company and acquisition in `dataset.verified.json`.
  Verified means a human-promoted Tier 1 row. Staging candidates are not added.
- **Company count:** `companies.length` in that population. Identity is the row
  `id`. The same display name on two ids counts twice. Acquirers are not folded
  into the company count.
- **Deal count:** `acquisitions.length`. Repeat transactions stay separate. A
  workspace includes a deal only when its target company is in that workspace.
- **Medicine & biotech and consumer health** partition companies. A workspace
  figure is not added to the curated total, and the two workspace counts are not
  a third total.
- **Version and updated date** come from `provenance` on that same object. A
  missing date is shown as unknown. The page clock is not used as the dataset
  date.

## UI surfaces

| Surface                              | Data tier                                                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `/deals/[id]`                        | Verified M&A + target-keyed citations only                                                                                   |
| `/deals/staging/[dealId]`            | Staging candidate                                                                                                            |
| `/deals#review` M&A tab              | `lacuna_deals`                                                                                                               |
| `/deals#review` Funding tab          | `lacuna_funding_events`                                                                                                      |
| `/research` trial / FDA / CMS panels | Name-search enrichment — not verified M&A                                                                                    |
| `/research#market-context`           | CDC ART, Open Payments, Medicaid drug utilization, Orange Book, MAUDE — context only                                         |
| `/research#sbir-sttr`                | NIH SEED SBIR/STTR parent notices, snapshot December 8, 2026 — application context only                                      |
| `/research#gallup-pivotal`           | Gallup–Pivotal Women’s Health Survey, `cited_survey_2026` — self-reported answers, not clinical prevalence or deal economics |
| `/research` cited / affinity panels  | `cited_*` / `affinity` heuristics — research only                                                                            |
| `/deals#sector-deals`                | Verified acquisitions joined to the target sector. Not a reimbursement estimate.                                             |
| `/intelligence` fit / reimbursement  | Affinity scores — not deal premiums or comps. SA051 evidence card is investigation-only.                                     |
| Company enrichment panels            | Context only — does not increment deal counts                                                                                |

---

## Research and intelligence heuristics

`/research` and `/intelligence` may keep heuristic joins (sector/keyword
affinity, acquirer-fit scores, commercialization readiness, evidence-maturity
scores) when every row is labeled **`cited_*`** or **`affinity`** (or honest
`illustrative_static` / `derived_static` / `illustrative_heuristic` context).

Those scores must **not** feed:

- Deal economics (`DealEconomicsCard`, premiums, disclosed value)
- Valuation peers (`listComparableDeals`)
- Dual-source badges (`buildEvidenceLadder.hasDualSource`)

**Also withheld (not synthetic substitutes):**

- Clinical-trial ML percentages while `trainingSource` is `synthetic_seed`
- TAM penetration / sector-multiple / R&D-cost valuation methods
- Uncalibrated 35% acquisition base rate
- Editorial Rock Health / PitchBook stage medians as deal prices
- Affinity-adjusted “fair value” and bidding-war premiums
- Keyword CPT-presence valuation premiums (`valuation-premium-calculator`) as
  measured reimbursement evidence — those stay `illustrative_heuristic`.
  Source-traceable claims live in `src/lib/reimbursement/` and must pass
  `source_verified → specialist_reviewed → approved` before publish.

Deal dossiers may show analyst-curated HLTH mappings (`curated` only). They must
not run the research pipeline's sector/keyword affinity join, and
research/affinity citation strings never count toward dual-source corroboration.
`preDealValuationSource` (market cap, last round, implied mark) is pre-deal
context only — it does not corroborate that the acquisition occurred.
Burden–capital gap scores stay on `/research` — they do not decorate
deal-workspace valuation matrices or dossier comps. Dollar output on that panel
is the verified-dataset stage funding median only.

### rNPV benchmark layer

`src/lib/research/rnpvBenchmarks.ts` stores published aggregate figures: success
rates (BIO, Citeline, IQVIA), development timelines, cost and return figures
(Deloitte), stage medians (J.P. Morgan/DealForma) and venture valuations (SVB).
It sits outside all three data tiers. It holds no deals, no companies and no
rows from `dataset.verified.json`.

The withheld items above still apply. In particular:

- J.P. Morgan stage medians are not deal prices, comps or valuation peers, and
  must not fill gaps in `DealEconomicsCard` or `listComparableDeals`.
- Deloitte cost-per-launch figures do not reinstate an R&D-cost valuation
  method.
- Success rates do not substitute for withheld clinical-trial ML percentages.

The module has no importers in `src/`. A test enforces that, and ESLint blocks
imports from scoring, quant, valuation, biopharma and ML code. See
[RNPV_BENCHMARKS.md](RNPV_BENCHMARKS.md).

The analyst sandbox at `/research/rnpv` is a separate hypothetical calculator.
It does not import this layer, does not copy its figures into defaults, and does
not write scores, rankings, or verified records. See
[RNPV_SIMULATOR.md](RNPV_SIMULATOR.md).

---

## Therapeutics graph

`src/data/therapeutics/` is a separate reference graph. It does not add rows to
`dataset.verified.json` and it does not feed deal economics, valuation peers, or
dual-source badges.

Observed, derived, and proxy claims stay on sourced fields. Analyst assumptions
live only on `InvestmentThesis`. The first vertical is endometriosis. It is a
curated demonstration, not a comprehensive therapeutics database. See
[THERAPEUTICS_ONTOLOGY.md](THERAPEUTICS_ONTOLOGY.md).

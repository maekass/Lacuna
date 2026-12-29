# Acquisition provenance schema

`evidenceRecordSchema` in `src/lib/acquisition/contracts.ts` defines every
acquired record. Unknown fields are rejected.

| Field                                  | Meaning                                                                                                                                   |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `schemaVersion`, `revision`            | Record shape version and append-only revision number                                                                                      |
| `id`                                   | `ev_` followed by 24 hex characters                                                                                                       |
| `canonicalUrl`, `finalUrl`             | Normalized requested URL and the validated URL served                                                                                     |
| `sourceId`, `sourceOrganization`       | Allowlist policy and publishing organization                                                                                              |
| `publicationDate`                      | Date from the source, or `null` until a reviewer supplies one                                                                             |
| `retrievedAt`                          | Retrieval time in UTC                                                                                                                     |
| `contentHash`                          | SHA-256 of the stored content                                                                                                             |
| `acquisitionMethod`                    | `official_api` or `brightdata_fetch_api`                                                                                                  |
| `acquisitionGap`                       | Documented reason for provider use; `null` for official APIs                                                                              |
| `extraction`                           | Extraction method and version                                                                                                             |
| `agentId`, `swarm`                     | Requesting agent                                                                                                                          |
| `priority`, `objective`, `materiality` | Why the record was acquired                                                                                                               |
| `verificationStatus`                   | `unverified`, `corroborated`, `verified`, `quarantined` or `rejected`                                                                     |
| `evidenceClassification`               | Who stands behind the content                                                                                                             |
| `assertions`                           | Extracted or supplied assertions                                                                                                          |
| `conflictingEvidence`                  | Records that disagree                                                                                                                     |
| `expiresAt`, `freshnessHours`          | Evidence validity window                                                                                                                  |
| `flags`                                | Markers such as `prompt_injection`, `content_truncated`, `extraction_truncated`, `benchmark_sample`, `carried_from:` and `superseded_by:` |
| `reviewedBy`, `reviewedAt`             | Latest reviewer decision                                                                                                                  |

## Classification

| Classification            | Applies to                                                                       |
| ------------------------- | -------------------------------------------------------------------------------- |
| `regulator_confirmed`     | openFDA drug approval, 510(k) and PMA records                                    |
| `regulatory_document`     | Other regulator pages and endpoints                                              |
| `spontaneous_report`      | openFDA adverse-event reports                                                    |
| `registry_entry`          | ClinicalTrials.gov                                                               |
| `government_publication`  | CMS, NIH, USPTO, Federal Register, USITC, White House and state Medicaid sources |
| `peer_reviewed`           | Indexed journal articles with a reviewed study type and no integrity notice      |
| `literature_unclassified` | Other literature                                                                 |
| `company_reported`        | SEC filings and company newsrooms                                                |

## Assertions

An assertion states a `value` for a `subject` and `field`, with an optional
`metric` naming the quantity and basis, a `unit`, a `quote` and `context`.

- `kind` is `observed_fact`, `estimate`, `scenario` or `locator`. Only observed
  facts can be corroborated or verified. Locators point to a passage and are
  never material.
- `origin` is `structured`, `narrative` or `supplied`.
- `attribution` records the author and basis of estimates and scenarios.
- `corroboratedBy` and `conflictsWith` reference `record:assertion` pairs.
- `support` is `independent`, `official_primary` or `issuer_filing` once
  verified.
- `verifiedBy` names the reviewer who verified this assertion.
- `quarantineReason` explains quarantine or rejection.

`valuation_assumption` and `probability_adjusted_input` must be estimates or
scenarios. Supplied clinical catalysts and forward-looking or approximate values
cannot be observed facts. Commercialization risks are exempt from the
forward-looking check.

## Extraction

Structured extractors cover ClinicalTrials.gov studies, openFDA, PubMed and
Europe PMC metadata, SEC submissions of healthcare issuers and SEC XBRL
concepts. Recorded values include trial design, endpoints, enrollment type,
posted results and safety findings, regulatory decisions, filings and reported
financial positions.

Registry outcomes and safety counts carry a readable `metric` that names the
outcome and arm. Reuse that metric when attaching a matching assertion from
another source.

The ClinicalTrials.gov study page parser reads status, phase and enrollment when
the page shows them in labeled form. Other page text yields locators. Diagnostic
performance, biomarker validation, precision indications, real-world evidence,
deal terms, comparables, intellectual property, reimbursement, tariffs and
commercialization risks need an analyst-supplied assertion.

## Grounding supplied assertions

An `assert` input is a JSON array of 1 to 100 objects, for example:

```json
[
  {
    "domain": "investment",
    "subject": "Example Biotech",
    "field": "financing_round",
    "metric": "series_b_gross_proceeds",
    "value": "40",
    "unit": "USD million",
    "quote": "Example Biotech raised $40 million in a Series B financing."
  }
]
```

`Example Biotech` is illustrative. Supply `basis` for estimates and scenarios.
The assertion is quarantined unless the quote appears in the stored content,
describes the field and states the value and unit. Currency must be attached to
the figure itself, and negative amounts, including parenthesized accounting
figures, must keep their sign. The surrounding sentence must tie the value to
the subject, unless the source URL identifies that subject. Negated and
forward-looking statements cannot ground observed facts. Numeric values are
plain numbers with a separate unit, metric fields need a `metric`, and
probabilities and fractions must lie between 0 and 1. Valuation estimates are
grounded in the quote; scenarios need a modeling `context`.

These checks are heuristics. A sentence can still pass with a misread quantity,
period or entity, so supplied and narrative assertions can raise conflicts but
cannot be corroborated or verified.

## Reconciliation and promotion

- Two records from one publisher family cannot corroborate each other. The FDA
  pages and openFDA share a family, as do both ClinicalTrials.gov views, all
  literature sources, and all issuer filings and newsrooms.
- Trial identifier, enrollment, trial status, results posting, publication date
  and most fields with a named metric hold one value. Trial phases are compared
  as a set. Disagreement quarantines every side.
- `spontaneous_report` and `literature_unclassified` records cannot corroborate
  or be corroborated.
- Money in different scales of one currency, percent spellings, and participant
  or patient counts are compared as equivalent.
- Only structured assertions from official APIs can be corroborated or verified.
- Verification needs a named reviewer other than the acquiring agent, fresh
  evidence and a publication date.
- `--official-primary` lets a reviewer verify structured facts from registry or
  regulator-confirmed APIs without a second publisher. Efficacy and safety
  results are excluded.
- `--issuer-filing` lets a reviewer verify structured facts from the SEC API,
  such as XBRL values. The fact keeps the `company_reported` classification and
  is marked `issuer_filing`.
- A claim reviewed without a `metric` matches a metric-bearing field only when
  exactly one metric carries the claimed value.
- `validatedFacts` reruns reconciliation and releases only verified, fresh
  observed facts. Benchmark samples are never released. `acquisition record`
  shows expired evidence as `expired`.

## Ledger schema

`db/migrations/014_acquisition_gateway.sql`:

| Table              | Contents                                                          |
| ------------------ | ----------------------------------------------------------------- |
| `acq_control`      | Kill switch, circuit breaker, chain anchor and serialization lock |
| `acq_reservations` | One row per credit reservation, settled once                      |
| `acq_ledger`       | Hash-chained event log                                            |
| `acq_cache`        | Shared content cache                                              |
| `acq_leases`       | Deduplication leases                                              |
| `acq_evidence`     | Append-only evidence revisions, one head per record               |
| `acq_learning`     | Hash-chained learning records                                     |

Each evidence ledger event stores a digest of that revision. The daily audit and
`acquisition facts` compare stored revisions with those digests. The audit also
checks the learning chain.

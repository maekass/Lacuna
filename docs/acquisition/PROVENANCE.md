# Acquisition provenance schema

`evidenceRecordSchema` in `src/lib/acquisition/contracts.ts` defines every
acquired record. Unknown fields are rejected.

| Field                                  | Meaning                                                                                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                   | `ev_` followed by 24 hex characters                                                                                                 |
| `canonicalUrl`                         | Normalized HTTPS source URL                                                                                                         |
| `sourceId`, `sourceOrganization`       | Allowlist policy and publishing organization                                                                                        |
| `publicationDate`                      | Date from the source, or `null` until a reviewer supplies one                                                                       |
| `retrievedAt`                          | Retrieval time in UTC                                                                                                               |
| `contentHash`                          | SHA-256 of the stored content                                                                                                       |
| `acquisitionMethod`                    | `official_api` or `brightdata_fetch_api`                                                                                            |
| `extraction`                           | Extraction method and version                                                                                                       |
| `agentId`, `swarm`                     | Requesting agent                                                                                                                    |
| `priority`, `objective`, `materiality` | Why the record was acquired                                                                                                         |
| `verificationStatus`                   | `unverified`, `corroborated`, `verified`, `quarantined` or `rejected`                                                               |
| `evidenceClassification`               | `regulator_confirmed`, `registry_entry`, `peer_reviewed`, `company_reported`, `government_publication` or `literature_unclassified` |
| `assertions`                           | Material assertions with quote, unit, kind and conflicts                                                                            |
| `conflictingEvidence`                  | Records that disagree                                                                                                               |
| `expiresAt`, `freshnessHours`          | Freshness window                                                                                                                    |
| `flags`                                | Markers such as `prompt_injection`                                                                                                  |
| `reviewedBy`                           | Reviewer who promoted the record                                                                                                    |

Each assertion has `kind` of `observed_fact`, `estimate` or `scenario`.
`valuation_assumption` and `probability_adjusted_input` must be estimates or
scenarios and cannot be verified.

ClinicalTrials.gov, openFDA, NCBI esummary and SEC submissions have structured
extractors. Other pages yield verbatim locator sentences. Normalized financial
values and remaining fields are attached with the `assert` command, which
requires the quote to appear in the stored content.

## Ledger schema

`db/migrations/014_acquisition_gateway.sql`:

| Table              | Contents                                            |
| ------------------ | --------------------------------------------------- |
| `acq_control`      | Kill switch, circuit breaker and serialization lock |
| `acq_reservations` | One row per credit reservation, settled once        |
| `acq_ledger`       | Hash-chained event log                              |
| `acq_cache`        | Shared content cache                                |
| `acq_leases`       | Deduplication leases                                |
| `acq_evidence`     | Versioned evidence records                          |
| `acq_learning`     | Versioned learning records                          |

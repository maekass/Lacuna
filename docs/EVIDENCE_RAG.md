# Evidence ask

**Status:** first vertical slice for US women's-health reimbursement and policy
questions. This is functioning retrieval and citation checking over a frozen
public CMS excerpt corpus. It is not a completed multi-source research platform,
and it is not a reviewed clinical or payment system.

## What this slice does

`POST /api/research/evidence/ask` accepts a question, an as-of date, and
optional geography, payer, setting, and data-year filters.

1. Validate the body, cap its size, require the same review identity used by
   other research APIs, and rate-limit the route.
2. Admit passages only after publication date, supersession, redistribution,
   review state, and scope filters. Ranking does not see excluded passages.
3. Ask the existing server inference path for a structured disposition:
   `answer`, `qualified_answer`, or `abstain`.
4. Reject citations that were not retrieved, contradicted structured records,
   treated a missing value as zero, or described unapproved evidence as
   approved.
5. Abstain when support is missing or the inference provider is unavailable.
   There is no fallback to ungrounded model knowledge.

The model cannot approve, publish, or write the reimbursement ledger.

## Lanes

| Lane             | What can be retrieved                                                          | How it is labeled                                                                 |
| ---------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `publication`    | `approved` or `published` claims only                                          | Eligible to be represented as an approved claim only when every citation resolves |
| `research_draft` | `source_verified` and `specialist_reviewed` observations, plus approved claims | Never represented as publication-approved                                         |

The frozen CMS fact-sheet excerpts are `source_verified` public text. They are
usable in the research-draft lane. They are not publication-approved Lacuna
claims. Source registration does not verify a claim.

`machine_proposed`, `rejected`, `superseded`, `insufficient_evidence`, revoked,
and non-public records are not retrieved. The SA051 ledger seed stays
machine-proposed and is not returned as evidence.

## Corpus

Dated excerpts, read on 2026-10-24:

- CMS CY 2026 PFS fact sheet, published 2025-10-31
  (https://www.cms.gov/newsroom/fact-sheets/calendar-year-cy-2026-medicare-physician-fee-schedule-final-rule-cms-1832-f)
- CMS CY 2025 PFS fact sheet, published 2024-11-01
  (https://www.cms.gov/newsroom/fact-sheets/calendar-year-cy-2025-medicare-physician-fee-schedule-final-rule)

Medicare.gov cervical-screening text and NCD 210.2 coverage conditions are
stored as excerpts, but their web-page publication dates were not established.
Those passages are not historically admissible. The AMA documentation-guideline
list on the NCD page is not stored. CPT descriptor text is not stored.

Synthetic fixtures are labeled `SYNTHETIC FIXTURE` and are not part of
`defaultEvidenceCorpus`. Tests inject `fixtureEvidenceCorpus` to exercise
revocation, contradiction, prompt injection, and the publication gate without
inventing CMS rates in the live ask path.

FDA, NIH/ClinicalTrials.gov, OpenAlex, and SEC connectors are named and marked
`not_implemented`.

## Retrieval

The default retriever is an in-process lexical index, version `1.0.0`, algorithm
`lexical-v1`. Tie breaks use passage id. `topK` defaults to 5 and cannot
exceed 8. Admissible passages are filtered before any ranker or embedding runs.

`embedding-v1` ranks those passages with the hashing embedder
(`src/lib/ai/evals/similarity.ts`). `faiss-flat-ip-v1` searches a local JSON
index with the same neighbor order as `faiss.IndexFlatIP` on L2-normalized
vectors (`src/lib/ai/rag/faissFlat.ts`). Build one with `npm run rag:faiss`. Set
`LACUNA_RETRIEVER=faiss-flat-ip-v1` and `LACUNA_FAISS_INDEX` to the file. A
missing or unreadable store falls back to `lexical-v1` and sets
`retrievalFallback` on the response.

On the frozen lift set, lexical recall@5 and embedding recall@5 are both 1.000
(n=115). `retrieveEvidence` still defaults to `lexical-v1`. The ask route uses
`embedding-v1` because that recall is at least as high. Set
`LACUNA_RETRIEVER=lexical-v1` to put the ask route back on lexical search.

`db/migrations/012_evidence_rag_passages.sql` adds an optional Postgres
full-text table. `buildEvidencePassageSearch` applies the same pre-rank filters
with a bound query parameter. The ask route does not use that table until
passages are loaded. Live Postgres search was not executed in this change.

## Versions and rollback

Each response includes the source snapshot hash, model id, prompt version
(`EVIDENCE_RAG_PROMPT_VERSION`), retriever version, retrieval configuration
hash, retrieval scope hash, and request id. The configuration hash identifies
the algorithm, retriever version, and top K. The scope hash identifies the date,
lane, payer, geography, setting, and data year. The snapshot hash covers passage
text plus publication date, review state, supersession, and structured record.
Logs record those operational fields and passage ids. They do not record the
question or passage body.

Rollback is a code revert. Migration 012 only creates a table; it does not drop
or rewrite existing tables. `LACUNA_EVIDENCE_ASK=off` makes the route return 503
before retrieval and before the audit log, so the question is not recorded.
Leaving the unused table in place is safe.

## Evaluation

Exports use `clinicalEvidenceRunSchema` and `evaluateClinicalEvidenceRun`
without changing the scoring rules. Fixture runs keep citation judgments at
`not_assessed` and benchmark cases pending, so the evaluator does not emit
recall or citation-support rates.

Release targets, not results: every published citation resolves to an admissible
passage; tests admit no prohibited evidence; published answers contain no
unresolved citations; no known critical security failure; CI gates pass.
Recall@5 of at least 90 percent and reviewed citation support of at least 95
percent require human adjudication. This slice does not claim those rates.

## Not established

This software path is implemented and covered by fixture tests. That is not
independent verification of production inference, a migrated database, or a
researcher-adjudicated benchmark. Do not describe the CMS excerpts as a coverage
determination or a fee-schedule payment for a service.

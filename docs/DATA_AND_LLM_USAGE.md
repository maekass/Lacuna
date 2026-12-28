# Data & LLM Usage Documentation

## Overview

This document describes how Lacuna uses data sources and LLM (Large Language
Model) integrations for its analytics systems.

---

## Data Sources

### 1. Verified Dataset (`dataset.verified.json`)

- **Version**: v13, last updated 2026-12-28
- **Source**: Manually curated from SEC EDGAR, press releases, and public
  filings
- **Size**: 250,977 bytes. 169 companies, 47 acquirers, and 80 verified
  acquisitions. See [MODEL_CARD.md](MODEL_CARD.md) for which counts are events,
  companies, and valuation disclosures.
- **Contains**: Company names, sectors, stages, founding years when known, and
  acquisition records. Disclosed funding and last-known valuation are applied
  from the evidence ledger (58 companies have a numeric valuation). That 58 is
  not the acquisition count.
- **Usage**: Primary dataset for all analyses
- **Update**: Manual verification process

### 2. Sidecars beside the verified dataset

| File                                      | Purpose                                                       |
| ----------------------------------------- | ------------------------------------------------------------- |
| `src/data/evidence.verified.json`         | Funding and last-known valuation records                      |
| `src/data/lacunaDataset.annotations.json` | Scope, lifecycle status, and value tier per deal              |
| `src/data/citations.sidecar.json`         | Public URLs for rows and individual fields                    |
| `src/data/postCloseLedger.json`           | Sourced events after close                                    |
| `src/data/regulatoryKeyCandidates.json`   | NCT and CPT proposals waiting for a reviewer                  |
| `src/data/coverageGapFrames.ts`           | Cited WOW, AOA Dx, and PitchBook frames and review candidates |

### 3. CMS Reimbursement Data

**Files:**

- `cached-cpt-codes.json` (8.5KB) - 27 CPT codes for women's health
- `cached-hcpcs-codes.json` (5.1KB) - 24 HCPCS supply codes

**Sources:**

- CMS Physician Fee Schedule (PFS)
- HCPCS Level II codes
- Medicare RVU data

**Data Usage:**

- Stored locally for performance
- No PII or patient data
- Public domain government data

### 4. External APIs

| API                | Purpose                       | Rate Limits | Data Cached         |
| ------------------ | ----------------------------- | ----------- | ------------------- |
| ClinicalTrials.gov | Trial phases, status, results | 5 req/sec   | Yes (24h)           |
| openFDA            | FDA clearances, approvals     | No limit    | Yes (24h)           |
| SEC EDGAR          | Acquisition filings           | 10 req/sec  | Staging in Postgres |

Deal dossiers never query these APIs by company name. A dossier shows a trial or
billing code only when a reviewer has keyed a public NCT or CPT URL in
`src/lib/deals/keyedRegulatoryCitations.ts` or approved a candidate.

---

## LLM Integration

Lacuna calls LLMs on the server through one path: `src/lib/ai/inference.ts`,
which uses the AI SDK and Vercel AI Gateway. Deployed Vercel Functions
authenticate with the per-request OIDC token. `AI_GATEWAY_API_KEY` works in CI,
and `OPENAI_API_KEY` is a direct fallback. [INFERENCE.md](INFERENCE.md) has the
details, and `src/data/ai-models.routes.json` holds the live model slugs.

| Feature                      | Entry point                                                        | Route key        |
| ---------------------------- | ------------------------------------------------------------------ | ---------------- |
| UI narrative insights        | `POST /api/ai/insights`, `POST /api/ai/stream`                     | `insights`       |
| Space WH gap analyst         | `POST /api/research/space-wh-pipeline/ask`                         | `spaceWhGap`     |
| Patient empowerment gap      | `POST /api/research/patient-empowerment/ask`                       | `empowermentGap` |
| Evidence ask                 | `POST /api/research/evidence/ask`                                  | `evidenceAsk`    |
| SEC candidate classification | `src/lib/ingestion/dealClassificationEngine.ts`                    | `classification` |
| Domestic study discovery     | `src/lib/research/domesticStudyDiscoveryLlm.ts` (no route mounted) | `studyDiscovery` |

The `npm run orchestra` CLI also calls models through `inference.ts`. See
[ORCHESTRATION.md](ORCHESTRATION.md).

`GET /api/ai/quality` reports whether inference is configured. Without a
credential, insights return `503` and the other features fall back to a
deterministic summary, keyword matching, or abstention.

### What LLMs do not do

- Deal values, premiums, comparables, and summaries come from the verified
  dataset and deterministic code in `src/lib/deals/`.
- Similarity, exit bands, and valuation context are deterministic heuristics.
- SEC classification only routes candidates into the review queue.
- Deal dossiers never call a model.

### Guardrails

- Versioned prompts live in `src/lib/ai/prompts.ts`.
- `generateQualifiedInference()` in `src/lib/ai/quality.ts` checks free-text
  output and blocks advice and ungrounded amounts. `/api/ai/stream` is ungated.
- Evidence ask returns structured output and verifies each citation.
- User-facing LLM routes are rate limited.
- `npm run eval:responses` and `npm run eval:lift` score responses before and
  after merges. Optional offline evals can use OpenRouter; the app does not.

### Deterministic systems

```
Evidence ladder: Rule-based tiering of stored citations
Deal economics: Stored amounts only; missing prices stay unfilled
Similarity: Observed catalog features; deal outcome stages are withheld
Valuation context: Withheld unless verified inputs suffice
```

---

## Data Privacy & Compliance

### What We Store

- Company names (public)
- Funding amounts (public)
- Acquisition values (public filings)
- Clinical trial metadata (public)
- FDA clearance data (public)

### What We DON'T Store

- Personal information
- Patient health data
- Proprietary financial data
- Private communications

### Compliance

- **GDPR**: No EU personal data in the verified M&A dataset; optional variant
  store requires `LACUNA_INGEST_CONSENT_REF` for non-demo ingest — see
  [PATIENT_DATA_GOVERNANCE.md](./PATIENT_DATA_GOVERNANCE.md)
- **HIPAA**: No PHI in verified dataset; genomics APIs default to
  `de_identified` mode (pseudonymized sample IDs, no raw VCF downloads)
- **SEC**: Only public filings used
- **BUSL 1.1**: Business Source License; see `LICENSE`

---

## MCP (Model Context Protocol)

The product does not expose ClinicalTrials.gov, openFDA, or reimbursement data
as MCP servers. Those sources stay behind the existing TypeScript adapters and
the verified dataset.

The one in-repo server is `npm run mcp:sec`. It wraps `parseItem201`,
`classifyDeal`, and `runSecIngest`. Deal sync defaults to dry run and does not
write `dataset.verified.json`. See [SEC_INGESTION.md](./SEC_INGESTION.md).

---

## Data Flow Architecture

```
Public filings and releases
  → reviewed, curated records in src/data/
  → deterministic analysis in src/lib/
  → React and D3 views
  ↘ optional server LLM narratives through Vercel AI Gateway
```

---

## Security Considerations

- The verified dataset holds public information only.
- AI credentials exist only on the server as environment variables or the
  per-request Vercel OIDC token.
- Review routes need a dedicated `LACUNA_REVIEW_API_KEY` or GitHub sign-in.
  `CRON_SECRET` cannot authorize review.
- Review audit writes are encrypted with `LACUNA_FIELD_ENCRYPTION_KEYS`.

---

## Questions?

- GitHub Issues: https://github.com/maekass/Lacuna/issues

---

## Version History

| Date       | Change                           | Author  |
| ---------- | -------------------------------- | ------- |
| 2026-06-02 | Initial documentation            | Cascade |
| 2026-06-02 | Added MCP architecture           | Cascade |
| 2026-12-28 | v13 counts and the live LLM path | Cursor  |

---

## License

BUSL 1.1 - See LICENSE file

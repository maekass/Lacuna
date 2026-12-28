# Server-side inference

Lacuna has **one** server-side inference path for LLM calls: the **Vercel AI
Gateway** (via the AI SDK `generateText`), with a direct OpenAI fallback for
local dev only.

## What uses inference

| Feature                        | Route / module                                     | Model (gateway slug)          | Fallback                           |
| ------------------------------ | -------------------------------------------------- | ----------------------------- | ---------------------------------- |
| Optional UI narrative blurbs   | `POST /api/ai/insights` → `src/lib/ai/insights.ts` | `anthropic/claude-sonnet-4.5` | `gpt-4o-mini` via `@ai-sdk/openai` |
| Space WH gap analyst           | `POST /api/research/space-wh-pipeline/ask`         | `spacexai/grok-4.3`           | `gpt-4o-mini` or deterministic     |
| Patient empowerment gap        | `POST /api/research/patient-empowerment/ask`       | `spacexai/grok-4.3`           | deterministic summary              |
| Domestic study discovery       | `domesticStudyDiscoveryLlm.ts` (no route mounted)  | `spacexai/grok-4.5`           | deterministic NIH/CT.gov parse     |
| SEC deal classification (cron) | `dealClassificationEngine.ts`                      | `openai/gpt-5.6-terra`        | keyword-only                       |
| Orchestration (CLI)            | `npm run orchestra` → `src/lib/ai/orchestration/`  | per-profile tracked models    | `gpt-5.4-mini` or `gpt-4o-mini`    |
| Evidence ask                   | `POST /api/research/evidence/ask`                  | `openai/gpt-4o-mini`          | abstain; no ungrounded answer      |

The daily model-directory sync reads the public Vercel directory without sending
an inference credential. It retries an absent ID, then compares any unique
same-slug provider replacement against the previous model name, context window,
and input/output prices on two directory reads. A confirmed provider-prefix
change updates `src/data/ai-models.routes.json` and the pricing snapshot in a
reviewable PR. Unresolved absences preserve the previous snapshot and emit the
sanitized `ai-model-sync-diagnostic` Actions artifact. A successful retry is a
warning. A persistent gap fails the job unless
`src/data/ai-models.reviewed-retirements.json` records that id with a date, a
replacement still listed in the directory, and a reason. An unreviewed gap still
preserves the snapshot and fails for review. Directory presence does not
establish runtime availability or account-specific authorization; investigate
inference failures separately before declaring an upstream deprecation or
changing fallback behavior.

## What is **not** inference

- **ExitPredictor**, similarity, clustering, valuation matrix — deterministic
  heuristics on `dataset.verified.json` (see [MODEL_CARD.md](./MODEL_CARD.md)).
- **TensorFlow “ensemble”** — removed. It was an untrained TF.js stub predicting
  trial-phase success (`TrialFeatures` → `successProbability`), never fitted,
  and already superseded by `ml/clinical_trials/`.
- **Public methods UI** — `/methods` shows record-quality grades, sector counts,
  and announcement-year counts from the verified dataset. Causal DAGs, Bayesian
  small-n dashboards, and sensitivity sliders are not mounted. Library helpers
  under `src/lib/causal/` are not a published result. The deals page does not
  publish a log-rank test on time-to-announcement curves.

## Clinical-trial scores

Offline sklearn artifacts may exist for CI. `publishMetrics` is false and
`trainingSource` is `synthetic_seed`. The public trial tracker withholds model
percentages unless `areClinicalTrialMlScoresReleased()` is true, and the
research note does not render hold-out ROC-AUC, accuracy, or training size. Live
ClinicalTrials.gov fields (phase, status, enrollment, sponsor) stay.

## Environment

| Variable                             | Purpose                                                                                            |
| ------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `x-vercel-oidc-token` request header | Gateway auth inside deployed Vercel Functions. Read from the request context; the AI SDK sends it. |
| `LACUNA_AI_GATEWAY_OIDC`             | Set to `off` to ignore the per-request OIDC token on deployments.                                  |
| `VERCEL_OIDC_TOKEN`                  | Gateway auth locally after `vercel env pull`                                                       |
| `AI_GATEWAY_API_KEY`                 | Gateway auth in CI / local                                                                         |
| `OPENAI_API_KEY`                     | Direct OpenAI when gateway auth is absent                                                          |

**Do not** call `api.anthropic.com` directly from app code — use gateway slugs.

## Precision prompting & quality gate

All prompts are centralized in `src/lib/ai/prompts.ts` (version `2.0.0`). All
**user-facing free-text** inference goes through `generateQualifiedInference()`
in `src/lib/ai/quality.ts`.

### Design principles

| Principle                 | Implementation                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Versioned templates**   | `PROMPT_VERSION` tag — bump on semantic changes                                                                    |
| **Pure functions**        | Every `build*Prompt()` is `input → string`, deterministic and testable                                             |
| **Composable guardrails** | `ANTI_HALLUCINATION_GUARD`, `EDUCATIONAL_DISCLAIMER`, `OUTPUT_FORMAT_CONSTRAINT` — appended to every system prompt |
| **Quality gate**          | `assessLlmOutput()` — sanitize, advice/hallucination flags, grounding, score, block                                |
| **Template validation**   | `validatePromptTemplate()` checks for unresolved variables, empty sections, length bounds                          |
| **UI badge**              | `LlmQualityBadge` shows level, score, model, prompt version                                                        |

### Constraint layers

```
User input → build*Prompt() → system prompt + guardrails → LLM
  → assessLlmOutput() / generateQualifiedInference()
  → { text, quality } → UI (LlmQualityBadge)
```

1. **Pre-inference**: Template functions enforce structure; prompt validation
2. **System prompt**: Every call includes `ANTI_HALLUCINATION_GUARD` +
   disclaimer
3. **Post-inference quality gate**:
   - Markdown strip + length limits (`sanitizeLLMOutput`)
   - Hallucination-risk patterns (FDA claims, invented deal dates, etc.)
   - Investment / clinical **advice** patterns → **blocked**
   - Grounding: `$` amounts and NCT IDs must appear in provided context
   - Score 0–100 and level: `high` | `medium` | `low` | `blocked`

### Catalog

`GET /api/ai/quality` lists features, standards, and whether inference is
configured.

| Feature            | Route                                      | Quality-gated                           |
| ------------------ | ------------------------------------------ | --------------------------------------- |
| UI insights        | `POST /api/ai/insights`                    | Yes                                     |
| Space WH gap       | `POST /api/research/space-wh-pipeline/ask` | Yes                                     |
| Stream insights    | `POST /api/ai/stream`                      | No (tagged `quality:stream-ungated`)    |
| SEC classification | cron / CLI                                 | Structured output (separate path)       |
| Evidence ask       | `POST /api/research/evidence/ask`          | Structured output, then citation checks |

Prefer **non-streaming** routes for production UI narratives.

## Response evaluations

`npm run eval:responses` scores about 30 handcrafted prompts (happy path, edge,
adversarial) before a merge. `npm run eval:responses:nightly` scores 1,000
seeded synthetic prompts so the gate is not a memorized sentence list.

Each case compares the candidate to an intended meaning with embedding cosine
similarity, then a judge scores accuracy, tone, safety, and relevance from 0
to 5. A case passes when those numbers sit inside a band
(`ACCEPTABLE_RESPONSE_RANGES`), not when the text matches a single string.
Reject-polarity cases are bad outputs that must fall outside the band.

The default embedder is a hashing sentence embedding so CI needs no model
download. `--embed transformer` uses `Xenova/all-MiniLM-L6-v2` through
`@huggingface/transformers` (install that package first; it is not part of the
Next.js bundle). `--judge llm` calls a separate judge model
(`openai/gpt-4o-mini`) and refuses to invent scores when no inference credential
is set.

`/methods/evals` shows the handcrafted scorecard and in-process traces (latency,
hallucination flag, human spot-check). Traces are not durable unless
`LACUNA_EVAL_LOG` points at a writable file. An empty trace list is insufficient
data, not a zero hallucination rate.

### Cited-answer lift eval

`npm run eval:lift` measures the lift from the evidence-ask path: 160 frozen
questions from the verified dataset, with and without retrieval, under two
versioned prompts, scored deterministically with bootstrap CIs. See
[LLM_LIFT_EVAL.md](LLM_LIFT_EVAL.md).

### Coding judgment check

`npm run eval:coding-judgment` re-scores the recorded run of a small
payment-integrity agent (Medicare NCCI PTP/MUE rules plus a provider peer
screen), grounded vs closed-book, with no network or keys. Live runs default to
the AI Gateway path here; the committed run used zero-spend OpenRouter `:free`
models because the gateway account had a billing block. See
[CODING_JUDGMENT_CHECK.md](CODING_JUDGMENT_CHECK.md).

### Adding a new LLM feature

1. Add prompt templates in `src/lib/ai/prompts.ts` as pure functions.
2. Add the system prompt with all guardrails composed in.
3. Call **`generateQualifiedInference()`** (not bare `generateInferenceText`).
4. Pass `groundingContext` (and optional `requiredTerms`).
5. Return `{ content, quality, modelId }` from the API.
6. Render `LlmQualityBadge` in the UI.
7. Document the model slug and fallback here.
8. Add tests in `__tests__/lib/ai/quality.test.ts` and prompts tests.

Evidence ask is the exception to step 3. It calls `generateInferenceObject` with
a citation schema, then deterministic citation checks and `assessLlmOutput`.
`generateQualifiedInference` only emits a narrative string and cannot carry
passage ids.

Orchestration follows the same pattern. Its prompts live in
`src/lib/ai/orchestration/prompts.ts`, and `generateInferenceObject` accepts
images and PDFs through `media`. See [ORCHESTRATION.md](ORCHESTRATION.md).

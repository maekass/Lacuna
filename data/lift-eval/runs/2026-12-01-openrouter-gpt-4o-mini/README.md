# Lift eval, first live run (2026-12-01)

One pass of the frozen 160-question set through `runEvidenceAsk`, four cells (no
retrieval and retrieval, prompts v1 and v2), `openai/gpt-4o-mini`,
temperature 0. Status: measured, 0 provider errors in every cell, gate PASS.

## Files

- `responses.jsonl`: the 640 recorded responses (the four cell files joined in
  the order no_retrieval/v1, retrieval/v1, no_retrieval/v2, retrieval/v2).
  sha256 `70c06ec25d249164c9ecf0293dad1708d4ed40054773342c4d498e00bf97ff57`.
- `report.json`, `report.md`: built from `responses.jsonl` by replay, with no
  provider calls.
- `cells/`: per-cell responses and run manifests.

Rebuild the report:

```bash
npm run eval:lift -- --replay data/lift-eval/runs/2026-12-01-openrouter-gpt-4o-mini/responses.jsonl --gate
```

## Result

| Metric                            | No retrieval, v1 | Retrieval, v1 |
| --------------------------------- | ---------------- | ------------- |
| Answer accuracy (115 answerable)  | 23 of 115, 0.200 | 115 of 115    |
| Citation correctness (answered)   | cannot cite      | 115 of 115    |
| Abstention (45 should-abstain)    | 43 of 45, 0.956  | 45 of 45      |
| False abstention (115 answerable) | 79 of 115, 0.687 | 0 of 115      |
| Unsupported values in answers     | 0.553 of 38      | 0 of 115      |

Paired accuracy lift, v1: 0.800, 95% CI [0.723, 0.872]. Prompt v2 did not beat
v1 with retrieval (114 of 115, one false abstention) and was worse closed-book
(16 of 115). Full table with intervals: `report.md`.

## What this run does and does not show

- The retrieval arm is at the ceiling. The questions are single-fact lookups,
  the gold passage was always in the top 5 (recall@5 1.000), and each passage
  states the value on a structured line. A perfect score here shows the path
  does not break or invent values on easy lookups. It does not show accuracy on
  harder questions, and it cannot rank two good prompts.
- 0 failures in 115 does not mean a zero failure rate. With 115 clean cases the
  true rate could still be about 2.6% (rule of three); with 45, about 6.7%.
- The result is for the whole path (model plus verifier plus quality gate), not
  the model alone. Abstentions come back as the path's fixed message, and the
  record does not keep whether the model or a check withheld the answer.
  Recording that is the next change to make.
- Gold values are copied from the verified dataset. A closed-book answer that
  differs from the dataset is scored wrong even where public reports vary (for
  example a deal value at announcement versus at close).
- One model, one pass, temperature 0. No repeat runs, so no run-to-run variance.
- The closed-book unsupported rate is partly definitional: without retrieval
  nothing can be cited, so any stated value counts as unsupported.

## Route and adaptations

The Vercel AI Gateway account returned a billing block, so the run went through
OpenRouter with the same model id and the same call path, upstream pinned to
OpenAI with no fallback. Two adaptations were needed and are recorded in every
cell manifest:

1. Schema. OpenAI strict structured output rejected the app's reply schema as
   shipped (HTTP 400: every key in `properties` must be listed in `required`).
   The route sends the schema in strict form: optional fields become required
   and nullable.
2. Reply clean-up. Null or empty optional fields are removed from `claim.record`
   and `abstentionReason` before the app validates the reply. Answer text,
   disposition, claim text and cited ids are untouched. Replies cleaned: 140,
   118, 150 and 115 of 160 in the four cells, in file order.

Open question for the product: whether the gateway path in production has the
same schema problem has not been tested.

## Discarded attempt

A first attempt at concurrency 4 was cut off by the credential proxy after about
200 requests (HTTP 429 on the tunnel). The harness marked that report
`invalid_provider_errors` and the gate failed, as designed. Nothing from it is
kept here. This run used concurrency 1 with a 2 second gap between requests, one
cell per invocation, and needed 0 reissues.

## Cost

OpenRouter reported USD 0.131 for the four cells.

## Baseline

`src/lib/ai/evals/fixtures/lift-baseline.report.json` is left at
`pending_live_run`. Promoting this report to the CI baseline is the owner's
call, because it was measured on an adapted route rather than the gateway.

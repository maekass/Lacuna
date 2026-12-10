# Release record

Facts from the committed completion manifest and the current product defaults.

| Field                      | Value                                                                                                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Served completion champion | `4.0.0-logreg-pit`                                                                                                                                                     |
| Export gate                | `decision-gate-v1`, passes                                                                                                                                             |
| Holdout                    | n=1540                                                                                                                                                                 |
| AUC CI lower               | 0.720                                                                                                                                                                  |
| Brier                      | 0.0976, below base-rate Brier 0.110                                                                                                                                    |
| ECE                        | 0.0419                                                                                                                                                                 |
| Lift at 10% CI lower       | 3.278                                                                                                                                                                  |
| Retriever                  | Ask route `embedding-v1` (lift recall@5 1.000, same as lexical, n=115). `retrieveEvidence` default stays `lexical-v1`. `faiss-flat-ip-v1` is local and not the default |
| Data mode                  | `static`                                                                                                                                                               |
| Health                     | `https://lacuna-maekass.vercel.app/api/health`                                                                                                                         |

The production trainer still keeps `3.0.0-logreg` over `3.0.0-hgb` unless the
paired AUC-delta interval sits above zero and the challenger passes
`decision-gate-v1`. That rule does not rewrite the served registry.

## What this release does not claim

- The completion score is not a prediction of efficacy.
- No TAM, SAM, or sector-multiple fallback is added.
- The verified M&A dataset has no patient data. No real VCF is loaded.
- No summarizer fine-tune is served. Scratch training refuses
  `services/python-api/model_registry`.
- Passing a decision gate does not by itself promote a new champion.

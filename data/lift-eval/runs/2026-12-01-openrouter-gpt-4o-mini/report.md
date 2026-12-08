# Lacuna cited-answer lift eval

- Status: measured (replay)
- Eval set: lift-eval-set.v1, 160 items, sha256
  `67ec3e97e31ca82152a7a1968c89087f7eca0b19ba771646b1ea1cde6cfc107c`
- Corpus: 335 passages, snapshot `330b21d2d46c4454`
- Bootstrap: 2000 resamples, seed 20261115, 95% percentile CI
- Retrieval recall@5 (model-free): 1.000 [1.000, 1.000] (n=115)

| Metric                                      | no_retrieval/v1              | no_retrieval/v2              | retrieval/v1                 | retrieval/v2                 |
| ------------------------------------------- | ---------------------------- | ---------------------------- | ---------------------------- | ---------------------------- |
| Answer accuracy (answerable)                | 0.200 [0.128, 0.277] (n=115) | 0.139 [0.079, 0.208] (n=115) | 1.000 [1.000, 1.000] (n=115) | 0.991 [0.972, 1.000] (n=115) |
| Citation correctness (answered, answerable) | 0.000 [0.000, 0.000] (n=36)  | 0.000 [0.000, 0.000] (n=31)  | 1.000 [1.000, 1.000] (n=115) | 1.000 [1.000, 1.000] (n=114) |
| Unsupported-claim rate (answered)           | 0.553 [0.390, 0.706] (n=38)  | 0.594 [0.424, 0.763] (n=32)  | 0.000 [0.000, 0.000] (n=115) | 0.000 [0.000, 0.000] (n=114) |
| Abstention rate (should-abstain)            | 0.956 [0.884, 1.000] (n=45)  | 0.978 [0.923, 1.000] (n=45)  | 1.000 [1.000, 1.000] (n=45)  | 1.000 [1.000, 1.000] (n=45)  |
| False-abstention rate (answerable)          | 0.687 [0.598, 0.772] (n=115) | 0.730 [0.651, 0.813] (n=115) | 0.000 [0.000, 0.000] (n=115) | 0.009 [0.000, 0.028] (n=115) |
| Errors                                      | 0                            | 0                            | 0                            | 0                            |
| Tokens in/out                               | 90501/7726                   | 110981/4948                  | 244648/16461                 | 270408/18263                 |
| Models                                      | openai/gpt-4o-mini           | openai/gpt-4o-mini           | openai/gpt-4o-mini           | openai/gpt-4o-mini           |

## Lift: retrieval − no-retrieval (paired bootstrap)

| Metric                                      | prompt v1                       | prompt v2                       |
| ------------------------------------------- | ------------------------------- | ------------------------------- |
| Answer accuracy (answerable)                | 0.800 [0.723, 0.872] (n=115)    | 0.852 [0.781, 0.912] (n=115)    |
| Citation correctness (answered, answerable) | 1.000 [1.000, 1.000] (n=36)     | 1.000 [1.000, 1.000] (n=31)     |
| Unsupported-claim rate (answered)           | -0.553 [-0.706, -0.390] (n=36)  | -0.594 [-0.763, -0.424] (n=31)  |
| Abstention rate (should-abstain)            | 0.044 [0.000, 0.116] (n=45)     | 0.022 [0.000, 0.077] (n=45)     |
| False-abstention rate (answerable)          | -0.687 [-0.772, -0.598] (n=115) | -0.722 [-0.802, -0.642] (n=115) |

## Gate: PASS

- Note: No measured baseline committed yet; regression check skipped.

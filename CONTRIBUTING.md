# Contributing to Lacuna

Lacuna accepts focused pull requests that improve the verified research demo.
Drive-by, contribution-farming, and other spam pull requests are rejected by the
intake gate.

## Before you open a pull request

1. Open an issue if the change is large or touches the verified dataset.
2. Use the pull request template.
3. Keep the title specific.
4. Describe the change, the reason, and the test plan. Leaving the template
   unanswered fails intake.
5. Do not commit secrets, `.env` files, or credentials.

## Intake layers

Outside contributors are checked for:

1. A non-empty diff
2. No secret-bearing files
3. A specific title
4. A body that explains the change and the test plan
5. No contribution-farming phrases
6. No edits to workflows, security policy, or `dataset.verified.json`
7. A size cap for first-time contributors: 25 files and 800 changed lines. A
   rename counts as one file.
8. A cap on open pull requests from the same author
9. No README-only or contributor-list drive-by edits

Maintainers still cannot land empty diffs or secret files.

The intake workflow fails the check. It does not close the pull request.
Repository owners still decide what merges.

## Local checks

```bash
npm run lint
npm run typecheck
npm test
npm run pr:intake
```

`npm run pr:intake` reads `PR_*` environment variables. CI sets those from the
live pull request, including the unique changed-file count.

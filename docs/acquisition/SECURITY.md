# Evidence acquisition security

## Assets

The Bright Data key, the shared credit budget, evidence integrity, and the
integrity of downstream research and orchestration.

## Trust boundaries

- GitHub environment `lacuna-data-assurance` to the runner.
- The runner to Bright Data and to official sources.
- Retrieved content to extractors and orchestration inputs.
- Pull request code to protected `main`.

## Threats and controls

| Threat                   | Control                                                                                                                   | Remaining risk                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Key exposure             | Environment secret, `Secret` wrapper, log redaction including when disabled, secret patterns in supervision               | The key must have Admin rights to read billing                |
| Untrusted PR workflows   | Only the `main`-only daily job receives the key; environment branch policy; the `kill` job does not map it                | Anyone who can push to `main` can reach the key               |
| Broad ledger access      | Parameterized SQL, append-only triggers, supervision of ledger table changes                                              | `DATABASE_URL` is the shared repository database credential   |
| Unauthorized tool calls  | Opaque per-agent capabilities, role and priority limits                                                                   | Capabilities protect in-process handles only                  |
| Quota bypass             | Single adapter, atomic reservation, hard ceilings, per-run cap, supervision rules                                         | Other clients of the same Bright Data account share the pool  |
| Concurrent overspending  | Row lock on `acq_control` around each reservation                                                                         | Requires one shared database                                  |
| SSRF                     | Exact host and path allowlist, HTTPS, no ports or IP literals, public DNS check with timeout                              | DNS rebinding between lookup and fetch                        |
| Open redirects           | Manual redirects confined to the same host and source policy; `finalUrl` recorded                                         | Bright Data follows redirects before reporting `final_url`    |
| Restricted sites         | `robots.txt`, blocked account paths, barrier detection                                                                    | Heuristics cannot detect every restriction                    |
| Prompt injection         | Screening of decoded, tag-stripped and exported content, withheld and quarantined records, fenced and bounded export      | Pattern matching misses novel phrasing                        |
| Malformed or large input | 4 MiB official response cap, 12 MiB provider envelope, 200,000 character cap on HTML and provider text, safe JSON parsing | Official JSON is bounded only by its response cap             |
| Ledger tampering         | Append-only and truncate guards, anchored hash chain, evidence revision digests                                           | A database owner can drop tables or triggers                  |
| Lost review updates      | Optimistic evidence revisions                                                                                             | Concurrent reconciliation is retried or logged as an incident |
| Unverified evidence      | Only structured official facts can be verified, after freshness and reviewer checks                                       | Local reviewer names are self-declared                        |
| Dependency risk          | No new runtime dependencies; audit warning when dependencies change; CodeQL                                               | Pre-existing production advisories remain upstream            |

## Change supervision

`npm run acquisition:supervise -- <base-sha> <head-sha>` reviews the exact diff
between two commits. The required `ci` job runs it before installing
dependencies, using the base commit's supervisor and its rules. The rules run in
a Node permission-mode child with no environment and read access only to a
scratch directory. Rules from the head commit run only when the base has none;
otherwise the test suite exercises them. The rules require this step to stay
unchanged at the start of `ci`, allow only the two acquisition jobs to use the
environment, and pin digests of the `acquisition-assurance` steps and
`budget.ts`. Most other controls are checked by the presence of their code,
which a deliberate edit can evade.

A pull request can still remove the step from its own copy of `deno.yml`. Review
every change to that workflow before merging. A base-controlled enforcement
check would need a separate required workflow.

Findings cover unauthorized spending, provenance, unsupported claims, security
regressions, clinical and financial extraction defaults, missing tests and
duplicate services. The PR intake gate marks acquisition paths as sensitive, and
`.github/CODEOWNERS` assigns them to the repository owner.

`post-merge-advisory` in `.github/workflows/ci-triage.yml` writes the same
review for the commits pushed to `main` since the previous CI run. It is
advisory only.

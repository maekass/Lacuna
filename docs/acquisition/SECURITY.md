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

| Threat                   | Control                                                                             | Remaining risk                                               |
| ------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Key exposure             | Environment secret, `Secret` wrapper, log redaction, secret patterns in supervision | The key must have Admin rights to read billing               |
| Untrusted PR workflows   | Only the `main`-only daily job receives the key; environment branch policy          | Anyone who can push to `main` can reach the key              |
| Unauthorized tool calls  | Opaque per-agent capabilities and role limits                                       | Capabilities protect in-process handles only                 |
| Quota bypass             | Single adapter, atomic reservation, hard ceilings, supervision rules                | Other clients of the same Bright Data account share the pool |
| Concurrent overspending  | Row lock on `acq_control` around each reservation                                   | Requires one shared database                                 |
| SSRF                     | Exact host allowlist, HTTPS, no ports or IP literals, public DNS check              | DNS rebinding between lookup and fetch                       |
| Open redirects           | Manual redirects confined to the same source policy                                 | Bright Data follows redirects before reporting `final_url`   |
| Restricted sites         | `robots.txt`, blocked account paths, barrier detection                              | Heuristics cannot detect every restriction                   |
| Prompt injection         | Content treated as data, pattern screen, quarantined records, fenced export         | Pattern matching misses novel phrasing                       |
| Malformed or large input | 4 MiB response cap, 200,000 character text cap, safe JSON parsing                   | Raw HTML in provider responses may exceed 4 MiB              |
| Ledger tampering         | Append-only triggers and a hash chain                                               | A database owner can drop tables or triggers                 |
| Unverified evidence      | Corroboration, freshness and reviewer promotion                                     | Reviewer names are self-declared                             |
| Dependency risk          | No new runtime dependencies; audit warning when dependencies change; CodeQL         | Pre-existing production advisories remain upstream           |

## Change supervision

`npm run acquisition:supervise -- <base-sha> <head-sha>` reviews the exact diff
between two commits. The required `ci` job runs it with the base commit's runner
and evaluates both the base and head rule sets. Findings cover unauthorized
spending, provenance, unsupported claims, security regressions, clinical and
financial extraction defaults, missing tests and duplicate services.

`post-merge-advisory` in `.github/workflows/ci-triage.yml` writes the same
review for each commit pushed to `main`.

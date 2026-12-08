# Health-economic evidence and research cases

Shared infrastructure for burden, budget-impact, cost-consequence, and
cost-effectiveness questions. A case names its own condition, population,
intervention, comparators, and model template. No template is the default
clinical structure.

The static catalog in `src/lib/healthEconomics/catalog.ts` is the running
source. `db/migrations/013_health_economics.sql` is the Postgres shape for a
later adapter. The app does not read those tables yet.

## Service

`listCatalogReadiness()` in `src/lib/healthEconomics/service.ts` returns, for
each case:

- the case version
- a readiness report for each analysis type
- a run manifest

`evaluateAnalysisReadiness()` is the gate. It lists required inputs, available
inputs, missing inputs, applicability concerns, unresolved methodological
decisions, and review status. It does not return a score or a ratio.

`gate: "ready"` means structural completeness, from `isStructurallyComplete()`.
Every required slot is met and no applicability concern remains. Review status
is copied onto the report and does not open or close the gate. Unresolved
methodological decisions can still be non-empty, which is how a disclosed
analyst assumption stays visible. The open gate does not approve a published
ratio. The page labels that state "structurally complete".

`buildRunManifest()` hashes the pinned inputs. The decision is `refused` when
the gate is blocked and `accepted_not_executed` when the gate is open. Both
decisions keep the unresolved-decision list in `reasons`. No numeric engine is
registered, so `executed` is false.

`parseRegistry()` validates observations, parameters, transportability records,
templates, and cases. A parameter cannot adopt an observation whose comparator
is anything other than `eq`.

## Evidence status

`sourced_empirical`, `derived`, `analyst_assumption`, `synthetic_fixture`, and
`missing`.

A synthetic fixture and a missing value do not satisfy a required input. A
parameter labeled `sourced_empirical` does not either, when any observation it
cites is a synthetic fixture. An analyst assumption can satisfy the input and
remains listed under unresolved decisions. Trial registration, trial completion,
acquisitions, valuations, funding, and investment returns do not satisfy a
comparative-effectiveness input. A cost-consequence or cost-effectiveness case
needs a natural-unit consequence whose unit matches a declared outcome. Linking
a hazard ratio to that outcome does not fill the slot. A budget-impact,
cost-consequence, or cost-effectiveness horizon longer than one year, including
more than 365 days or a lifetime horizon, makes discount rates a required slot.
A missing rate blocks the gate and is also listed as an unresolved decision. An
explicit rate of 0 counts as recorded. A burden analysis does not ask for one.

## Applicability

A pinned parameter whose condition, population, severity, subtype, geography,
payer, period, intervention, comparator, outcome, price year, or currency
differs from the case is an applicability concern. The concern clears only when
a transportability record states the assumption for those two endpoints and
marks that dimension `applicable`.

## HTTP and UI

`GET /api/research/health-economics/readiness`

`/research/health-economics`

The public catalog is one unpopulated shell. Every analysis is blocked.

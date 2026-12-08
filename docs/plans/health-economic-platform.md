# Plan: multi-condition health-economic research platform

**Status:** evidence registry, research-case schema, readiness gate, and
readiness view are implemented in `src/lib/healthEconomics`. Numeric burden,
budget-impact, and cost-effectiveness engines are not implemented. A blocked
gate returns no ratio. **Audit date:** 2026-12-03. **Spec note:** The follow-on
specification confirmed case geography, time horizon, cycle length, outcomes,
currency, price year, evidence cutoff, and model-template id. Discount rates
remain an unresolved methodological decision when a cost analysis covers more
than one year, including a horizon recorded as more than 365 days.

## Product boundary

Lacuna stays a Next.js 16 / React 19 / TypeScript application on the verified
static dataset. This platform adds a research lane beside M&A. It runs many
economic analyses at once. Each analysis is a versioned research case. Cases
share engines, source-linked parameters, and an evidence-readiness gate.

A case names its own condition, intervention, comparators, population,
geography, and clinical structure. Women’s health, endometriosis, maternal
anemia, and ferric carboxymaltose are existing vertical slices. They are not the
schema.

The verified deal file answers transaction questions. Health-economic results
stay out of `dataset.verified.json`, deal economics, valuation peers,
dual-source badges, company scores, and investment recommendations. When a
required input is missing, the result is `insufficient_evidence`. A missing
input is not stored as zero and is not filled from a neighboring disease.

## Repository audit

### Direct inputs an economic analysis can consume

These objects already carry a source, a scope, and a refusal to invent a number.
An engine may read them only when a research case binds a specific record and
the record’s population, geography, and time match the case.

| Object                                                              | Where                                                                                     | What it can supply                                                                                                                                                                    | Bound                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Evidence observation                                                | `src/lib/evidenceGraph/schema.ts`, slice in `src/data/evidence/ferricCarboxymaltoseUs.ts` | Atomic public fact: subject, metric, value, comparator, unit, source, locator, source class, geography, population, `asOf`, kind (`observed` / `derived` / `proxy`), limitations      | Two FDA observations for one drug. The “fewer than 20%” Sentinel figure is `value: 0.2`, `comparator: "lt"`. It is not a point estimate and is not a pregnancy rate. Assumptions are excluded on purpose.                                                                                                                     |
| Market-access case                                                  | `src/lib/marketAccess/schema.ts`, arithmetic in `src/lib/marketAccess/model.ts`           | Versioned (`schemaVersion: "1.0.0"`) budget arithmetic once every numeric field is `observed`, `derived`, `proxy`, or a reviewed `assumption`                                         | One pathway: target population × prevalence × service reach × diagnosis × eligibility × uptake, then commodity + delivery + fixed cost. `src/data/market-access/maternalAnemiaTemplate.ts` stores no prevalence, price, or country. Scratchpad entries are not evidence. Documented as budget impact, not cost-effectiveness. |
| Reimbursement source, claim, code-rate observation, review decision | `src/lib/reimbursement/schema.ts`, `src/lib/reimbursement/evidence.ts`                    | Fee-schedule unit prices (RVU, conversion factor, allowed amount) with payer, year, locality, place of service, license (`storagePolicy`, `redistribution`), and a human review state | US procedure codes. A modeled estimate requires recorded assumptions. CPT redistribution is restricted; see `docs/REIMBURSEMENT_CPT_LICENSING.md`.                                                                                                                                                                            |
| CMS utilization artifact                                            | `src/data/computed-cms-utilization.json`, `src/lib/data/cmsUtilizationProvider.ts`        | Would supply Medicare service counts and average payment by CPT, once a verified aggregate exists                                                                                     | Current file `evidenceStatus` is `withheld`. Sector totals are null. The provider must not backfill a mean.                                                                                                                                                                                                                   |
| Payer-ops benchmarks                                                | `src/data/payerOpsBenchmarks.ts`                                                          | Cited administrative unit costs (CAQH, KFF, and related public benchmarks) for payer-operations questions                                                                             | Plan administration, not disease cost or treatment effect.                                                                                                                                                                                                                                                                    |
| Therapeutics clinical outcome                                       | `docs/THERAPEUTICS_ONTOLOGY.md`, `src/data/therapeutics/`                                 | A published endpoint, arm, comparator, and effect measure, once a sourced `ClinicalOutcome` exists                                                                                    | The endometriosis vertical records registry structure. `resultStatus` is `results_posted` or `results_not_posted`. Price, share, uptake, and adherence are absent.                                                                                                                                                            |
| rNPV benchmark reference                                            | `src/lib/research/rnpvBenchmarks.ts`                                                      | Published phase-transition rates, durations, and deal medians for an analyst working outside Lacuna                                                                                   | Import is blocked from app, scoring, quant, valuation, and biopharma modules. These figures are development probabilities and prices, not health effects.                                                                                                                                                                     |

### Contextual investment and clinical-development data

Useful for naming a company, a product, a trial, or a transaction. Unfit as an
epidemiology, effectiveness, utilization, cost, utility, or mortality parameter.

| Object                                           | Where                                                                                                  | What it actually records                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verified dataset                                 | `src/data/dataset.verified.json` via `getVerifiedDataset()`; schema in `src/lib/data/datasetSchema.ts` | `companies`, `acquirers`, `acquisitions`. Deal value, funding, last-known valuation, sector, stage, HQ, sources. Partial price disclosure. A curated convenience sample (`docs/LIMITATIONS.md`).                                                                                                                                                                                                                                                                                                                            |
| Burden–capital areas                             | `BURDEN_AREAS` in `src/lib/valuation/burdenCapitalGap.ts`                                              | Twelve women’s-health areas with typed-in US DALY, prevalence, deaths, NIH spend, VC deployed, an editorial `neglectScore`, and payer-coverage percents. Citations are bibliographic strings, not locators on each number. The module also scores a gap against venture funding and can emit an illustrative WHO-CHOICE cost per DALY from stage penetration and program-cost multipliers (`computeWHOCEA`). UI copy in `src/lib/research/evidenceBoundaries.ts` already says this view does not estimate clinical benefit. |
| rNPV sandbox                                     | `src/lib/research/rnpvSimulator.ts`                                                                    | Caller-supplied peak sales, margin, tax, stage cost, and stage probability. Output is risk-adjusted NPV in USD millions.                                                                                                                                                                                                                                                                                                                                                                                                    |
| Trial ML                                         | `docs/ML_CLINICAL_TRIALS.md`, `ml/clinical_trials/`                                                    | Women’s-health relevance and operational completion (`COMPLETED` vs stopped early). Completion is not primary-endpoint success. `docs/plans/ct-effectiveness-labels.md` keeps effectiveness labels separate and unimplemented.                                                                                                                                                                                                                                                                                              |
| Therapeutic-area coverage                        | `src/lib/data/therapeuticAreaCoverageTypes.ts`                                                         | Crunchbase discovery of companies in a condition. Funding status and overlap with the verified file.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Evidence-maturity, affinity, ecosystem readiness | `src/lib/evidence/`, `src/lib/research/ecosystemReadiness.ts`                                          | Research heuristics. Readiness explicitly withholds price, budget impact, and cost-effectiveness.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Space-research pipeline                          | `docs/SPACE_WH_RESEARCH_GAPS.md`                                                                       | Stage reach from a curated asset to a trial id to a company alias to a transaction.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| OAIS                                             | `docs/OAIS_METHODOLOGY.md`                                                                             | Portfolio opportunity. The methodology withholds QALYs, DALYs averted, cost-effectiveness ratios, and causal attribution. It uses stage as a proxy for unknown efficacy. That proxy stays inside OAIS.                                                                                                                                                                                                                                                                                                                      |

### Missing parameter families

No versioned, source-linked store exists for these. A case that needs one and
does not have an accepted parameter stops at the gate.

| Family                        | Examples a case may need                                                                                        | Present today                                                                                                                                                 |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Epidemiology                  | Incidence, prevalence, duration, severity mix, by age, sex, geography, year                                     | Typed constants inside `BURDEN_AREAS`, and empty slots on a market-access case. No observation-level GBD or CDC extract.                                      |
| Mortality                     | Deaths, rates, life expectancy, cause-specific survival                                                         | Same burden module, as thousands of deaths per area. No survival curve or life table.                                                                         |
| Comparative effectiveness     | Absolute and relative effects, time-to-event, adverse events, with interval or distribution, arm, and follow-up | Ontology has a `ClinicalOutcome` shape. No populated comparative-effect parameter. Registry status and completion models do not fill it.                      |
| Utilization                   | Episodes, adherence, duration, setting mix, concomitant care, for the case’s payer and population               | CMS artifact withheld. Market access has one uptake rate on a linear cascade.                                                                                 |
| Cost                          | Intervention, comparator, disease-related medical, non-medical, productivity; currency; price year; perspective | Market access: commodity, delivery, fixed, nominal USD. Reimbursement: code-level fee schedule when a case maps a service to a code. No disease-cost catalog. |
| Utility and disability weight | Health-state values for CEA or DALY weights for burden                                                          | OAIS withholds QALYs. No utility table.                                                                                                                       |

### Prohibited inferences

These are hard gates for every engine, review, and UI string:

- Trial registration, trial completion, and `results_posted` do not supply a
  treatment effect.
- An acquisition, a valuation, funding, an exit multiple, or an rNPV does not
  supply a treatment effect, a health-state value, or a cost-effectiveness
  ratio.
- `BURDEN_AREAS.neglectScore`, `payerCoveragePercent`, and `computeWHOCEA` do
  not become parameters.
- A sector keyword, a company stage, or “FDA cleared” does not become an effect
  size.
- Withheld CMS rows do not become utilization.
- A parameter fitted on one condition is not reused for another condition unless
  the case records an applicability decision that names both populations.

## What stays where it is

| Existing module                            | Decision                                                                                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dataset.verified.json` and its Zod schema | Unchanged. Economic cases do not add fields.                                                                                                            |
| Evidence Graph                             | Extend in place. It is already the evidence layer.                                                                                                      |
| Therapeutics ontology                      | Remains the clinical-development graph. A `ClinicalOutcome` may be cited by a parameter. The ontology does not grow an ICER.                            |
| Market-access workbench                    | Remains the LMIC commodity scratchpad. Its linear funnel becomes one named pathway a budget-impact case may select. The schema is not widened into CEA. |
| Reimbursement evidence                     | Remains the fee-schedule lane. A cost parameter may reference a `codeRateObservation` id. Claims are not auto-promoted into parameters.                 |
| `burdenCapitalGap.ts` and the rNPV sandbox | Stay investment context. Engines must not import them.                                                                                                  |
| `rnpvBenchmarks.ts`                        | Stays isolated. The existing ESLint and test bans remain.                                                                                               |
| Postgres / ClickHouse / Python / .NET      | Optional, as today. The first economic cases are static TypeScript modules, same as the ferric-carboxymaltose slice. `LACUNA_DATA_MODE` is untouched.   |

## Layer design

Shared identifiers are strings. Versions are immutable. A new reading of a
source writes a new id and points `supersedes` at the old one. Engines accept a
resolved snapshot and return either a result or a gate failure. They do not
fetch, and they do not read `getVerifiedDataset()`.

### A. Evidence layer

Own the document and the extracted observation. Build on
`evidenceObservationSchema` rather than a second observation type.

Add three records the current observation schema does not have. Reimbursement
already has the review and license ideas; copy the pattern, do not import the
reimbursement module into the evidence graph.

| Record          | Required contents                                                                                                                                                                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source document | Existing `evidenceSourceSchema`, plus `storagePolicy` (`link_only` / `excerpt_only` / `full_text_allowed`), `redistribution` (`public` / `restricted` / `unknown`), and an optional `licenseNote`. Default `link_only` and `unknown`, matching reimbursement.                             |
| Observation     | Unchanged contract: value, comparator, unit, kind, derivation when derived, limitations, geography, population, `asOf`.                                                                                                                                                                   |
| Applicability   | Observation id, target population id, decision (`applicable` / `uncertain` / `not_applicable`), rationale, who reviewed, when. A decision is required before a parameter may bind the observation to a case population that is narrower or broader than the observation’s own population. |
| Review decision | Same states as reimbursement: `machine_proposed` through `published`, plus `rejected`, `superseded`, `insufficient_evidence`. A model may propose. Only a human review reaches `approved` or `published`.                                                                                 |

Analyst assumptions stay out of this layer, as `docs/EVIDENCE_GRAPH.md` already
requires.

### B. Parameter layer

A parameter is the typed input an engine is allowed to read. It is not a second
copy of the observation.

| Field                             | Rule                                                                                                                                                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`, `version`, `parameterSetId` | Immutable version. The case pins the version.                                                                                                                                                                      |
| `family`                          | `epidemiology`, `mortality`, `effectiveness`, `utilization`, `cost`, `utility`, `disability_weight`, `structural`.                                                                                                 |
| `quantity`                        | A named quantity (`prevalence`, `hazard_ratio`, `unit_cost`, …) from an open registry. Unknown quantities are allowed only with a definition string. The registry is not a closed list of women’s-health measures. |
| `value`                           | Finite number, or an explicit interval / distribution (`point`, `range`, `percentile`, `se`). A comparator-qualified observation (`lt`, `gt`) cannot become a point value.                                         |
| `unit`                            | Required. Rates stay on 0–1 when the unit is a proportion. Money names a currency.                                                                                                                                 |
| `population`                      | Id plus definition, inclusion, exclusion.                                                                                                                                                                          |
| `geography`                       | Reuse `geographySchema`.                                                                                                                                                                                           |
| `timePeriod`                      | Start, end, and the meaning (`calendar`, `age`, `follow_up`).                                                                                                                                                      |
| `priceYear`                       | Required when `family` is `cost`. Optional otherwise.                                                                                                                                                              |
| `uncertainty`                     | Required for any parameter a published result will show. `not_quantified` is a legal status and blocks ratio outputs.                                                                                              |
| `evidenceStatus`                  | `source_linked` (one or more observation ids at `published` or `approved`), `derived` (formula plus input parameter versions), or `assumption` (rationale, reviewer, review date, supporting observation ids).     |
| `applicabilityId`                 | Required when the parameter’s population differs from every linked observation’s population.                                                                                                                       |

`EvidenceNumber` in the market-access schema is the predecessor for `kind` and
source locators. It lacks unit, geography, time, price year, uncertainty, and
version. New work uses the parameter schema. Existing market-access cases keep
`EvidenceNumber` until a case is deliberately migrated.

### C. Research-case layer

A case is the question, not the arithmetic.

Specified in the commissioning note: population, condition, intervention,
comparators, perspective.

**Proposed completion** of the interrupted sentence:

| Field                            | Rule                                                                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `version`, `schemaVersion` | Immutable snapshot.                                                                                                                                                       |
| `question`                       | One sentence a reviewer can disagree with.                                                                                                                                |
| `analysis`                       | `burden` / `budget_impact` / `cost_effectiveness` / `cost_consequence`. One analysis per case version. A second analysis is a new case that may share parameter versions. |
| `populationId`                   | Points at a parameter-layer population.                                                                                                                                   |
| `condition`                      | Label plus optional code system and code. Free text is valid. A code is not inferred from a company sector.                                                               |
| `intervention` and `comparators` | At least one comparator. Status quo is an explicit comparator, as in market access, and is optional when the question is burden only.                                     |
| `perspective`                    | `patient` / `provider` / `payer` / `purchaser` / `health_system` / `societal`, plus a short definition of whose costs and consequences count.                             |
| `setting`                        | Geography id and care setting.                                                                                                                                            |
| `timeHorizon`                    | Amount and unit (`days`, `years`, `lifetime`).                                                                                                                            |
| `discountRate`                   | Annual rate as a fraction, separately for costs and consequences. `0` is a recorded choice. Burden cases that report a single-year stock may record `not_applicable`.     |
| `currency`, `priceYear`          | Required when any cost parameter is attached.                                                                                                                             |
| `outcomes`                       | Natural units, and optionally a composite (`qaly`, `daly`). The composite does not imply the weights exist.                                                               |
| `structureId`                    | Required. See below. `undeclared` is valid and blocks every numeric engine.                                                                                               |
| `parameterVersionIds`            | The only numbers the engine may read.                                                                                                                                     |
| `status`                         | `draft` / `blocked` / `reviewed`. `reviewed` requires the gate to pass and a human sign-off.                                                                              |

### D. Engines

Pure functions under `src/lib/healthEconomics/`. Each engine takes a resolved
case snapshot and returns a discriminated result: `computed` or `blocked`.
`blocked` lists every failed requirement. It does not return a partial ratio.

Shared numeric rules, taken from `src/lib/marketAccess/model.ts`: finite
non-negative inputs where the quantity requires them, rates on 0–1, overflow
rejected, division by zero returned as “not defined” rather than a sentinel `0`.

### E. Readiness gate

The gate runs before an engine. It is the publication rule.

A case is `blocked` when any of these hold:

- `structureId` is `undeclared` and the analysis is not a single-year count that
  the structure registry marks as structure-free.
- A pinned parameter is missing, superseded, or still `machine_proposed`.
- A cost parameter has no price year.
- Geography, time period, or population on a pinned parameter conflicts with the
  case and no `applicable` applicability record covers the conflict.
- An effectiveness parameter’s evidence chain includes only trial registration,
  trial completion, acquisition, valuation, funding, or return figures. The gate
  checks source class and a denylist of producing modules, not prose intent.
- The analysis needs a composite outcome and no accepted utility or
  disability-weight parameter is pinned.

`reviewed` is unavailable while the gate is `blocked`.

## Clinical structure is declared per case

One cascade is not valid for every disease. The market-access funnel (population
→ prevalence → reach → diagnosis → eligibility → uptake) is registered as
pathway `linear_diagnosis_cascade`. A case opts into it. It is not the default.

The structure registry is data, not code branches per disease:

| `structureId`              | Contract                                                               | First user                                                   |
| -------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------ |
| `undeclared`               | No transitions. Engines return `blocked`.                              | Default for a new case.                                      |
| `single_year_count`        | One population count and one rate or one count. No transitions.        | Burden, when the question is a stock or a flow for one year. |
| `linear_diagnosis_cascade` | The six market-access factors, each a pinned parameter.                | A migrated maternal-anemia case, after sources exist.        |
| `decision_tree`            | Named chance nodes and terminal payoffs. Probabilities are parameters. | A case that supplies the tree.                               |
| `markov_cohort`            | Named states, cycle length, transition matrix, cycle rewards.          | A case that supplies the states.                             |
| `partitioned_survival`     | Named curves and a time grid.                                          | A case that supplies the curves.                             |

Adding a disease does not add a structure. Adding a structure requires a schema
for its nodes and a test that an empty node list blocks the run. The engine
refuses a transition matrix whose states do not match the case.

## Analysis contracts

### Burden of disease

Inputs: population, time period, geography, and one or more of incidence,
prevalence, deaths, YLL, YLD, DALY. Each is a parameter.

Outputs: the pinned measures, their units, and the population they refer to.
Components that were not pinned are listed as absent. They are not computed from
a neighboring measure (no YLD invented from prevalence, no DALY split invented
from a total).

This analysis does not read an intervention effect. `BURDEN_AREAS` is not
imported. A later migration may re-extract a single cited figure into an
observation with a page locator, a year, and a population definition; until that
extraction exists, the typed constant stays in the valuation module.

### Payer or purchaser budget impact

Inputs: perspective limited to `payer` or `purchaser`, a declared structure,
intervention, at least one comparator, uptake or volume, unit costs, horizon,
currency, price year. Optional: uptake ramp by year, as parameters rather than a
stage-based penetration table.

Outputs: treated or served volume, cost by component, total, and incremental
versus the named comparator. Incremental cost per additional person is defined
only when incremental volume is non-zero, matching `compareIntervention`.

The current market-access formula is the implementation of
`linear_diagnosis_cascade` for a one-year horizon. It is not reused unchanged
for a multi-year payer model: discounting, a ramp, and a population that differs
from “target × prevalence × reach × diagnosis × eligibility” need their own
structure id.

CMS utilization may support a volume parameter only when `evidenceStatus` is no
longer `withheld` and the payer is Medicare (or the applicability record says
otherwise). The committed artifact fails that test today.

### Cost-consequence

Inputs: the budget-impact cost set, plus one or more natural-unit consequence
parameters (events, cases, deaths, hospital days, patients treated). Effects
follow the prohibited-inference rule.

Outputs: disaggregated incremental costs and incremental consequences. No ratio.
No willingness-to-pay threshold. No “cost-effective” label.

### Cost-effectiveness

Inputs: a reviewed cost-consequence case, plus a declared composite outcome
whose weights are pinned parameters, or a single clinical outcome the question
explicitly accepts as the effectiveness measure (for example, deaths averted).
Discount rates for costs and consequences are pinned.

Outputs: incremental cost, incremental effect, and an incremental ratio when
both increments are defined and the effect increment is non-zero. A zero or
undefined effect yields `blocked`, not an infinite ratio and not a
dominant/dominated label invented from funding stage.

`computeWHOCEA` (GDP per capita, stage penetration, program-cost multipliers) is
not this engine. WHO-CHOICE thresholds are not a default decision rule. A case
that wants a threshold records it as a parameter with a source.

## Implementation sequence

Each step is its own change, with tests, and leaves the previous step’s public
behavior intact. No step rewrites the app shell, the dataset provider, or the
deal pages.

1. **Evidence extensions.** Add license fields, applicability, and review
   decision next to `src/lib/evidenceGraph/schema.ts`. Parse the existing
   ferric-carboxymaltose observations without forcing new fields onto old
   records (defaults for license only). Tests in `__tests__/lib/evidenceGraph/`.
2. **Parameter schema and empty catalog.**
   `src/lib/healthEconomics/parameter.ts`. A fixture directory may be empty. A
   test rejects a point value built from a `comparator: "lt"` observation, a
   cost with no price year, and an effectiveness parameter whose only sources
   are `trial` registration metadata or the verified acquisition file.
3. **Case schema and gate.** `src/lib/healthEconomics/case.ts` and `gate.ts`.
   The gate returns `blocked` with reasons. No arithmetic yet. `undeclared`
   structure blocks numeric analyses.
4. **Structure registry.** `single_year_count` and `linear_diagnosis_cascade`
   only. The cascade calls the existing market-access functions with values
   taken from pinned parameters, so the formula is not forked.
5. **Burden engine** on `single_year_count`.
6. **Budget-impact engine** on the cascade, one-year, payer or purchaser.
7. **Cost-consequence engine**, then **cost-effectiveness** as a ratio on top of
   a passing consequence result.
8. **UI.** A research route that lists case versions and renders `blocked`
   reasons in the same honesty style as `ResearchPage` empty states. No charts
   until a reviewed case exists. Deal pages do not link here. The
   maternal-anemia scratchpad stays on its current surface.

Jobs and cron stay as they are. No ingest job writes a parameter. Promotion into
`approved` or `published` stays a human action, same as reimbursement and deal
promotion.

## Tests and CI

Follow the Vitest layout under `__tests__/lib/`. Add these guards beside the
rNPV import ban in `eslint.config.mjs` and
`__tests__/lib/research/rnpvBenchmarks.test.ts`:

- `src/lib/healthEconomics/**` does not import `dataset.verified.json`,
  `burdenCapitalGap`, `rnpvSimulator`, `rnpvBenchmarks`, `payerOps`, or the
  clinical-trial completion artifacts.
- A fixture acquisition, a fixture “COMPLETED” trial, and a fixture valuation
  cannot satisfy an effectiveness parameter.
- Gate output for an empty case is `blocked`, and the blocked payload contains
  no numeric result.
- `linear_diagnosis_cascade` matches `calculateDemandFunnel` and
  `compareIntervention` on a shared numeric fixture.
- Deno `require-await`: gate and engines stay synchronous.

`npm run validate:dataset` stays the deal-file guard. Economic fixtures are not
added to that file.

## What the follow-on specification confirmed

The research-case contract now includes geography, care setting, time horizon,
cycle length where the template requires it, outcome definitions, currency,
price year, evidence cutoff, and a model-template id and version.
Cost-consequence is its own analysis type. Discount rates are recorded when the
case supplies them. A multi-year cost analysis that omits them stays visible as
an unresolved methodological decision.

The implemented slice is the registry, the readiness gate, the run manifest, and
the readiness view. Step 5 and later in this plan, the numeric engines, are
still unbuilt. `buildRunManifest` records `executed: false`.

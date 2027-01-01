# WH-01 | Can claims identify an inhibin B test?

**Version 1.0 · proposed protocol · no patient observations or results.** Freeze
a reviewed commit and a dated, access-controlled site plan before examining
outcomes. A pull request alone does not constitute registration.

## Decision and rationale

Before purchasing linked data for women's oncology diligence, ask how often the
linkage corrects assay identification on the same patients. Start with
adult-type granulosa cell tumor (AGCT) follow-up because there is a direct test
of the proposed measurement error. A broad billing code could be highly
predictive within a specialty clinic. Give that alternative a fair chance.

- Mayo's
  [inhibin profile](https://www.mayocliniclabs.com/test-catalog/Overview/86336)
  lists CPT 83520 and result LOINC 56940-0 for inhibin B. Its
  [neopterin entry](https://www.mayocliniclabs.com/test-catalog/overview/75451)
  also lists 83520. This establishes ambiguity at one lab. Local mappings and
  actual error rates require verification.
- [Bryk et al.](https://pubmed.ncbi.nlm.nih.gov/27729108/) observed late
  relapse. [Brink et al.](https://doi.org/10.1186/s13048-025-01622-5) found no
  overall survival difference between their follow-up detection groups in an
  observational cohort. Recurrence timing and benefit from surveillance are
  different questions. Neither study identifies a payment effect.
- [BlueCross BlueShield of Tennessee G2124, p. 7](https://content.bcbst.com/api/public/content/serum_tumor_markers_for_malignancies_comm_bc_g2124.pdf#page=7)
  discusses inhibin in sex cord stromal surveillance. A policy entry cannot
  establish payment for an individual assay.

## Sampling and masking

1. At one US site, predeclare dates, payer scope, claims runout, local mappings
   and linkage rules. Include consecutive adults with pathology-confirmed AGCT
   and a documented follow-up encounter after primary treatment. Use the first
   such encounter with a submitted 83520 line on its service date per patient.
   Include denied claims. Collapse duplicate lines, reversals and resubmissions
   to that patient-day. Require complete same-day claims capture. Record
   exclusions and attrition from all eligible patients, including those
   without 83520. Never select on lab linkage or payment.
2. Target a completed **serum inhibin B** assay from that day's collection,
   including panel components. Ignore result release date. An order alone is
   insufficient. Code-only predicts yes for everyone by design. Primary claims
   comparator predicts yes if same-day 86336 (inhibin A) is also billed and no
   otherwise. This fixed co-billing heuristic can miss standalone tests. If the
   site's existing claims algorithm differs, evaluate it separately before
   purchasing data.
3. Link on local patient key, collection date and performing lab inside the
   authorized environment. Lab flag 1 requires a final mapped inhibin B result
   (56940-0 or a frozen validated equivalent). Use 0 only for complete matched
   results confirming other assays exclusively. Use ? for incomplete feeds,
   ambiguous joins or unresolved mappings. The linked strategy falls back to
   claims when lab is unknown. Keep missing links in the denominator.
4. Two independent reviewers masked to claims, linkage and predictions inspect
   original signed reports or accession logs independently of the structured
   feed. Resolve disagreement by a third reviewer. Reference 1 means completed,
   0 requires affirmative exclusion from a complete record, ? means unresolved.
   Attempt review on every index day. Document shared upstream sources and audit
   mapping errors. If reviewers only have the same structured labels, stop for
   incorporation bias.
5. Freeze predictions before joining reference labels. Record site, extraction
   version, code commit, inclusion flow, reviewer agreement and missingness by
   payer locally. Require authorized access and applicable privacy and ethics
   review. Keep records, small cells and site outputs outside git, app, CI and
   model prompts.

## Estimand and stopping rule

Primary estimand is the absolute reduction in patient-day misclassification
probability from claims to linked classification, conditional on inclusion. Each
patient contributes +1 for a correction, -1 for an introduced error or 0 for
agreement. Positive favors linkage. Both error types have equal weight. Report
verified-only confusion matrices, sensitivity, specificity and positive
predictive value for all strategies to expose class imbalance. Undefined ratios
are null.

With N patients, W verified corrections, L verified new errors and U unresolved
disagreements, the full-cohort mean lies between (W - L - U)/N and (W - L +
U)/N. Unverified agreements contribute zero to the contrast, even if both
predictions are wrong. These bounds need no random-missingness assumption. They
assume adjudicated labels are correct.

For independent patient observations under a stable sampling process, widen both
endpoints by sqrt(2 ln(40)/N), clipped to [-1, 1]. This conservative 95%
Hoeffding envelope covers the unobserved complete-data mean's sampling
uncertainty. Repeated records, shared shocks and site drift can invalidate
inference. Do not pool sites or claim generalizability. With dependence, report
descriptive bounds only and redesign before inference.

**Proposed pilot margin of five percentage points** is a design choice, without
a clinical or financial claim. Document the buyer's minimum useful improvement
before data access. Amend and version the analysis first if it differs. Use a
single fixed analysis after runout, without interim stopping.

- Entire envelope above 0.05 supports an incremental identification gain
  exceeding the margin. Replicate at an independent site before any purchase
  decision.
- Entire envelope below 0.05 rules out that size of gain under study
  assumptions. A smaller benefit remains possible.
- Otherwise retain uncertainty. Without both verified classes withhold
  classification.

Feasibility matters for a rare tumor. At least 2,952 independent patients are
needed for a sampling radius of at most 0.05 even with perfect verification.
This precision calculation is not a power estimate. Obtain blinded counts first.
If infeasible, retain a descriptive feasibility study, report uncertainty and
avoid expanding the cohort after seeing results.

## Local execution

From the repository root with Python 3.10+ and no third-party dependencies, run
the tests and generate a blank CSV in an approved private directory outside the
checkout.

```sh
python3 -m unittest discover -s scripts/tests -p 'test_inhibin_audit.py' -v
python3 scripts/inhibin_audit.py --template > "${PRIVATE_DIR:?set PRIVATE_DIR}/table.csv"
# Populate counts locally before running the next command.
python3 scripts/inhibin_audit.py < "$PRIVATE_DIR/table.csv"
```

Set PRIVATE_DIR first and choose a fresh filename. Columns are claims (0/1), lab
(0/1/?), reference (0/1/?) and count. Supply all 18 cells exactly once,
including true zeros. Suppressed counts must stay suppressed. Run inside the
protected environment where exact counts are permitted or stop. The script
cannot verify cohort construction, authorization or independence. Review outputs
for disclosure risk.

## Limits and next study

This design cannot estimate undiagnosed disease, tests outside 83520, denied
orders never submitted, lifetime utilization, clinical benefit or market size.
Never feed it into verified deals or valuation. To study payment, separately
link confirmed assays to final remittances after appeals, distinguish patient
responsibility from payer collections and predefine a comparison policy and
credible counterfactual before making causal claims. Ureteral and thoracic
endometriosis need distinct case definitions and chart validation. They are
unsuitable controls for this assay study.

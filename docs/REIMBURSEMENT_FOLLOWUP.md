# WH-02 feasibility and WH-03 commercial diligence

Research queue, 2026-12-30. Keep these questions separate from the
[WH-01 assay study](INHIBIN_AUDIT.md). No fee below is an inhibin reimbursement
rate. None enters deal values or verified data.

## WH-02 | Can a fee change be tied to access?

First Coast Medicare, Florida locality 99, January participating physician
column, blank modifier. Compare
[2026 p. 157](https://medicare.fcso.com/data/fees/2026/mpfsdb-fl99-jan-2026.pdf#page=157)
with
[2027 p. 167](https://medicare.fcso.com/data/fees/2027/mpfsdb-fl99-jan-2027.pdf#page=167).

| CPT   | Jan 2026 | Jan 2027 rendered page | Change | Jan 2027 downloaded PDF | Change |
| ----- | -------: | ---------------------: | -----: | ----------------------: | -----: |
| 58662 |  $677.63 |                $650.47 | -4.01% |                 $674.96 | -0.39% |
| 58740 |  $863.41 |                $828.02 | -4.10% |                 $858.76 | -0.54% |

**Withheld.** Two representations of the same 2027 URL disagree. The rendered
page reproduced the supplied December 18 figures. The directly downloaded PDF
carries December 21 creation metadata. Metadata cannot establish which schedule
governs. The rendered version lacks a pinned binary. Request revision history
and confirmation of applicable fee class from the contractor before selecting
any amount. Retain both observations. These are prospective fee amounts, with no
observed collections or utilization.

Run `python3 scripts/fl99_fee_watch.py` for both calculations. With `--probe`
the watch checks each download against its recorded SHA-256. The precision
workflow runs offline on PRs and probes on its existing daily and manual
triggers. Inspect the fl99-source-integrity artifact independently of the trial
certificate. A changed or unavailable file fails that job. A matching file
confirms only byte stability. Require a reviewed amendment for new baselines.

Keep
[Florida Medicaid hospital outpatient rate files](https://ahca.myflorida.com/medicaid/medicaid-finance-and-analytics/medicaid-program-finance/institutional-reimbursement/hospital-outpatient-prospective-payment-reimbursement-methodology-asc.html)
in a separate facility series. Medicaid claims, eligibility and assistance
records remain unavailable. Neither procedure identifies ureteral disease by
itself.

Before testing diagnostic delay, validate ureteral involvement against reviewed
records and measure referral-to-evaluation time among all qualifying referrals,
including incomplete follow-up. Capture transfers and censoring. Link payer,
place of service, code, modifier and dates to final remittances. Check whether
the fee applies to the provider and whether it affects the diagnostic pathway.
Stop if exposure, a comparable untreated group or credible pre-trends are
absent. Two fee rows alone cannot explain renal outcomes.

## WH-03 | Does distribution become paid utilization?

Extend the [precision review](PRECISION_YEAR_END_2026.md) using the
[existing register](../data/cited-year-end-2026/evidence.json). The
[year-end discussion](https://blog.billiondollarblindspot.com/p/womens-health-investing-2026-year-in-review/comments)
motivates questions only. No new closing, trial outcome or financing is attested
here.

- For hologic-reveal-2026, record agreement and closing separately. Freeze
  eligible contracted sites at baseline. At 90 and 180 days count distinct sites
  with a documented first completed HER2DX test. Track completed tests,
  submitted claims, final positive payer payments, denials after appeals and
  pending claims separately. Reconcile reversals and repeated submissions.
  Report missing site feeds and immature claims separately. Without site and
  remittance evidence withhold conversion and revenue. Keep HER2DX separate from
  AGCT.
- For control over research, compare governance rights, sponsor changes and
  publication terms before and after a confirmed closing. Ownership alone cannot
  establish a change in research independence.
- For wef-stage-context-2020-2025, stage shares cannot estimate progression.
  Freeze an inception cohort at first seed financing, deduplicate issuers and
  estimate cumulative incidence of Series A by 36 months with exits and
  dissolution as competing events. Start a separate clock at Series A for Series
  B and report right censoring. Keep individual financing events out of the
  denominator unless cohort eligible.

### 2027-01-01 | External discussion follow-up (research leads only)

Source:
[public discussion of Maryann Selfe's 2026 review](https://blog.billiondollarblindspot.com/p/womens-health-investing-2026-year-in-review/comments),
accessed 2027-01-01 UTC. Reader/author opinions motivate the following diligence
questions; they are not primary clinical, regulatory, financial or payer
evidence. The consumer-service examples are context only and do not enter the
precision-medicine universe. No comment text or commenter identifiers are
imported.

| Lead                       | Evidence to request                                                                                                                                                                          | Decision boundary                                                                                                                       |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Network rollout            | Executed agreement, eligible-site roster at baseline, named accountable implementation role, rollout timetable and completion logs                                                           | Contracted access is not activated distribution; withhold adoption estimates without reconciled site observations.                      |
| Diagnostic-to-care handoff | Test accession and finalized report, de-identified receipt acknowledgement by the responsible clinician, documented follow-up disposition, and linked adjudicated remittance where available | A completed test does not establish clinician receipt, treatment initiation or payment. Never infer one from another.                   |
| Research governance        | Board and sponsor governance documents, funding commitments, protocol and publication-rights changes before/after confirmed closing                                                          | Ownership and financing alone do not establish monopoly, loss of scientific independence or improved care.                              |
| Capital progression        | Dated first seed and first Series A/B events from issuer filings or announcements, eligibility and competing-event records                                                                   | Stage composition is not a cohort transition rate. Treat capital-light partnership as a hypothesis until matched evidence is available. |

#### WH-03a | HER2DX handoff and paid adoption

Proposed observational protocol, not an observed result. Restrict to the
precision diagnostic and its documented intended-use population. Do not assume
agreement closure, test availability at a site, FDA authorization, coverage, or
treatment benefit.

1. Freeze the eligible contracted-site cohort and an agreed index date; if
   closure or site activation is unverified, withhold post-event comparisons.
   Record baseline and separate 90-/180-day follow-up windows.
2. Freeze site eligibility before observing uptake. Separate sites already
   active at baseline from those with no prior test and those with unknown
   history. Measure first use among previously inactive eligible sites at each
   cumulative follow-up window. Report missing feeds separately and bound uptake
   by counting uncertain outcomes first as none and then as all.
3. Count each eligible finalized accession once. Define eligibility before
   routing and retain reports without an assigned clinician. Record order,
   finalization, transmission, documented clinician receipt and follow-up
   separately. A sent report cannot establish receipt. Missing follow-up cannot
   establish clinical failure. Track repeat tests, referrals and transfers.
4. Among eligible finalized tests, report documented receipt within the
   prespecified window with the denominator, missing-receipt count and number
   lacking adequate follow-up. Report a separate descriptive result-to-receipt
   interval for observed receipts; do not silently exclude incomplete cases from
   the primary cohort. Document receipt method and responsible clinical role,
   not personally identifying information.
5. For payment, reconcile unique submitted claim episodes against final positive
   remittance, final denial, pending adjudication and reversals. Report counts
   and denominators separately from the clinical handoff. Do not treat a fee
   schedule, contract, billing submission or coverage policy as realized
   payment. Keep payment maturity and missing linkage explicit.

Data-room request: aggregate or appropriately de-identified site activation,
accession/report, receipt, follow-up and remittance evidence with source dates,
population, setting, payer, linkage completeness, denominator reconciliation and
independent review. Keep patient-level records, credentials and restricted
commercial documents out of GitHub, CI and public-facing model prompts. If
adequate evidence is unavailable, mark the metric **Not available** rather than
supplying a proxy or illustrative estimate. No causal conclusion, company
revenue projection, clinical recommendation, canonical deal update or public
dashboard claim is supported by these research leads.

Keep tariff assumptions in the existing scenario workflow. Editorial
predictions, consumer products, model readiness grades and historical monitoring
reports cannot substitute for evidence. Keep private evaluation keys and patient
records outside repository and CI.

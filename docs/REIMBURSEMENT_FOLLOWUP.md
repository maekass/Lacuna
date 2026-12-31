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

Keep tariff assumptions in the existing scenario workflow. Editorial
predictions, consumer products, model readiness grades and historical monitoring
reports cannot substitute for evidence. Keep private evaluation keys and patient
records outside repository and CI.

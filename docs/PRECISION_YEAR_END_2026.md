# Precision medicine evidence review — 2026-12-28

**Research-only, pending human curation.** This is a dated source register and
review queue, not a replacement for the verified Lacuna dataset. We do not
reproduce the supplied editorial. We screen its named events and independently
check public sources. For the reviewed events, the canonical catalog at
`129303b2c66cb8b450862cd3db08ac8e5304d1cc` contained 152 companies, 38 acquirers
and 61 deal records. This is not a complete 2026 transaction census.

## Selection

Core: biomarker-directed diagnostics with clinical validation, or precision
therapeutics with a documented registered Phase 1–3 or later study. Drug phases
do not apply to diagnostic tests. A trial registration is evidence of study
design/status, not efficacy, approval, or commercial success. Financial events,
policy, clinical findings and interpretations occupy separate fields.

| Core candidate            | Existing catalog                                                        | Evidence dated through December 28                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hologic / Reveal Genomics | Hologic is buyer `acquirer-hologic`; Reveal and this transaction absent | Announced Oct 19, 2026; no close independently confirmed. HER2DX combines clinical and genomic information in early-stage HER2-positive breast cancer. Published clinical and analytical validation; FDA status unverified. [Issuer](https://www.hologic.com/about/press-release/hologic-signs-definitive-agreement-acquire-reveal-genomics) · [Clinical study](https://pmc.ncbi.nlm.nih.gov/articles/PMC8741424/) · [Analytical study](https://pubmed.ncbi.nlm.nih.gov/38452436/) |
| Gilead / Tubulis          | Gilead is buyer `acquirer-gilead`; target and transaction absent        | Announced Apr 7, closed May 21, 2026. $3.15bn upfront plus up to $1.85bn contingent; whole oncology platform, not ovarian-only consideration. TUB-040 NaPi2b ADC, [NCT06303505](https://clinicaltrials.gov/study/NCT06303505), Phase 1/2, recruiting, last posted Dec 22. [Close](https://investors.gilead.com/news/news-details/2026/Gilead-Sciences-Completes-Acquisition-of-Tubulis-Further-Strengthening-Oncology-Portfolio/default.aspx)                                      |
| KymaThera                 | No matching company/transaction                                         | $80m Series B announced Oct 6, 2026; financing, not M&A. K-1728 mutant-selective PI3K-alpha inhibitor, [NCT07861932](https://clinicaltrials.gov/study/NCT07861932), Phase 1/2a, recruiting, actual start Oct 14, last posted Nov 17. HR+/HER2-negative breast oncology is one development focus. [Company release](https://www.kymathera.com/news/)                                                                                                                                |
| LeonaBio                  | No matching company/transaction in canonical dataset                    | Approx. $81m gross PIPE announced Dec 23; expected close Dec 28, unverified. Lasofoxifene, ESR1-mutated ER+/HER2-negative advanced breast cancer; Phase 3 ELAINE-3, recruiting. [SEC 8-K](https://www.sec.gov/Archives/edgar/data/1620463/000119312526507407/lona-20261222.htm)                                                                                                                                                                                                    |

### LeonaBio: financing and clinical diligence

- **Capital:** agreement signed Dec 22; announced Dec 23. The
  [8-K](https://www.sec.gov/Archives/edgar/data/1620463/000119312526507407/lona-20261222.htm)
  specifies approximately $81m expected gross proceeds before fees. The
  financing consists of 11,117,530 common shares and pre-funded warrants for
  20,596,864 shares, with accompanying Series C warrants for up to 31,714,394
  shares on a cashless basis. The packages cost $2.555 and $2.554 respectively;
  the cashless warrants are not incremental cash. Conditional closing expected
  Dec 28 is not verified. No post-money valuation or acquisition price is
  implied.
- **Clinical evidence:** [ELAINE-1](https://pubmed.ncbi.nlm.nih.gov/38072514/)
  randomized 103 patients; median PFS 24.2 vs 16.2 weeks, HR 0.699 (95% CI
  0.434–1.125; p=0.138). The difference was not statistically significant.
  [ELAINE-2](https://pubmed.ncbi.nlm.nih.gov/38072513/) enrolled 29 in a
  single-arm combination trial; it does not establish superiority.
- **Pivotal trial:**
  [NCT05696626](https://clinicaltrials.gov/study/NCT05696626), Phase 3,
  recruiting, last posted Nov 13, target 600, no results posted. Dec 23
  [issuer update](https://www.sec.gov/Archives/edgar/data/1620463/000119312526507407/lona-ex99_1.htm)
  reported >94% enrollment, proposed changes to the event count and a target
  readout in H2 2027. Pooled/blinded PFS is not a treatment effect. Monitor
  amendment, enrollment completion, unblinded results and the announced
  financing close separately. Capital runway projections remain management
  estimates.
- **Model boundary:** no stage-specific probability, tariff exposure,
  acquisition multiple or real-company valuation is inferred from this
  financing. A future risk-adjusted model needs documented commercial
  assumptions, trial outcome probabilities and product-level exposure.

- **Liquidity context:** the
  [September 30 Form 10-Q](https://www.sec.gov/Archives/edgar/data/1620463/000119312526463518/lona-20260930.htm)
  reported $32.3m of cash, equivalents and investments, $56.8m operating cash
  used over nine months, and substantial going-concern doubt. The proposed gross
  financing cannot be added to the old cash balance to estimate current
  liquidity without intervening cash flows, closing evidence and fees. The
  issuer was previously Athira Pharma; the name change does not create a second
  entity.

#### 2027-01-01 | ELAINE-3 recruitment and LeonaBio ownership update

Dated follow-up to the December 28 register, not a claim that every original
source was reverified. The evidence register retains pending human review; the
historical attestation is unchanged. Sources below were opened on January 1,
2027 UTC.

| Observation                       | Value / date                                                                                          | Primary source and qualification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ELAINE-3 registry status          | Recruiting; Phase 3; last posted 2026-11-13                                                           | [ClinicalTrials.gov API](https://clinicaltrials.gov/api/v2/studies/NCT05696626), statusModule and designModule. Actual start 2023-10-31.                                                                                                                                                                                                                                                                                                                                                                                                             |
| Target enrollment                 | 600 participants (estimated)                                                                          | Same registry, designModule.enrollmentInfo. Adults in the registered ESR1-mutated ER+/HER2-negative locally advanced/metastatic breast-cancer population, women and men; actual enrolled count not available.                                                                                                                                                                                                                                                                                                                                        |
| Enrollment progress               | >94%; expected completion Q1 2027                                                                     | [December 23 issuer exhibit](https://www.sec.gov/Archives/edgar/data/1620463/000119312526507407/lona-ex99_1.htm), ELAINE-3 Trial Updates. Sponsor-reported progress, not registry completion or an independently observed count.                                                                                                                                                                                                                                                                                                                     |
| Completion and readout            | Estimated primary completion April 2027; study completion April 2028; sponsor targets H2 2027 topline | Registry statusModule dates and issuer exhibit. These are different milestones, all prospective. No posted Phase 3 results.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| CEO equity acquisition            | 391,389 common shares and accompanying Series C warrants covering 391,389 shares on 2026-12-28        | [December 29 Form 4, accession 0001688712-26-000009](https://www.sec.gov/Archives/edgar/data/1620463/000168871226000009/form4-12292026_101225.xml), Tables I/II, footnotes 1–2. The raw XML carries USD 2.555 per combined package; the rendered form rounds to USD 2.56.                                                                                                                                                                                                                                                                            |
| CEO package consideration         | Approximately USD 1 million                                                                           | 391,389 × USD 2.555 = USD 999,998.895 before rounding; [8-K Item 1.01](https://www.sec.gov/Archives/edgar/data/1620463/000119312526507407/lona-20261222.htm) confirms the CEO's agreed USD 1 million participation. The warrants are cashless and not separate cash proceeds; inducement stock options are separate from the purchase.                                                                                                                                                                                                               |
| Separate Sermonix ownership event | 2,543,762 LeonaBio common shares disposed of on 2026-12-28; 605,708 retained                          | [December 30 Schedule 13D/A](https://www.sec.gov/Archives/edgar/data/1620463/000165556626000005/primary_doc.xml), Item 3 and Items 4–5, reports 2,372,822 shares distributed in kind to Sermonix stockholders and 170,940 shares transferred to a creditor in satisfaction of obligations; [December 30 Form 4](https://www.sec.gov/Archives/edgar/data/1620463/000212618626000003/primary_doc.xml), remarks, corroborates the disposition and retained 605,708 shares. Do not classify as PIPE proceeds, incremental share issuance or an M&A deal. |

ELAINE-3 compares lasofoxifene plus abemaciclib against fulvestrant plus
abemaciclib in an open-label, randomized parallel-group study; the registered
primary endpoint is progression-free survival assessed by blinded independent
central review or death. The proposed change to the number of progression events
is not an adopted registry amendment or evidence of an efficacy advantage. Keep
actual recruitment, endpoint amendments and unblinded results separate.

The
[SEC issuer filing index](https://data.sec.gov/submissions/CIK0001620463.json)
was checked January 1; latest listed filings dated December 30. CEO
participation is corroborated, but the full announced approximate USD 81 million
gross PIPE closing and actual proceeds remain unverified. Preserve the pending
financing status, do not add the CEO amount on top of the announced total, and
do not promote financing/share ownership to acquisition consideration. Monitor
the resale registration statement deadline (later of January 4, 2027 or ten days
after actual closing, per Item 1.01), any issuer-confirmed closing, actual
enrollment completion, design amendment and results.

The bounded daily evidence probe adds the CEO's raw Form 4 as its 32nd source;
the separate ownership filings and issuer index above are manual review leads,
not extra automated endpoints. Availability checks do not certify clinical or
financial assertions. No valuation, current runway or patient-level
recommendation is inferred.

### HER2DX: evidence and reimbursement milestones

- **Clinical prediction:** a 2026
  [EA1181 secondary analysis](https://pubmed.ncbi.nlm.nih.gov/42623567/) found
  an adjusted association between high HER2DX pCR scores and response in a
  569-patient subset. The
  [October erratum](https://pubmed.ncbi.nlm.nih.gov/42962156/) corrected taxane
  classification in Table 1. This is not evidence that using the test itself
  improves outcomes.
- **Clinical utility:** the randomized
  [DEFINITIVE study](https://clinicaltrials.gov/study/NCT06446882) compares
  test-guided therapy with conventional treatment selection. The registry lists
  recruiting, last updated Feb 20, 2026, with no posted results. The
  [study sponsor](https://www.thedefinitivetrial.eu/) calls it a Phase III
  study; the registry phase is not applicable, and the diagnostic itself is not
  a Phase III drug.
- **Reimbursement:**
  [Providence Medicare MP317](https://www.providencehealthplan.com/-/media/providence/website/pdfs/providers/medical-policy-and-provider-information/medical-policies/mp317.pdf?hash=AD70BEBB127772F75CC4A38085AC7D7F&rev=37561dcd029141dda2bc91f0d5d6b2ec&sc_lang=en#page=34),
  effective Nov 1, 2026, cites HER2DX as not covered in MolDX's DEX registry and
  references LCD L35025. This is a dated payer-policy lead, not a directly
  verified DEX entry, nationwide denial, or measured payment change.

Clinical validation, randomized utility, FDA authorization, reimbursement, and
acquisition closure are distinct diligence gates. Neither a published test study
nor trial registration establishes marketing authorization.

## Ownership and policy context — separate from precision deal metrics

- Hologic's own take-private was announced **October 21, 2025**, not in October
  2026; it completed April 7, 2026. Existing canonical Hologic entry is a buyer,
  not this transaction. Terms were $76/share cash plus up to $3/share in CVR; up
  to $18.3bn enterprise value is a ceiling, not cash paid.
  [Announcement](https://www.hologic.com/about/press-release/hologic-be-acquired-blackstone-and-tpg-79-share)
  ·
  [SEC closing filing](https://www.sec.gov/Archives/edgar/data/859737/000119312526144632/d135035d8k.htm).
- FDA's
  [medical-device RWE guidance](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/use-real-world-evidence-support-regulatory-decision-making-medical-devices)
  dates to December 2025 and addresses whether data can support regulatory
  decisions; no named product approval was shown to accelerate because of it.
- [Proclamation 11020](https://www.whitehouse.gov/presidential-actions/2026/04/adjusting-imports-of-pharmaceuticals-and-pharmaceutical-ingredients-into-the-united-states/)
  and
  [CBP implementation](https://content.govdelivery.com/bulletins/gd/USDHSCBP-42cf077)
  establish conditional duties. The
  [MFN policy framework](https://www.whitehouse.gov/research/2026/05/savings-from-most-favored-nation-drug-pricing-policy/)
  is a separate price mechanism, not an import duty. No company-specific tariff
  assignment or launch delay is inferred.
- [WEF's 2026 report](https://reports.weforum.org/docs/WEF_Womens_Health_Investment_Outlook_2026.pdf#page=13)
  supplies historical seed-stage context, not a 2026 precision-medicine
  financing universe or a measured transition probability across fundraising
  stages.

## Exclusion audit

Consumer and care-delivery leads are **excluded**, not added to deal statistics:
Axia/FamilyWell, Flo/Google, Flo/Elektra, Midi, Pomelo, Teal, Evvy and Alloy.
Evvy (`c76`) and Alloy (`c80`) already exist in the broader canonical catalog;
their later rounds were screened out of this narrow update. Teal's FDA De Novo
classification (DEN240045) is for an at-home specimen collection device, not a
qualifying biomarker-directed treatment decision platform for this screen. The
audit list retains names only to explain boundaries. Existing historical catalog
rows, consumer workspace and prior published counters are not deleted or
reclassified by this PR.

## Tariff simulation

This is a normalized, commercial-stage **one-year sensitivity**, not a pricing
model for TUB-040, K-1728, Hologic or any other real issuer. None of the source
events discloses an applicable commercial product's customs value, origin, HTS
code, COGS, volume, demand response or pass-through.

Baseline hypothetical annual revenue $100m, COGS $30m, fixed cost $45m, EBITDA
$25m. Conditional tariff rates 0%, 15%, 20%, 100%. The rates are legal-policy
cases, treated separately with **no assumed probabilities across regimes**.
Actual eligibility depends on origin, product, use, agreements and exceptions.
Certain specialty pharmaceuticals (including ADCs and fertility products) may
qualify for zero; noncommercial clinical-trial imports have a separate zero-duty
path in the CBP guidance. Do not apply drug duties to diagnostics or telehealth
merely because the asset is in healthcare.

Monte Carlo samples customs value as share of COGS, fraction of duty passed
through to price, and a constant-elasticity volume response (20,000 common draws
with a fixed seed). All ranges are explicit illustrative assumptions. For each
draw: `duty = COGS × exposed customs-value fraction × tariff rate`; price change
is `pass-through × duty / revenue`; unit volume factor is
`(1 + price change)^(-elasticity)`. New EBITDA is after variable cost/duty and
fixed operating costs. A fixed 10× EBITDA multiple is shown solely as a
mechanical EV bridge; no enterprise valuation or investment recommendation.

Example median one-year EBITDA deltas (USD m per $100m normalized revenue):

| Conditional duty | Low-import | Import-dependent |
| ---------------- | ---------: | ---------------: |
| 0%               |       0.00 |             0.00 |
| 15%              |      -0.60 |            -2.18 |
| 20%              |      -0.80 |            -2.90 |
| 100%             |      -3.95 |           -14.10 |

Actual capital exposures require product-level customs and cost data; for
clinical-stage assets, use stage-gated rNPV with future commercial eligibility
and no assumed current tariff on noncommercial research.

## Reproduce and review

- [Evidence register](../data/cited-year-end-2026/evidence.json) and
  [M&A candidate CSV](../data/cited-year-end-2026/precision_deal_candidates.csv).
  The CSV matches the existing importer template; use it only after reviewing
  the source and staging scope. It contains two pending acquisitions; financing
  and the take-private remain separate records. No import/DB migration was run.
- [Tariff assumptions](../data/cited-year-end-2026/tariff_assumptions.json) and
  [results](../data/cited-year-end-2026/tariff_results.csv).
- Run `python -m unittest discover -s scripts -p test_cited_year_end.py`.
- Run
  `python scripts/cited_year_end_evidence.py --probe --out artifacts/cited-year-end-certificate.json`.
  The read-only job emits a dated internal attestation of structure, current
  cross-reference, SHA-256 values, source-fetch outcomes, trial state deltas and
  advisory fingerprint drift from the
  [dated baseline](../data/cited-year-end-2026/internal-evidence-attestation-2026-12-27.json).
  The baseline preserves the original 19-source snapshot; subsequent added
  sources are tracked in new attestations. A reachable PDF/page (or any digest)
  is **not** semantic verification. Source failures remain review-required;
  never promote on reachability.
- Run `python scripts/cited_year_end_tariff.py --out /tmp/tariff_results.csv`
  and compare to the committed results.
- GitHub Actions runs checks on relevant PRs and daily at 13:37 UTC **once this
  workflow is present on the default branch**. Existing daily SEC discovery and
  dataset-summary pipelines are unchanged. No credentials are required for the
  new workflow; its bounded public probes may be blocked. Human review remains
  required under [DATA_BOUNDARIES](DATA_BOUNDARIES.md). No compliance, FDA,
  third-party certification, or automatic publication is implied.

## Commentary watch

[The Billion Dollar Blindspot](https://blog.billiondollarblindspot.com/) and its
[December 27 year-end review](https://blog.billiondollarblindspot.com/p/womens-health-investing-2026-year-in-review)
are discovery sources. Individual discussion text on the year-end post was not
accessible as of December 28; no absence of comments is inferred. The newsletter
is a discovery source, not a citable primary assertion for investment data.
Track public comments and posts for precision medicine; do not copy private or
paid content, do not publish commentary verbatim, and verify candidate claims
against trial registries, issuer filings, and regulator documents. No source
comment is saved as a scientific outcome or checked-in reviewer certification.

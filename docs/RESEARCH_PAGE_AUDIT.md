# Research page and trial tracker audit

Phase 1 working draft, 2027-01-01. Base
`e798051dfd616b4c05de0d4847299a8f8d728094`. Only repository observations and the
linked public evidence explicitly recorded here have been reviewed. No UI
changes. Do not use an open item for a clinical or investment decision.

## Clinical review decision

Can a reviewer follow a search result to a registry record, distinguish planned
from observed enrollment and decide whether a claim is supported? Keep search
volume, source quality and clinical relevance separate. A record retrieved by
Bright Data is a lead. A count does not establish efficacy, payment or market
size.

## Findings

| Location                                                                                                                                                                | What Lacuna says or does                                                           | Evidence and limitation                                                                                                                                                                                                                                                                                                       | Severity | Proposed fix                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [burdenCapitalGap.ts L6](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L6)                      | Larger gaps historically correlate with higher exit multiples.                     | No cohort, outcome definition or analysis linked to this assertion. The dollar path at L765–874 uses stage funding.                                                                                                                                                                                                           | High     | Remove the assertion. Keep funding distinct from an exit multiple.                                                                                        |
| [burdenCapitalGap.ts L564](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L564)                  | Log transforms use 0.5/0.3/0.2.                                                    | Code specifies arithmetic but gives no calibration or external validity. L574 substitutes one for a zero denominator.                                                                                                                                                                                                         | High     | Withhold composite, ranks and ratios with missing inputs. No denominator substitution.                                                                    |
| [BurdenCapitalGapValuation.tsx L397](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/components/BurdenCapitalGapValuation.tsx#L397) | Default endometriosis selection can show Limited gap alongside highly underserved. | [burdenCapitalGap.ts L770](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L770) and L812–819 use separate rules. Recalculation from the stored inputs and L559–604 yields 16/100, below 35. Editorial neglect is 5/5. No evidence connects the scales. | High     | Withhold both badges and factor contributions. Retain an independently sourced funding median only.                                                       |
| [BurdenCapitalGapValuation.tsx L419](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/components/BurdenCapitalGapValuation.tsx#L419) | All VC labeled 2019–24 and attributed to the same vendors.                         | [burdenCapitalGap.ts L497](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L497) and L522 describe WEF/BCG capital in 2020–25. The scopes and periods differ.                                                                                           | High     | Separate datasets and windows. Withhold cross-area comparison.                                                                                            |
| [BurdenCapitalGapValuation.tsx L409](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/components/BurdenCapitalGapValuation.tsx#L409) | Same prevalence citation for every area.                                           | L493 in the engine points to a different source and age band. A common marker cannot trace each estimate.                                                                                                                                                                                                                     | High     | Attach source and denominator to individual fields.                                                                                                       |
| [bcgCrosswalk.ts L89](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/bcgCrosswalk.ts#L89)                            | Crosswalk describes a top-ranked endometriosis gap.                                | The model ranks by relative gap, and the computed value above is below the high threshold.                                                                                                                                                                                                                                    | High     | Remove hardcoded ranking prose. Revisit all crosswalk notes after any input change.                                                                       |
| [route.ts L149](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/app/api/clinical-trials/route.ts#L149)                              | Total uses totalCount or loaded length.                                            | L95–101 sends no countTotal request. A response with no total cannot distinguish one page from all matches.                                                                                                                                                                                                                   | High     | Request a documented total, preserve zero, show Not available if absent. Label loaded and displayed separately.                                           |
| [ClinicalTrialTracker.tsx L96](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/components/ClinicalTrialTracker.tsx#L96)             | Requests up to 40, displays eight cards.                                           | Distributions and enrollment use the loaded array. A reviewer cannot inspect every contributing row in those cards.                                                                                                                                                                                                           | High     | Provide access to all loaded records and state denominator and sort order.                                                                                |
| [route.ts L97](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/app/api/clinical-trials/route.ts#L97)                                | Passes filter.phase and filter.status.                                             | The tracker only supplies condition, optional sponsor and limit. Filter validity needs API documentation and separate probes.                                                                                                                                                                                                 | Medium   | Test each parameter independently against the current specification before changing.                                                                      |
| [route.ts L131](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/app/api/clinical-trials/route.ts#L131)                              | GET and POST L231 retain only the first phase.                                     | A combined phase loses its second value. Missing data becomes Not Applicable or N/A.                                                                                                                                                                                                                                          | High     | Preserve the array and distinguish missing from explicit not applicable. Count each study once per combined label.                                        |
| [trialEnrollment.ts L16](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/research/trialEnrollment.ts#L16)                       | Adds every reported count regardless of type.                                      | [ctgovClient.ts L11](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/ingestion/publicRecords/ctgovClient.ts#L11) requests count without type. Missing counts are excluded and zero is retained.                                                                                       | High     | Separate actual, estimated and unspecified by study. Keep unknown counts missing. Do not imply unique patients.                                           |
| [ClinicalTrialTracker.tsx L383](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/components/ClinicalTrialTracker.tsx#L383)           | Every visible completion date is estimated.                                        | [route.ts L137](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/app/api/clinical-trials/route.ts#L137) reads a date omitted from the requested field list. No date type is retained.                                                                                                      | High     | Request completion and type, retain precision and separate primary completion.                                                                            |
| [ctgovClient.ts L11](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/ingestion/publicRecords/ctgovClient.ts#L11)                | Why stopped absent from the tracker projection.                                    | Distinguish stated reasons from inference.                                                                                                                                                                                                                                                                                    | Medium   | Expose the registry field with a direct record link. Show Not available if missing.                                                                       |
| [ctgovClient.ts L11](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/ingestion/publicRecords/ctgovClient.ts#L11)                | Primary completion absent from the tracker projection.                             | Separate primary endpoint collection from study end.                                                                                                                                                                                                                                                                          | Medium   | Expose the registry field with a direct record link. Show Not available if missing.                                                                       |
| [ctgovClient.ts L11](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/ingestion/publicRecords/ctgovClient.ts#L11)                | Results posted absent from the tracker projection.                                 | A completed study may lack posted results.                                                                                                                                                                                                                                                                                    | Medium   | Expose the registry field with a direct record link. Show Not available if missing.                                                                       |
| [ctgovClient.ts L11](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/ingestion/publicRecords/ctgovClient.ts#L11)                | Last update absent from the tracker projection.                                    | Sorting by update does not display record currency.                                                                                                                                                                                                                                                                           | Medium   | Expose the registry field with a direct record link. Show Not available if missing.                                                                       |
| [institutionPresets.ts L102](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/research/institutionPresets.ts#L102)               | Two descriptions use “this week’s”.                                                | No reference date accompanies this relative language.                                                                                                                                                                                                                                                                         | Medium   | Use neutral registry scope and remove regulatory commentary pending dated support.                                                                        |
| [ResearchPage.tsx L189](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/app/sections/ResearchPage.tsx#L189)                         | Trials follow valuation and multiple context panels.                               | The reviewer must pass interpretive content before reaching source records.                                                                                                                                                                                                                                                   | Medium   | Lead with the trial search and evidence review.                                                                                                           |
| [config.ts L53](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/acquisition/config.ts#L53)                                      | Boolean flags accept only literal true or false.                                   | [Run 53128931309, steps 7–8](https://github.com/maekass/Lacuna/actions/runs/53128931309/job/164521919812) rejected the overage flag. The [workflow](../.github/workflows/daily-deal-discovery.yml#L273) tolerates the first exit then fails on the missing report.                                                            | High     | Correct configuration at origin. Test a trailing carriage return and a second malformed flag. Preserve strict rejection, free tier and disabled overages. |
| [OPERATIONS.md L142](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/docs/acquisition/OPERATIONS.md#L142)                               | Acquisition and reviewer promotion are distinct.                                   | The runbook separates unverified text, structured assertions and changed records. It does not show that tracker results passed review.                                                                                                                                                                                        | High     | Link by NCT ID with field, snapshot and adjudication. Never promote a sponsor or keyword match automatically.                                             |

## Field inventory

These are code claims, not external estimates. Each location is the exact source
for the stored value, inspected 2027-01-01. External source URL, table or query
and access date are Not available unless supplied in the evidence addendum. The
population is the named area with the qualifications below. Missing metadata
must be resolved before release. Each DALY row requires a versioned cause ID and
definition. No cause identity is assumed from a product category, intervention,
composite or disease name.

This inventory covers five numeric fields: DALYs, prevalence, annual deaths, NIH
funding and VC deployed. The following 26 numeric fields are not inventoried in
this pass: 12 `neglectScore` values, 12 `payerCoveragePercent` values and 2
`economicBurdenBillion` values.

| Location                                                                                                                                               | Stored claim and unit        | Population, geography and year claimed                                                                                                              | Source assessment                 | Severity | Proposed fix  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | -------- | ------------- |
| [burdenCapitalGap.ts L259](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L259) | 1420 thousand DALYs/year     | Maternal Health, US, 2021, age and sex filters unspecified                                                                                          | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L260](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L260) | 3.7 million prevalent cases  | Maternal Health, US adult women, year unspecified                                                                                                   | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L262](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L262) | 1.2 thousand deaths/year     | Maternal Health, US maternal deaths, 2021, rounded from 1,205 in [oaisCalculator](../src/lib/impact/oaisCalculator.ts) via maternalSurveillance L95 | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L263](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L263) | 320 USD million/year NIH     | Maternal Health, NIH portfolio, recipient geography unspecified, FY2023 label                                                                       | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L264](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L264) | 850 USD million VC           | Maternal Health, VC rounds, geography unspecified, 2019–24 label                                                                                    | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L288](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L288) | 2100 thousand DALYs/year     | PCOS & Metabolic Reproductive, US, 2021, age and sex filters unspecified                                                                            | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L291](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L291) | 6.0 million prevalent cases  | PCOS & Metabolic Reproductive, US adult women, year unspecified                                                                                     | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L292](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L292) | 0.4 thousand deaths/year     | PCOS & Metabolic Reproductive, US females, year unspecified                                                                                         | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L293](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L293) | 90 USD million/year NIH      | PCOS & Metabolic Reproductive, NIH portfolio, recipient geography unspecified, FY2023 label                                                         | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L294](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L294) | 420 USD million VC           | PCOS & Metabolic Reproductive, VC rounds, geography unspecified, 2019–24 label                                                                      | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L314](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L314) | 3800 thousand DALYs/year     | Endometriosis & Pelvic Pain, US, 2021, age and sex filters unspecified                                                                              | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L315](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L315) | 6.5 million prevalent cases  | Endometriosis & Pelvic Pain, US adult women, year unspecified                                                                                       | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L316](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L316) | 0.1 thousand deaths/year     | Endometriosis & Pelvic Pain, US females, year unspecified                                                                                           | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L317](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L317) | 60 USD million/year NIH      | Endometriosis & Pelvic Pain, NIH portfolio, recipient geography unspecified, FY2023 label                                                           | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L318](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L318) | 310 USD million VC           | Endometriosis & Pelvic Pain, VC rounds, geography unspecified, 2019–24 label                                                                        | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L336](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L336) | 1950 thousand DALYs/year     | Menopause & Midlife Health, US, 2021, age and sex filters unspecified                                                                               | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L337](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L337) | 55.0 million prevalent cases | Menopause & Midlife Health, US adult women, year unspecified                                                                                        | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L338](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L338) | 0.2 thousand deaths/year     | Menopause & Midlife Health, US females, year unspecified                                                                                            | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L339](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L339) | 45 USD million/year NIH      | Menopause & Midlife Health, NIH portfolio, recipient geography unspecified, FY2023 label                                                            | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L340](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L340) | 280 USD million VC           | Menopause & Midlife Health, VC rounds, geography unspecified, 2019–24 label                                                                         | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L357](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L357) | 900 thousand DALYs/year      | Fertility & IVF, US, 2021, age and sex filters unspecified                                                                                          | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L358](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L358) | 7.4 million prevalent cases  | Fertility & IVF, US adult women, year unspecified                                                                                                   | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L359](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L359) | 0.05 thousand deaths/year    | Fertility & IVF, US females, year unspecified                                                                                                       | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L360](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L360) | 200 USD million/year NIH     | Fertility & IVF, NIH portfolio, recipient geography unspecified, FY2023 label                                                                       | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L361](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L361) | 2100 USD million VC          | Fertility & IVF, VC rounds, geography unspecified, 2019–24 label                                                                                    | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L383](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L383) | 4200 thousand DALYs/year     | Breast Health & Oncology, US, 2021, age and sex filters unspecified                                                                                 | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L384](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L384) | 4.1 million prevalent cases  | Breast Health & Oncology, US adult women, year unspecified                                                                                          | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L385](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L385) | 43.5 thousand deaths/year    | Breast Health & Oncology, US females, year unspecified                                                                                              | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L386](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L386) | 800 USD million/year NIH     | Breast Health & Oncology, NIH portfolio, recipient geography unspecified, FY2023 label                                                              | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L387](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L387) | 1400 USD million VC          | Breast Health & Oncology, VC rounds, geography unspecified, 2019–24 label                                                                           | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L404](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L404) | 1100 thousand DALYs/year     | Contraception & Family Planning, US, 2021, age and sex filters unspecified                                                                          | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L405](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L405) | 72.0 million prevalent cases | Contraception & Family Planning, US adult women, year unspecified                                                                                   | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L406](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L406) | 0.3 thousand deaths/year     | Contraception & Family Planning, US females, year unspecified                                                                                       | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L407](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L407) | 120 USD million/year NIH     | Contraception & Family Planning, NIH portfolio, recipient geography unspecified, FY2023 label                                                       | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L408](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L408) | 380 USD million VC           | Contraception & Family Planning, VC rounds, geography unspecified, 2019–24 label                                                                    | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L424](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L424) | 5600 thousand DALYs/year     | Women's Mental Health, US, 2021, age and sex filters unspecified                                                                                    | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L425](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L425) | 28.0 million prevalent cases | Women's Mental Health, US adult women, year unspecified                                                                                             | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L426](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L426) | 7.0 thousand deaths/year     | Women's Mental Health, US females, year unspecified                                                                                                 | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L427](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L427) | 340 USD million/year NIH     | Women's Mental Health, NIH portfolio, recipient geography unspecified, FY2023 label                                                                 | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L428](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L428) | 920 USD million VC           | Women's Mental Health, VC rounds, geography unspecified, 2019–24 label                                                                              | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L445](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L445) | 2800 thousand DALYs/year     | Precision Medicine & Genomics, US, 2021, age and sex filters unspecified                                                                            | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L446](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L446) | 12.0 million prevalent cases | Precision Medicine & Genomics, US adult women, year unspecified                                                                                     | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L447](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L447) | 18.0 thousand deaths/year    | Precision Medicine & Genomics, US females, year unspecified                                                                                         | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L448](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L448) | 550 USD million/year NIH     | Precision Medicine & Genomics, NIH portfolio, recipient geography unspecified, FY2023 label                                                         | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L449](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L449) | 760 USD million VC           | Precision Medicine & Genomics, VC rounds, geography unspecified, 2019–24 label                                                                      | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L468](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L468) | 680 thousand DALYs/year      | Sexual Health & Wellness, US, 2021, age and sex filters unspecified                                                                                 | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L469](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L469) | 43.0 million prevalent cases | Sexual Health & Wellness, US adult women, year unspecified                                                                                          | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L470](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L470) | 0.02 thousand deaths/year    | Sexual Health & Wellness, US females, year unspecified                                                                                              | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L471](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L471) | 18 USD million/year NIH      | Sexual Health & Wellness, NIH portfolio, recipient geography unspecified, FY2023 label                                                              | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L472](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L472) | 190 USD million VC           | Sexual Health & Wellness, VC rounds, geography unspecified, 2019–24 label                                                                           | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L491](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L491) | 13500 thousand DALYs/year    | Women's Cardiovascular Disease, US females (code comment), 2021, age filter unspecified                                                             | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L493](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L493) | 44.0 million prevalent cases | Women's Cardiovascular Disease, US adult women, year unspecified                                                                                    | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L495](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L495) | 300 thousand deaths/year     | Women's Cardiovascular Disease, US females, year unspecified                                                                                        | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L496](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L496) | 1200 USD million/year NIH    | Women's Cardiovascular Disease, NIH portfolio, recipient geography unspecified, FY2023 label                                                        | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L498](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L498) | 10 USD million VC            | Women's Cardiovascular Disease, VC rounds, geography unspecified, 2020–25 comment                                                                   | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L517](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L517) | 4800 thousand DALYs/year     | Women's Metabolic Disorders, US females (code comment), 2021, age filter unspecified                                                                | Cause mapping and extract pending | High     | Not available |
| [burdenCapitalGap.ts L519](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L519) | 15.0 million prevalent cases | Women's Metabolic Disorders, US adult women, year unspecified                                                                                       | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L520](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L520) | 42 thousand deaths/year      | Women's Metabolic Disorders, US females, year unspecified                                                                                           | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L521](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L521) | 680 USD million/year NIH     | Women's Metabolic Disorders, NIH portfolio, recipient geography unspecified, FY2023 label                                                           | Exact public evidence pending     | High     | Not available |
| [burdenCapitalGap.ts L523](https://github.com/maekass/Lacuna/blob/e798051dfd616b4c05de0d4847299a8f8d728094/src/lib/valuation/burdenCapitalGap.ts#L523) | 4 USD million VC             | Women's Metabolic Disorders, VC rounds, geography unspecified, 2020–25 comment                                                                      | Exact public evidence pending     | High     | Not available |

## Preset query log

The [route](../src/app/api/clinical-trials/route.ts#L95) uses query.cond and
optional query.spons, pageSize 40, sort LastUpdatePostDate descending and the
[shared projection](../src/lib/ingestion/publicRecords/ctgovClient.ts#L11). Unit
is distinct registry studies, all geographies and years, no status or phase
restriction. Count and access date are unavailable until the live response is
read. Do not turn a failed request into zero. Compare like-for-like by changing
only the condition expression. Keep intervention, biomarker and acronym searches
separate from condition searches. Review sponsor role explicitly.

| Preset                        | Exact condition                                                           | Sponsor query                             | Registry total | Assessment           |
| ----------------------------- | ------------------------------------------------------------------------- | ----------------------------------------- | -------------- | -------------------- |
| nih-cancer                    | breast ovarian cervical endometrial BRCA cancer                           | National Cancer Institute                 | Not available  | Pending paired query |
| breast-gyn-oncology           | breast ovarian cervical endometrial BRCA cancer                           | None                                      | Not available  | Pending paired query |
| pelvic-pain-endometriosis     | endometriosis pelvic pain adenomyosis uterine fibroids                    | None                                      | Not available  | Pending paired query |
| uterine-fibroids              | uterine fibroids leiomyoma heavy menstrual bleeding                       | None                                      | Not available  | Pending paired query |
| infertility-ivf               | infertility IVF assisted reproduction ovulation                           | None                                      | Not available  | Pending paired query |
| contraception-family-planning | contraception contraceptive IUD family planning                           | None                                      | Not available  | Pending paired query |
| maternal-health               | maternal mortality morbidity preeclampsia gestational hypertension        | None                                      | Not available  | Pending paired query |
| pregnancy-postpartum          | pregnancy prenatal postpartum preterm birth delivery recovery             | None                                      | Not available  | Pending paired query |
| perinatal-mental-health       | postpartum depression perinatal depression maternal mental health anxiety | None                                      | Not available  | Pending paired query |
| nih-scd                       | sickle cell anemia hemoglobinopathy                                       | National Heart, Lung, and Blood Institute | Not available  | Pending paired query |
| grail-mced                    | multi-cancer early detection Galleri PATHFINDER                           | GRAIL                                     | Not available  | Pending paired query |
| nci-her2-pertuzumab           | HER2 pertuzumab trastuzumab MATCH                                         | National Cancer Institute                 | Not available  | Pending paired query |
| platinum-resistant-ovarian    | platinum-resistant ovarian relacorilant senaparib PARP                    | None                                      | Not available  | Pending paired query |

## Downstream scope

- Direct readers of the valuation inputs and scores are
  [BurdenCapitalGapValuation](../src/components/BurdenCapitalGapValuation.tsx)
  and [bcgCrosswalk](../src/lib/valuation/bcgCrosswalk.ts).
  [BurdenCapitalGap](../src/components/BurdenCapitalGap.tsx) renders joined
  values. Preserve the separate
  [external capital series](../src/data/burdenCapitalGap.ts) and
  [exit mapping](../src/data/womensHealthExitsResearch.ts).
- [ResearchPage](../src/app/sections/ResearchPage.tsx) and
  [lazyDashboard](../src/app/lazyDashboard.tsx) compose the page. The maternal
  input originates in [oaisCalculator](../src/lib/impact/oaisCalculator.ts)
  through [maternalSurveillance](../src/lib/impact/maternalSurveillance.ts).
  Recheck all relative ranks and crosswalk output together. The stage median has
  an independent input.
- Search by module and field names also found the provenance baseline, ESLint
  config, health-economic platform plan and tests for burdenCapitalGap,
  maternalSurveillance, womensHealthExitsResearch, noSyntheticData,
  heartDiligence and healthEconomics/readiness. These are review surfaces, not
  additional source evidence. Check the separate evidence clinical-trials route
  before changing shared enrollment helpers.

## Proposed reviewer workflow

1. Record acquisition run, query, retrieval time, public URL, source family and
   snapshot hash. Report retrieved pages, unique NCT IDs and duplicates
   separately. A failed acquisition has unknown yield.
2. Compare a candidate against the public registry by exact identifier. Capture
   condition, intervention, population, inclusion criteria, sponsor role,
   status, all phases, enrollment type and dated outcome fields. Flag missing,
   stale, discrepant or inapplicable fields separately.
3. A second reviewer opens the primary source, records field path and decision
   with rationale and date. Quarantine contradictions. Supersede the decision
   when the source changes. Keep enrichment outside verified deals and
   valuation.
4. Measure quality as supported assertions over reviewed assertions, with
   unresolved claims retained in the denominator. Report unique eligible studies
   over screened studies separately. Keep unknown denominators unavailable. No
   quality estimate follows from retrieval volume alone.

Acceptance case for a clinical reviewer. Two pages repeat the same identifier
and describe projected enrollment as completed. The reviewer must see one study
and both sources, retain the registry enrollment type, withhold the actual count
and record the discrepancy. An absent outcome cannot become a negative result.
Independent QA must reproduce the decision from the cited snapshot.

## First impression

[Current headline](../src/lib/site.ts#L16) is “Women's Health M&A Intelligence”.
Candidate descriptions pending live comparison.

- Lacuna helps you explore acquisitions in women’s health and see where deal
  prices are disclosed.
- Lacuna brings women’s health deals and clinical trial searches into one
  research tool.
- Lacuna helps reviewers compare women’s health companies and follow links to
  the evidence behind them.

Proposed order for /research is clinical trial search, study evidence and
discrepancies, related deal dossiers, then methods and limitations. Group
context, equity and specialist tools under optional sections. Keep unsupported
scores off the decision path.

## ELAINE reviewer case for the same change set

The [existing evidence register](../data/cited-year-end-2026/evidence.json) at
key `leonabio-private-placement-2026` came through
[PR 388](https://github.com/maekass/Lacuna/pull/388). This is an audit of stored
assertions. The links below are leads for direct inspection. No new clinical or
financial assertion is accepted here.

| Location                                                                  | What the record says                                                | Evidence status                                                                                                                                                                                                                                        | Severity | Proposed fix after approval                                                                                                            |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Register, trial_status                                                    | ELAINE-3 has a historical RECRUITING label.                         | The [registry record](https://clinicaltrials.gov/api/v2/studies/NCT05696626) was opened 2027-01-01; v2 API reports overallStatus RECRUITING and last update posted 2026-11-13 (ACTUAL). Study-level status does not show individual-site availability. | High     | Match by NCT ID. Retain registry update, retrieval date and site status separately.                                                    |
| Register, prior studies                                                   | ELAINE-1 and ELAINE-2 are prior evidence.                           | No current study result follows from either predecessor.                                                                                                                                                                                               | High     | Keep the studies separate by identifier and design. Do not transfer enrollment or results across studies.                              |
| Register, enrollment and outcomes                                         | The record distinguishes sponsor commentary from registry evidence. | Compare enrollment type, primary endpoint, primary completion and results posted against the dated registry snapshot.                                                                                                                                  | High     | Show planned and actual enrollment separately. Never infer a treatment effect from recruitment or pooled observations.                 |
| Register, initial_share_package_price and prefunded_warrant_package_price | Describes agreement packages.                                       | [Filing, Item 1.01](https://www.sec.gov/Archives/edgar/data/1620463/000119312526507407/lona-20261222.htm) opened 2027-01-01. No live quote established.                                                                                                | High     | Keep each package price, currency and basis separate from a stock price. Withhold unsupported values.                                  |
| Register, series_c_warrant_underlying_shares_max                          | Maximum warrant underlying shares.                                  | No basis here to relabel as issued Class C common stock.                                                                                                                                                                                               | High     | Reconcile initial issuance, pre-funded and Series C warrant terms separately. Require exercise evidence before counting issued shares. |
| Register, closed_date                                                     | No closing date recorded.                                           | A financing announcement cannot establish settlement, cash balance or runway.                                                                                                                                                                          | High     | Check subsequent public filings before updating status. Keep financing outside deal prices and clinical endpoints.                     |

For independent acceptance, introduce a stale acquisition snapshot that differs
from the current registry. Require both dated values in review history, block
automatic promotion and show the exact conflict. If the registry is unavailable,
preserve the prior snapshot as historical only. Require a second reviewer to
reproduce the field comparisons from public sources. Stop before application
changes, live acquisition or data promotion until Phase 1 approval.

## Decision replay for an evidence reviewer

Start with a decision and a cutoff. Could a reviewer use this record to route a
site inquiry, update a clinical milestone or count financing proceeds? Keep a
separate answer for each. Show the previous claim, new claim, exact source
location, first public date, retrieval date and the evidence that would change
the answer. Never backfill a historical decision with a later disclosure.

For ELAINE-3, the ClinicalTrials.gov v2 API record opened on 2027-01-01 reported
overallStatus RECRUITING, last update posted 2026-11-13 (ACTUAL), target
enrollment 600 (ESTIMATED), primary completion 2027-04 (ESTIMATED), and no
results posted. The page view showing Last Update Posted 2026-06-22 was stale.
Study-level recruitment status does not show individual-site availability. The
SEC 8-K Item 1.01 was also opened on 2027-01-01; its financing terms remain
separate from clinical status and live share pricing.

[Study record](https://clinicaltrials.gov/study/NCT05696626)

### Alternatives and research sets

Trialtrove offers trial benchmarking. Evaluate models development risk.
TrialsTracker monitors reporting. Test whether showing the exact change that
invalidates a diligence assumption helps reviewers more than a dated alert
linking to the same sources. These product descriptions do not establish feature
exclusivity.

[Trialtrove](https://citeline.com/products-services/trialtrove/)

[Evaluate](https://www.evaluate.com/thought-leadership/evaluate-omnium-ptrs-white-paper/)

[TrialsTracker](https://fdaaa.trialstracker.net/)

Use AACT snapshots for historical cohorts and registry history for individual
changes. Match SEC submissions to filings by accession and check the actual
exhibit. Join by legal entity, asset rights and effective date. A sponsor name
alone cannot prove ownership. Compare protocol and publication endpoints, time
frames and populations. Check amendments before calling a difference an error.

[AACT](https://aact.ctti-clinicaltrials.org/landing)

[SEC submissions](https://www.sec.gov/search-filings/edgar-application-programming-interfaces)

[Protocol and publication cohort](https://pubmed.ncbi.nlm.nih.gov/28535887/)

### Learning from errors without self-certification

Freeze the source set and expected decisions before scoring. Include missing
results, discontinued programs, sponsor transfers and unchanged controls. Group
related trials, issuers and syndicated sources together before splitting
development and unseen cases. Count Bright Data copies of one release as one
source family. Report retrieval volume separately from corroborated fields.

For each miss, log the old answer, counterexample, alternative explanation and
reviewer ruling. Give the author the failed development case and a previously
correct control. Keep unseen cases and answers private. A different reviewer
must reproduce both decisions and test the revision on fresh cases. Retire
exposed cases to the regression suite. Preserve dissent and unresolved items.

Example failure case. A missing enrollment type must leave actual enrollment
unknown. The control retains an explicitly reported actual count. A combined
phase must retain both phases. A warrant grant alone must never increase issued
shares.

Randomize comparable cases between the alert and the proposed review view.
Measure unsupported acceptances per accepted claim, correct decisions per
eligible case, abstentions and median review time. Report counts by source and
missingness. Withhold promotion if any unsupported claim enters verified data, a
control regresses or independent adjudication is missing. A faster review that
abstains on every difficult case fails the coverage comparison.

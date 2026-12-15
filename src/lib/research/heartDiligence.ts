/**
 * HEART-aligned catalytic diligence for two public maternal-health cases.
 *
 * Placements restate the published Rhia Ventures HEART continuum (1–4) as a
 * descriptive reading of cited pages. They are not a Rhia score, a forecast,
 * a valuation input, or investment advice. Company-reported percentages
 * without a methods record stay below 4. Conflicting figures are not averaged.
 *
 * Lifecycle Capital instrument rows follow Rhia's capital-strategies page and
 * the 2026 Lifecycle Capital fact sheet. Where Lacuna asks a stage question
 * the fact sheet does not name, the row says so.
 */

import { investorPortfolio } from "@/lib/data/portfolios";

const foregroundInvestorName = investorPortfolio("foreground").investorName;

export const HEART_RUBRIC_LABEL =
  "Descriptive Diligence Rubric — Not Investment Advice";

export const HEART_NON_FORECAST =
  "Not a forecast. Not a Rhia Ventures score. Not an input to deal economics, valuation, or an exit prediction.";

/** Review date for company pages and press cited in this catalog. */
export const HEART_RECORD_REVIEWED_AT = "2026-12-07";

export type HeartCaseId = "mae" | "millie";

export type HeartPillarId =
  | "outcomes"
  | "systems"
  | "access"
  | "affordability";

export type HeartInstrumentId =
  | "recoverable-grant"
  | "concessionary-debt"
  | "revenue-based"
  | "catalyzing-equity";

export type HeartPlacement = 1 | 2 | 3 | 4;

export type HeartDisclosure = "announcement" | "statement" | "not-disclosed";

export type HeartEvidenceKind = "source" | "interpretation" | "limitation";

export interface HeartCitation {
  id: string;
  label: string;
  href: string;
  supports: string;
}

export interface HeartContinuumStep {
  placement: HeartPlacement;
  label: string;
  meaning: string;
}

export interface HeartPillarDefinition {
  id: HeartPillarId;
  title: string;
  heartIndicator: string;
  evaluates: string;
}

export interface HeartPillarPlacement {
  pillarId: HeartPillarId;
  placement: HeartPlacement;
  /**
   * Level 4 requires a methods or equity result Lacuna can inspect.
   * A company-reported percentage alone does not set this.
   */
  inspectableResult: boolean;
  question: string;
  observed: string;
  requiredEvidence: string;
  explicitUncertainty: string;
  decision: string;
}

export interface HeartEvidenceLayer {
  id: string;
  kind: HeartEvidenceKind;
  label: string;
  detail: string;
}

export interface HeartUncertaintyFacet {
  id: string;
  label: string;
  detail: string;
}

export interface HeartUnitFact {
  id: string;
  label: string;
  disclosure: HeartDisclosure;
  statement: string;
}

export interface HeartCatalogIdentity {
  companyId: string;
  stage: string;
  sector: string;
}

export interface HeartCaseStudy {
  id: HeartCaseId;
  name: string;
  contextLead: string;
  catalog: HeartCatalogIdentity;
  citationIds: readonly string[];
  questionTitle: string;
  questionBody: string;
  questionContext: string;
  evidenceTitle: string;
  evidenceBody: string;
  evidenceLayers: readonly HeartEvidenceLayer[];
  primaryCitationId: string;
  uncertainty: string;
  uncertaintyFacets: readonly HeartUncertaintyFacet[];
  decisionTitle: string;
  decisionBody: string;
  unitFacts: readonly HeartUnitFact[];
  pillars: readonly HeartPillarPlacement[];
  openedInstrumentIds: readonly HeartInstrumentId[];
  instrumentNotes: Partial<Record<HeartInstrumentId, string>>;
}

export interface HeartInstrument {
  id: HeartInstrumentId;
  name: string;
  publishedUse: string;
  stageQuestion: string;
  unitEconomicsQuestion: string;
  evidenceRequired: string;
  explicitUncertainty: string;
  citationIds: readonly string[];
}

export const HEART_CONTINUUM: readonly HeartContinuumStep[] = [
  {
    placement: 1,
    label: "No equity advance",
    meaning:
      "The public record describes care comparable to usual care, or weaker, on equity.",
  },
  {
    placement: 2,
    label: "Disparity noted",
    meaning:
      "A disparity is acknowledged. The record does not describe a plan to address it.",
  },
  {
    placement: 3,
    label: "Result not inspectable",
    meaning:
      "A plan or operating model is public. Stratified or equity results Lacuna can inspect are not.",
  },
  {
    placement: 4,
    label: "Inspectable result",
    meaning:
      "Equity is in the model and a public methods record shows the result. A higher placement is not a better investment.",
  },
];

export const HEART_PLACEMENT_RULE =
  "Company-reported percentages without a methods record stay at 3. Conflicting figures stay unresolved. They are not averaged, and missing results are not treated as zero or as a negative finding.";

export const HEART_PILLARS: readonly HeartPillarDefinition[] = [
  {
    id: "outcomes",
    title: "Clinical & Maternal Outcomes",
    heartIndicator: "Outcomes Oriented",
    evaluates:
      "Stratified clinical endpoints and maternal or reproductive morbidity reduction for underserved populations.",
  },
  {
    id: "systems",
    title: "Systems Change & Care Delivery",
    heartIndicator: "Systems Change",
    evaluates:
      "Culturally affirming care, community-rooted delivery such as birth centers and clinics, and provider diversity.",
  },
  {
    id: "access",
    title: "Access & Capacity",
    heartIndicator: "Access to Care",
    evaluates:
      "Geographic reach, including maternal care deserts, telehealth or hybrid scale, and clinician bottlenecks.",
  },
  {
    id: "affordability",
    title: "Affordability & Medicaid Viability",
    heartIndicator: "Affordability of Care",
    evaluates:
      "Medicaid reimbursement coverage, out-of-pocket burden, and prior-authorization friction. Payer Ops benchmarks stay sector context.",
  },
];

export const HEART_CITATIONS: readonly HeartCitation[] = [
  {
    id: "mae-site",
    label: "Mae — homepage",
    href: "https://meetmae.com/",
    supports:
      "Company-reported C-section and preterm figures, utilization, and state count. Reviewed 2026-12-07.",
  },
  {
    id: "mae-about",
    label: "Mae — about",
    href: "https://meetmae.com/about",
    supports:
      "Company-reported outcome figures and the Dr. May Edward Chinn naming. Reviewed 2026-12-07.",
  },
  {
    id: "mae-partners",
    label: "Mae — health plans",
    href: "https://meetmae.com/partners",
    supports:
      "Company description of Medicaid registration, coverage, and plan contracting. Reviewed 2026-12-07.",
  },
  {
    id: "mae-inc",
    label: "Inc. — Maya Hardigan interview",
    href:
      "https://www.inc.com/chris-stokel-walker/the-12-billion-problem-no-one-talks-about-what-happens-to-moms-after-delivery/91365422",
    supports:
      "14 Jul 2026 interview: 11 states, 400+ community birth workers, and company-reported outcome changes.",
  },
  {
    id: "mae-nih",
    label: "HHS TAGGS — R43MD020238",
    href:
      "https://taggs.hhs.gov/Detail/AwardDetail?arg_AwardNum=R43MD020238&arg_ProgOfficeCode=56",
    supports:
      "NIH abstract: Medicaid plan contracts, a 6-state footprint, and a different C-section claim. Performance start 17 Sep 2025.",
  },
  {
    id: "mae-launch",
    label: "Business Wire — Mae launch",
    href:
      "https://www.businesswire.com/news/home/20210908005314/en/Maternal-Health-Platform-Mae-Launches-with-%241.3M",
    supports: "8 Sep 2021 pre-seed announcement of $1.3 million.",
  },
  {
    id: "millie-fierce",
    label: "Fierce Healthcare — Millie Series A",
    href:
      "https://www.fiercehealthcare.com/providers/mille-pockets-12m-expand-midwife-led-maternity-care-and-open-new-clinics",
    supports:
      "21 Feb 2025: round size, Berkeley clinic, hybrid team, and commercial plus Medicaid acceptance.",
  },
  {
    id: "millie-blog",
    label: "Millie — Series A note",
    href:
      "https://www.millieclinic.com/blog/millie-secures-12m-series-a-to-continue-closing-gaps-in-maternal-healthcare",
    supports:
      "Company note on the Series A, Foreground Capital, and commercial and Medicaid acceptance.",
  },
  {
    id: "millie-techcrunch",
    label: "TechCrunch — Millie Series A",
    href:
      "https://techcrunch.com/2025/02/26/maternity-clinic-millie-nabs-12m-series-a-from-an-all-star-all-female-class-of-vcs/",
    supports:
      "26 Feb 2025 round coverage. Also cited on verified catalog company c81.",
  },
  {
    id: "millie-founder-capex",
    label: "Anu Sharma — clinic launch statement",
    href:
      "https://www.linkedin.com/posts/anu-sharma-b169b12_the-case-for-the-physical-clinic-activity-7230043053846118401-Uui0",
    supports:
      "Founder statement: first clinic about $175,000, of which about $90,000 was capex. Not an audit.",
  },
  {
    id: "millie-coyote",
    label: "Coyote Ventures — why we invested",
    href: "https://www.coyote.ventures/blog/sjcv4121udsns6kydreghodydbq3vn",
    supports:
      "Investor note: 15% of patients covered by Medicaid. Not a claims file.",
  },
  {
    id: "millie-peel",
    label: "The Peel — Anu Sharma",
    href: "https://www.thespl.it/p/the-us-maternity-care-crisis",
    supports:
      "28 May 2024: CEO describes bundled episode payment as maternity reimbursement design. Not a Millie fee schedule.",
  },
  {
    id: "rhia-heart",
    label: "Rhia Ventures — HEART framework",
    href: "https://rhiaventures.org/systems-change/heart/",
    supports:
      "Published HEART diligence tool for early- to growth-stage companies with some pilot data.",
  },
  {
    id: "rhia-tools",
    label: "Rhia Ventures — tools",
    href: "https://rhiaventures.org/systems-change/tools/",
    supports:
      "Landing page for the HEART investor frameworks, including the diligence tool.",
  },
  {
    id: "heart-tool",
    label: "HEART diligence tool for investors (2023)",
    href:
      "https://rhiaventures.org/wp-content/uploads/2023/06/Diligence-Tool-for-Investors-RV.pdf",
    supports:
      "June 2023 continuum: four indicators and placements 1–4. Lacuna paraphrases; it does not reproduce the worksheets.",
  },
  {
    id: "rhia-capital",
    label: "Rhia Ventures — capital strategies",
    href: "https://rhiaventures.org/capital-strategies/",
    supports:
      "Lifecycle Capital as catalytic capital, beside RH Capital venture equity.",
  },
  {
    id: "lifecycle-factsheet",
    label: "Lifecycle Capital fact sheet (July 2026)",
    href:
      "https://rhiaventures.org/wp-content/uploads/2026/07/Rhia_Ventures_Lifecycle_Capital_FactSheet_Updated.pdf",
    supports:
      "Seeding, scaling, and sustaining tools, including concessionary debt, revenue-based financing, and recoverable grants.",
  },
  {
    id: "rhia-impact-2021",
    label: "Rhia Ventures — 2021 impact report",
    href:
      "https://rhiaventures.org/wp-content/uploads/2023/01/RV_2021_Impact_Report.pdf",
    supports:
      "Recoverable grant to Cirqle before a later RH Capital equity investment.",
  },
];

const maePillars: readonly HeartPillarPlacement[] = [
  {
    pillarId: "outcomes",
    placement: 3,
    inspectableResult: false,
    question:
      "Are stratified maternal endpoints public for underserved pregnancies?",
    observed:
      "The company site and Inc. (14 Jul 2026) report a 26% reduction in C-section rates among doula-engaged members, in a Black and Medicaid framing. The NIH abstract reports greater than 30% versus a national baseline for Black mothers. No methods table is attached.",
    requiredEvidence:
      "Stratified trial enrollment, with denominator, comparator, and endpoint definition.",
    explicitUncertainty:
      "26% and greater than 30% are unresolved. Neither figure is an inspectable stratified table.",
    decision:
      "Leave the placement at 3. Do not average the two figures into a level-4 result.",
  },
  {
    pillarId: "systems",
    placement: 3,
    inspectableResult: false,
    question:
      "Does the record show culturally affirming, community-rooted delivery, and who provides it?",
    observed:
      "The site describes equity-centered doula support, care coordinators, and doula billing. Inc. reports more than 400 community birth workers. Workforce composition is not tabulated.",
    requiredEvidence:
      "A provider roster or diversity record, a credentialing pathway, and the community role in the model.",
    explicitUncertainty:
      "Birth-worker counts are company-reported. An independent workforce evaluation is not in the record.",
    decision:
      "Ask for the credentialing and doula-payment record before a level-4 systems placement.",
  },
  {
    pillarId: "access",
    placement: 3,
    inspectableResult: false,
    question:
      "Does reach include maternal care deserts, hybrid scale, and a smaller clinician bottleneck?",
    observed:
      "Multi-state doula access is claimed: 11 states in Inc., 12 on the company site, and 6 in the NIH abstract. Delivery is digital plus community doulas, not a clinic chain. Desert overlap is not mapped.",
    requiredEvidence:
      "A state go-live list and a maternal-care-desert or rural coverage crosswalk.",
    explicitUncertainty:
      "The state count conflicts. Desert reach and clinician-bottleneck reduction are undisclosed.",
    decision:
      "Reconcile the footprint before describing scale. Desert coverage stays an open question.",
  },
  {
    pillarId: "affordability",
    placement: 3,
    inspectableResult: false,
    question:
      "Are Medicaid payment, out-of-pocket burden, and prior-authorization friction documented?",
    observed:
      "The health-plan page says Mae is a Medicaid-registered provider and that covered members are not billed for doula support. The NIH abstract describes contracts with 13 Medicaid plans. No fee schedule or prior-authorization rate is published.",
    requiredEvidence:
      "Medicaid fee schedule verification, member out-of-pocket terms, and prior-authorization experience.",
    explicitUncertainty:
      "State-by-state Medicaid doula reimbursement rate variance and credentialing lag times are unverified. Payer Ops prior-authorization benchmarks are sector context, not Mae's rate.",
    decision:
      "Verify billing codes on a state fee schedule. Do not copy Payer Ops simulator outputs into this placement.",
  },
];

const milliePillars: readonly HeartPillarPlacement[] = [
  {
    pillarId: "outcomes",
    placement: 3,
    inspectableResult: false,
    question:
      "Are C-section or morbidity endpoints stratified for Millie patients?",
    observed:
      "The model pairs midwives with OB/GYN support. Fierce quotes the CEO on midwifery and lower C-section rates as general practice. No Millie rate, denominator, or stratification is in the sources used here.",
    requiredEvidence:
      "Stratified trial or clinic enrollment with a C-section or morbidity endpoint and a comparator.",
    explicitUncertainty:
      "A Millie endpoint table is missing. That absence is not a rate, and it is not a finding that outcomes are poor.",
    decision: "Keep the placement at 3 until an endpoint table is public.",
  },
  {
    pillarId: "systems",
    placement: 3,
    inspectableResult: false,
    question:
      "Does the record show community-rooted delivery and midwife, doula, and physician integration?",
    observed:
      "Fierce describes midwives, doulas, and physicians, hospital birth partnerships, and a hybrid clinic. These sources do not document community governance or a provider-diversity result.",
    requiredEvidence:
      "Care-team composition, community partnership terms, and a provider-diversity record.",
    explicitUncertainty:
      "Midwife and doula integration is described. Cultural affirmation and workforce diversity are not shown.",
    decision:
      "Ask for the care-team record before a level-4 systems placement.",
  },
  {
    pillarId: "access",
    placement: 3,
    inspectableResult: false,
    question:
      "Does reach include maternal care deserts, hybrid capacity, and relief of the clinician bottleneck?",
    observed:
      "One operating clinic in Berkeley, a South Bay clinic planned with Good Samaritan Hospital (Fierce, Feb 2025), plus virtual visits and remote monitoring. These sources do not identify either site as a maternal care desert.",
    requiredEvidence:
      "A site list with capacity and a maternal-care-desert crosswalk.",
    explicitUncertainty:
      "Scale is one clinic plus an announced second site. Desert reach and bottleneck reduction are not shown.",
    decision:
      "Map sites to a desert definition before describing geographic equity.",
  },
  {
    pillarId: "affordability",
    placement: 3,
    inspectableResult: false,
    question:
      "Are Medicaid reimbursement, out-of-pocket burden, and prior-authorization friction documented?",
    observed:
      "Fierce and the company blog say Millie accepts commercial insurance and Medicaid. An investor note says 15% of patients are covered by Medicaid. The CEO describes bundled episode payment as design context, not as a published fee schedule.",
    requiredEvidence:
      "Medicaid fee schedule verification, member cost share, and prior-authorization requirements.",
    explicitUncertainty:
      "Clinic unit-level payback period across varying state Medicaid bundled-payment fee schedules is unverified. Payer Ops prior-authorization figures are not Millie's.",
    decision:
      "Obtain the payer contract. Do not treat acceptance of Medicaid as a rate or a payback period.",
  },
];

export const HEART_CASES: readonly HeartCaseStudy[] = [
  {
    id: "mae",
    name: "Mae",
    contextLead:
      "Community-based maternal health and a Medicaid doula platform.",
    catalog: {
      companyId: "c143",
      stage: "Private (Seed)",
      sector: "Maternal Health",
    },
    citationIds: [
      "mae-site",
      "mae-about",
      "mae-partners",
      "mae-inc",
      "mae-nih",
      "mae-launch",
    ],
    questionTitle: "What can the public record establish about Mae?",
    questionBody:
      "Whether culturally competent, Medicaid-oriented doula care has inspectable maternal outcomes, and which catalytic instrument question that record opens.",
    questionContext:
      "Community-based doula support for Black and Medicaid-covered pregnancies. State counts in the public record do not agree.",
    evidenceTitle: "What the cited pages state",
    evidenceBody:
      "Public pages report outcome changes for doula-engaged members. The figures do not agree, and none of these sources includes a methods table Lacuna can inspect.",
    evidenceLayers: [
      {
        id: "mae-site-layer",
        kind: "source",
        label: "Company site",
        detail:
          "meetmae.com and the about page, reviewed 7 Dec 2026, report a 26% reduction in C-section rates, a 41% reduction in preterm birth, 72% doula utilization, and 12 states. The health-plan page says Mae is a Medicaid-registered provider and that doula support is covered by Medicaid and individual plans.",
      },
      {
        id: "mae-inc-layer",
        kind: "source",
        label: "Inc. interview",
        detail:
          "Inc., 14 Jul 2026, quotes Maya Hardigan on more than 400 community birth workers across 11 states, and a 26% reduction in C-section rates and a 41% reduction in preterm birth among the doula-engaged population. The interview frames the work around Black and Medicaid-covered mothers.",
      },
      {
        id: "mae-nih-layer",
        kind: "source",
        label: "NIH abstract",
        detail:
          "HHS TAGGS award R43MD020238, performance start 17 Sep 2025: culturally competent digital support and community doula care for Black maternal health in Medicaid. The abstract claims more than 1,400 mothers, contracts with 13 Medicaid plans across 6 states, and greater than 30% reductions in non-medically necessary C-sections and preterm births versus a national baseline for Black mothers. Its “by the end of 2024” operational aim predates that performance start.",
      },
      {
        id: "mae-capital-layer",
        kind: "source",
        label: "Disclosed capital",
        detail:
          `Business Wire, 8 Sep 2021: $1.3 million pre-seed at launch. Lacuna's ${foregroundInvestorName} portfolio notes record a later seed with the amount undisclosed. The verified catalog lists Mae as Private (Seed), company c143.`,
      },
      {
        id: "mae-reading",
        kind: "interpretation",
        label: "Reading",
        detail:
          "These are company statements and a grant abstract. They are not a peer-reviewed stratified trial in this workspace.",
      },
      {
        id: "mae-limit",
        kind: "limitation",
        label: "Record limit",
        detail:
          "Effect size and geography conflict. Fee schedules, credentialing lag, and a denominator are absent.",
      },
    ],
    primaryCitationId: "mae-site",
    uncertainty:
      "The C-section claim is not one number. The company site and Inc. report 26% among engaged members, including Black expectant mothers in the interview's framing. The NIH abstract reports greater than 30% against a national baseline for Black mothers. State footprint is 6, 11, or 12 depending on the source. State-by-state Medicaid doula reimbursement rate variance and credentialing lag times are unverified.",
    uncertaintyFacets: [
      {
        id: "mae-conflict",
        label: "Conflicting sources",
        detail:
          "26% versus greater than 30%, and 6 versus 11 versus 12 states. The comparators are not the same.",
      },
      {
        id: "mae-missing",
        label: "Missing evidence",
        detail:
          "Stratified enrollment, comparator, and denominator are not in the record.",
      },
      {
        id: "mae-coverage",
        label: "Coverage limitations",
        detail:
          "State-by-state Medicaid doula reimbursement rate variance and credentialing lag times are unverified.",
      },
    ],
    decisionTitle: "What diligence step is justified?",
    decisionBody:
      `Reconcile the outcome figures and obtain a methods record and state fee schedules before a level-4 outcomes placement. Revenue-based financing is the published Lifecycle Capital tool for payer expansion, and catalyzing equity is the existing ${foregroundInvestorName} (RH Capital Funds) relationship in the catalog. Those are the instrument questions this record opens. They are not a financing recommendation.`,
    unitFacts: [
      {
        id: "mae-preseed",
        label: "Pre-seed",
        disclosure: "announcement",
        statement: "$1.3 million at launch (Business Wire, 8 Sep 2021).",
      },
      {
        id: "mae-seed",
        label: "Later seed",
        disclosure: "not-disclosed",
        statement:
          `Lacuna's ${foregroundInvestorName} portfolio notes record a later seed. The amount is not disclosed.`,
      },
      {
        id: "mae-cashflow",
        label: "Payer cash flow",
        disclosure: "not-disclosed",
        statement:
          "MCO reimbursement is described. Timing, take-rate, and contracted cash flow are not.",
      },
      {
        id: "mae-oop",
        label: "Member out-of-pocket",
        disclosure: "not-disclosed",
        statement:
          "The site says covered members are not billed for doula support. A fee schedule is not attached.",
      },
    ],
    pillars: maePillars,
    openedInstrumentIds: ["revenue-based", "catalyzing-equity"],
    instrumentNotes: {
      "revenue-based":
        "Medicaid MCO reimbursement is described and cash-flow timing is not. Revenue-based financing is the Lifecycle Capital scaling tool for payer expansion. Fit is the question.",
      "catalyzing-equity":
        `The $1.3 million pre-seed is disclosed and Mae is in the cited RH Capital Funds portfolio, managed by ${foregroundInvestorName}. Later seed proceeds, valuation, and any acquirer are not disclosed. The Deals workspace lists historical transactions only.`,
    },
  },
  {
    id: "millie",
    name: "Millie",
    contextLead: "Tech-enabled midwifery and a collaborative maternity clinic.",
    catalog: {
      companyId: "c81",
      stage: "Private (Series A)",
      sector: "Maternal Health",
    },
    citationIds: [
      "millie-fierce",
      "millie-blog",
      "millie-techcrunch",
      "millie-founder-capex",
      "millie-coyote",
      "millie-peel",
    ],
    questionTitle: "What can the public record establish about Millie?",
    questionBody:
      "Whether a hybrid midwife-and-OB clinic has inspectable maternal outcomes and clinic-level economics, and which catalytic instrument question that record opens.",
    questionContext:
      "Brick-and-mortar plus virtual maternity care, pairing midwives with OB/GYN support for birth in partner hospitals.",
    evidenceTitle: "What the cited pages state",
    evidenceBody:
      "Coverage confirms an operating hybrid clinic, payer acceptance, and a Series A. It does not include a Millie morbidity table or a payback period.",
    evidenceLayers: [
      {
        id: "millie-fierce-layer",
        kind: "source",
        label: "Fierce Healthcare",
        detail:
          "21 Feb 2025: $12 million Series A, nearly $19 million raised, Berkeley clinic since 2022, about 2,000 patients and hundreds of deliveries, midwives with doula and physician support, in-person plus virtual care and remote monitoring, and commercial plans and Medicaid. A South Bay clinic was planned with Good Samaritan Hospital (HCA). The CEO said unit economics were solved. The article does not give the figure. Midwifery is described as associated with lower C-section rates in general. That is not a Millie rate.",
      },
      {
        id: "millie-round-layer",
        kind: "source",
        label: "Round announcements",
        detail:
          "The company blog names TMV and Foreground Capital as co-leads and says Millie accepts commercial insurance and Medicaid. TechCrunch, 26 Feb 2025, covers the same round and is already cited on verified catalog company c81, Private (Series A).",
      },
      {
        id: "millie-capex-layer",
        kind: "source",
        label: "Founder capex statement",
        detail:
          "Anu Sharma stated that the first clinic launched in under four months for about $175,000, of which about $90,000 was capex. That is a founder statement, not an audit.",
      },
      {
        id: "millie-mix-layer",
        kind: "source",
        label: "Payer mix and bundles",
        detail:
          "Coyote Ventures, an investor, says 15% of patients are covered by Medicaid and describes MCO expansion as future work. On The Peel (28 May 2024) the CEO describes bundled episode payment as the reimbursement design that makes a maternity model plannable. That is not a published Millie fee schedule.",
      },
      {
        id: "millie-reading",
        kind: "interpretation",
        label: "Reading",
        detail:
          "Clinic capex and a partial payer mix are described. Outcomes and payback are not.",
      },
      {
        id: "millie-limit",
        kind: "limitation",
        label: "Record limit",
        detail:
          "No stratified morbidity table and no unit-level payback are in these sources.",
      },
    ],
    primaryCitationId: "millie-fierce",
    uncertainty:
      "Clinic unit-level payback period across varying state Medicaid bundled-payment fee schedules is unverified. No Millie C-section or morbidity rate is in these sources. Do not import another program's percentage.",
    uncertaintyFacets: [
      {
        id: "millie-missing-endpoint",
        label: "Missing evidence",
        detail:
          "A Millie endpoint table, with denominator and comparator, is not in the record.",
      },
      {
        id: "millie-payback",
        label: "Coverage limitations",
        detail:
          "Clinic unit-level payback period across varying state Medicaid bundled-payment fee schedules is unverified.",
      },
      {
        id: "millie-mix",
        label: "Conflicting sources",
        detail:
          "Medicaid acceptance is in company and press coverage. The 15% mix is an investor statement, not a claims file.",
      },
    ],
    decisionTitle: "What diligence step is justified?",
    decisionBody:
      `Obtain the clinic budget, payer contracts, and an endpoint table before treating concessionary debt or a PRI as a fit, and before reading the Series A as an exit. Catalyzing equity is the disclosed venture round, including ${foregroundInvestorName}. Concessionary debt is the open infrastructure question. This is not a financing recommendation.`,
    unitFacts: [
      {
        id: "millie-series-a",
        label: "Series A and total",
        disclosure: "announcement",
        statement:
          "$12 million Series A and nearly $19 million total (Fierce Healthcare, 21 Feb 2025; company blog).",
      },
      {
        id: "millie-capex",
        label: "First-clinic launch",
        disclosure: "statement",
        statement:
          "Founder statement: under four months, about $175,000, of which about $90,000 was capex. Not an audit.",
      },
      {
        id: "millie-payback",
        label: "Unit payback",
        disclosure: "not-disclosed",
        statement: "Clinic unit-level payback is not disclosed.",
      },
      {
        id: "millie-solved",
        label: "Unit-economics claim",
        disclosure: "statement",
        statement:
          "The CEO told Fierce Healthcare the practice had solved unit economics. No figure was published.",
      },
      {
        id: "millie-mix",
        label: "Medicaid mix",
        disclosure: "statement",
        statement:
          "Investor note: 15% of patients covered by Medicaid (Coyote Ventures). Not a claims file.",
      },
    ],
    pillars: milliePillars,
    openedInstrumentIds: ["concessionary-debt", "catalyzing-equity"],
    instrumentNotes: {
      "concessionary-debt":
        "A founder statement puts first-clinic capex near $90,000 inside a launch of about $175,000. Payback and any debt terms are not disclosed. Concessionary debt or a PRI is the infrastructure question, not a recommendation.",
      "catalyzing-equity":
        `The $12 million Series A includes ${foregroundInvestorName}, which manages RH Capital Funds I and II. The verified catalog still lists Millie as private. Historical deals are not an exit path.`,
    },
  },
];

export const HEART_INSTRUMENTS: readonly HeartInstrument[] = [
  {
    id: "recoverable-grant",
    name: "Recoverable Grants",
    publishedUse:
      "The July 2026 Lifecycle Capital fact sheet lists recoverable grants as a sustaining tool, with long-term guarantees, and as capital the strategy can accept. Rhia's 2021 impact report describes a recoverable grant to Cirqle before a later RH Capital equity investment.",
    stageQuestion:
      "Pre-seed, clinical validation, and Medicaid pilots are the question Lacuna asks of this row. The fact sheet does not label recoverable grants as a pre-seed instrument. That difference stays explicit.",
    unitEconomicsQuestion:
      "Repayment depends on terms that are usually undisclosed. Neither case in this view has a disclosed recoverable grant.",
    evidenceRequired:
      "A public award, grant letter, or impact-report line that names the recoverable grant and the pilot it funds.",
    explicitUncertainty:
      "Repayment triggers, and whether either case holds a recoverable grant, are not in this record. The fact sheet's sustaining label and a pre-seed reading are not the same statement.",
    citationIds: ["lifecycle-factsheet", "rhia-impact-2021", "rhia-capital"],
  },
  {
    id: "concessionary-debt",
    name: "Concessionary Debt / PRIs",
    publishedUse:
      "The fact sheet lists concessionary debt as a scaling tool for enterprises expanding to new geographies, populations, or payers, and low-cost loans as capital it can accept. Birth centers, midwifery practices, and clinics are in the stated target market. PRI (program-related investment) is Lacuna's plain-language pairing with that concessionary debt. The fact sheet does not use the label PRI.",
    stageQuestion:
      "Community birth centers, clinic working capital, and capex are the operating uses this row is meant to test.",
    unitEconomicsQuestion:
      "Capex and working capital are the questions. A clinic launch cost is not a payback period.",
    evidenceRequired:
      "A capex or working-capital budget and a debt term sheet, loan, or PRI letter, plus the payer contract repayment would use.",
    explicitUncertainty:
      "Interest, covenants, and clinic unit-level payback across state Medicaid fee schedules are unverified. PRI is not a label on the Lifecycle Capital fact sheet.",
    citationIds: ["lifecycle-factsheet", "rhia-capital"],
  },
  {
    id: "revenue-based",
    name: "Revenue-Based Financing",
    publishedUse:
      "The fact sheet lists revenue-based financing as a scaling tool for enterprises expanding to new geographies, populations, or payers.",
    stageQuestion:
      "Post-revenue digital health or care navigation is the stage question. Predictable payer cash flow is what the row asks, not what it finds.",
    unitEconomicsQuestion:
      "Contracted MCO cash flow would be the input. A coverage claim is not a payment history.",
    evidenceRequired:
      "Medicaid fee schedule verification, or another contracted payment history. Enrollment figures are not a substitute for cash flow.",
    explicitUncertainty:
      "State-by-state Medicaid billing codes, take-rate, and cash-flow timing are unverified. Predictable payer cash flow is the question, not a finding.",
    citationIds: ["lifecycle-factsheet", "rhia-capital"],
  },
  {
    id: "catalyzing-equity",
    name: "Catalyzing Equity",
    publishedUse:
      "RH Capital is the venture-equity strategy beside Lifecycle Capital. The fact sheet describes Fund I (2018–2020) and Fund II (2020–2025). The capital-strategies page describes the same equity fund. Lacuna's verified deals file is the historical transaction record.",
    stageQuestion:
      "Seed or Series A is the stage question. Historical sector transactions in Deals are context for who has bought in the category. They are not a predicted buyer.",
    unitEconomicsQuestion:
      "Use the disclosed round when one exists. Valuation, hold period, and acquirer are separate facts and are often absent.",
    evidenceRequired:
      "A round announcement that names the investors, and the verified deals file for historical sector transactions.",
    explicitUncertainty:
      "An equity round does not name an acquirer, a date, or a return. Round amounts and valuations that were not disclosed stay undisclosed.",
    citationIds: ["rhia-capital", "lifecycle-factsheet"],
  },
];

export const HEART_FRAMEWORK_CITATION_IDS: readonly string[] = [
  "rhia-heart",
  "rhia-tools",
  "heart-tool",
  "rhia-capital",
  "lifecycle-factsheet",
];

const DISCLOSURE_LABELS: Record<HeartDisclosure, string> = {
  announcement: "Disclosed figure",
  statement: "Founder or investor statement",
  "not-disclosed": "Not disclosed",
};

/** Human label for a unit-economics disclosure badge. */
export function heartDisclosureLabel(disclosure: HeartDisclosure): string {
  return DISCLOSURE_LABELS[disclosure];
}

/** Continuum step for a placement. */
export function heartContinuumStep(
  placement: HeartPlacement,
): HeartContinuumStep {
  const step = HEART_CONTINUUM.find((item) => item.placement === placement);
  if (!step) {
    throw new Error(`Unknown HEART placement: ${placement}`);
  }
  return step;
}

/** Case by id. */
export function heartCaseById(id: HeartCaseId): HeartCaseStudy {
  const found = HEART_CASES.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown HEART case: ${id}`);
  }
  return found;
}

/** Instrument by id. */
export function heartInstrumentById(id: HeartInstrumentId): HeartInstrument {
  const found = HEART_INSTRUMENTS.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown HEART instrument: ${id}`);
  }
  return found;
}

/** Citation by id. */
export function heartCitationById(id: string): HeartCitation {
  const found = HEART_CITATIONS.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown HEART citation: ${id}`);
  }
  return found;
}

/** Citations for a list of ids, in that order. */
export function heartCitations(
  ids: readonly string[],
): readonly HeartCitation[] {
  return ids.map((id) => heartCitationById(id));
}

/** True when this case opens that instrument as a diligence question. */
export function heartInstrumentOpened(
  caseStudy: HeartCaseStudy,
  instrumentId: HeartInstrumentId,
): boolean {
  return caseStudy.openedInstrumentIds.includes(instrumentId);
}

function filled(value: string, label: string): void {
  if (value.trim().length === 0) {
    throw new Error(`HEART catalog: ${label} is empty`);
  }
}

function assertHeartCatalog(): void {
  filled(HEART_RUBRIC_LABEL, "rubric label");
  filled(HEART_NON_FORECAST, "non-forecast note");
  if (HEART_CONTINUUM.length !== 4) {
    throw new Error("HEART continuum must have four steps");
  }
  if (HEART_CASES.length !== 2) {
    throw new Error("HEART catalog must have two cases");
  }

  const pillarIds = HEART_PILLARS.map((pillar) => pillar.id);
  for (const caseStudy of HEART_CASES) {
    if (caseStudy.pillars.length !== pillarIds.length) {
      throw new Error(`${caseStudy.id} is missing a pillar`);
    }
    caseStudy.pillars.forEach((pillar, index) => {
      if (pillar.pillarId !== pillarIds[index]) {
        throw new Error(`${caseStudy.id} pillar order drifted`);
      }
      if (pillar.placement === 4 && !pillar.inspectableResult) {
        throw new Error(
          `${caseStudy.id} ${pillar.pillarId} cannot be 4 without an inspectable result`,
        );
      }
      filled(pillar.question, `${caseStudy.id} ${pillar.pillarId} question`);
      filled(pillar.observed, `${caseStudy.id} ${pillar.pillarId} evidence`);
      filled(
        pillar.requiredEvidence,
        `${caseStudy.id} ${pillar.pillarId} required evidence`,
      );
      filled(
        pillar.explicitUncertainty,
        `${caseStudy.id} ${pillar.pillarId} uncertainty`,
      );
      filled(pillar.decision, `${caseStudy.id} ${pillar.pillarId} decision`);
    });
    for (const instrumentId of caseStudy.openedInstrumentIds) {
      heartInstrumentById(instrumentId);
      const note = caseStudy.instrumentNotes[instrumentId];
      if (!note || note.trim().length === 0) {
        throw new Error(`${caseStudy.id} missing note for ${instrumentId}`);
      }
    }
    heartCitationById(caseStudy.primaryCitationId);
    heartCitations(caseStudy.citationIds);
    filled(caseStudy.uncertainty, `${caseStudy.id} uncertainty`);
    filled(caseStudy.decisionBody, `${caseStudy.id} decision`);
  }

  for (const instrument of HEART_INSTRUMENTS) {
    filled(instrument.evidenceRequired, `${instrument.id} evidence`);
    filled(instrument.explicitUncertainty, `${instrument.id} uncertainty`);
    filled(instrument.publishedUse, `${instrument.id} published use`);
    heartCitations(instrument.citationIds);
  }
}

assertHeartCatalog();

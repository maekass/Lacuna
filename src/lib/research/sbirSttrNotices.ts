/**
 * Point-in-time NIH SEED SBIR/STTR parent-notice calendar.
 *
 * Research context for the non-dilutive program women's-health small
 * businesses can apply to. A notice is not an award, a Form D offering, a
 * company total, or a valuation comp. Award caps are application limits
 * published on PA-27-100. They do not enter deal economics.
 *
 * Retrieved December 8, 2026 from the SEED funding-opportunities page,
 * the SEED "Understanding SBIR and STTR" budget section, Grants.gov
 * synopses, and the PA-27-100 announcement. The panel does not poll SEED.
 */

export const SBIR_STTR_TIER = "cited_nih_seed" as const;

/** Calendar date of the SEED and Grants.gov read, America/New_York. */
export const SBIR_STTR_SNAPSHOT_AS_OF = "2026-12-08";

export const SBIR_STTR_PAGE_URL =
  "https://seed.nih.gov/small-business-funding/find-funding/sbir-sttr-funding-opportunities";

export const SBIR_STTR_BASICS_URL =
  "https://seed.nih.gov/small-business-funding/small-business-program-basics/understanding-sbir-sttr";

export const SBIR_STTR_ICO_URL =
  "https://grants.nih.gov/funding/funding-categories/small-business/ico-funding-considerations";

export const NICHD_SBIR_PRIORITIES_URL =
  "https://www.nichd.nih.gov/grants-contracts/SBIR_STTR/considerations-contacts-priorities";

export const SBIR_STTR_PROHIBITED_USES = [
  "verified_acquisition",
  "form_d_offering",
  "company_total_funding",
  "valuation_comp",
  "company_score",
] as const;

export type SbirSttrProhibitedUse = (typeof SBIR_STTR_PROHIBITED_USES)[number];

/** Standard receipt month-days named on the SEED parent-announcement page. */
export const NIH_STANDARD_RECEIPT_MONTH_DAYS = [
  { month: 1, day: 5 },
  { month: 4, day: 5 },
  { month: 9, day: 5 },
] as const;

export interface SbirBudgetGuideline {
  phaseIUsd: number;
  phaseITimeline: string;
  phaseIIUsd: number;
  phaseIITimeline: string;
  crpUsd: number;
  crpTimeline: string;
  /** NIH R&D set aside for the small-business programs, as published. */
  setAsideMoreThanUsd: number;
  sbirShareOfRAndDPercent: number;
  sttrShareOfRAndDPercent: number;
  sourceUrl: string;
}

/**
 * Program-wide caps from the SEED basics page. Individual institutes
 * publish their own limits on each notice.
 */
export const SBA_BUDGET_GUIDELINES: SbirBudgetGuideline = {
  phaseIUsd: 335_937,
  phaseITimeline: "6 months to 2 years",
  phaseIIUsd: 2_239_578,
  phaseIITimeline: "1 to 3 years",
  crpUsd: 4_479_156,
  crpTimeline: "up to 3 years",
  setAsideMoreThanUsd: 1_400_000_000,
  sbirShareOfRAndDPercent: 3.2,
  sttrShareOfRAndDPercent: 0.45,
  sourceUrl: SBIR_STTR_BASICS_URL,
};

/**
 * Statutory period language on PA-27-100. It is a different sentence from
 * the longer timelines on the SEED basics page.
 */
export const PA_27_100_STATUTORY_PERIOD = {
  phaseI: "normally may not exceed 6 months",
  phaseII: "normally may not exceed 2 years",
  notice: "PA-27-100",
} as const;

/**
 * PA-27-100 award-budget language. The institute table is a normal limit.
 * Approved waiver topics may exceed the SBA guideline.
 */
export const PA_27_100_NORMAL_LIMITS =
  "PA-27-100 calls these figures normal total-cost limits (direct costs, indirect costs, and fee). For specific topics, NIH and CDC may exceed the SBA guideline. An applicant planning a larger budget contacts the participating component early. Approved waiver topics are listed on the";

export const PA_27_100_DUE_TIME =
  "5:00 p.m. local time of the applicant organization";

/** PA-27-100 key-dates table. The September row is the asterisk standard date. */
export const PA_27_100_CYCLES = [
  {
    standardReceipt: "2026-09-05",
    scientificMeritReview: "November 2026",
    advisoryCouncilReview: "January 2027",
    earliestStart: "April 2027",
  },
  {
    standardReceipt: "2027-01-05",
    scientificMeritReview: "March 2027",
    advisoryCouncilReview: "May 2027",
    earliestStart: "July 2027",
  },
  {
    standardReceipt: "2027-04-05",
    scientificMeritReview: "July 2027",
    advisoryCouncilReview: "August 2027",
    earliestStart: "December 2027",
  },
] as const;

export type ClinicalTrialPolicy = "Optional";

export interface SbirNotice {
  number: string;
  title: string;
  activityCodes: string;
  track: "SBIR" | "STTR" | "SBIR/STTR";
  organization: string;
  postedOn: string;
  /** Grants.gov synopsis response date. The standard calendar may roll later. */
  lastResponseOn: string;
  /** Expiration date printed on the SEED table. */
  expiresOn: string;
  clinicalTrials: ClinicalTrialPolicy;
  /** Grants.gov synopsis cost-sharing flag. The rate is not in the synopsis. */
  costSharingOnSynopsis: boolean;
  summary: string;
  listingUrl: string;
}

export const SBIR_STTR_NOTICES: readonly SbirNotice[] = [
  {
    number: "PA-27-100",
    title:
      "NIH, CDC and FDA Small Business Innovation Research Grant (Parent SBIR [R43/R44] Clinical Trial Optional)",
    activityCodes: "R43/R44",
    track: "SBIR",
    organization: "NIH",
    postedOn: "2026-05-28",
    lastResponseOn: "2027-04-05",
    expiresOn: "2027-04-06",
    clinicalTrials: "Optional",
    costSharingOnSynopsis: false,
    summary:
      "Phase I, Phase II, Direct to Phase II, and Fast-Track for a U.S. small business. NIH, CDC, and FDA participate. The announcement accepts no late applications.",
    listingUrl: "https://simpler.grants.gov/opportunity/359671",
  },
  {
    number: "PA-27-102",
    title:
      "NIH Small Business Technology Transfer Grant (Parent STTR [R41/R42] Clinical Trial Optional)",
    activityCodes: "R41/R42",
    track: "STTR",
    organization: "NIH",
    postedOn: "2026-05-28",
    lastResponseOn: "2027-04-05",
    expiresOn: "2027-04-06",
    clinicalTrials: "Optional",
    costSharingOnSynopsis: false,
    summary:
      "Feasibility through later R&D for a U.S. small business that partners with a nonprofit research institution. The award is paid to the small business.",
    listingUrl: "https://simpler.grants.gov/opportunity/359757",
  },
  {
    number: "PA-27-101",
    title:
      "NIH Small Business Innovation Research (SBIR) Phase IIB Strategic Breakthrough Award (Parent [R44] Clinical Trial Optional)",
    activityCodes: "R44",
    track: "SBIR",
    organization: "NIH",
    postedOn: "2026-05-28",
    lastResponseOn: "2029-04-05",
    expiresOn: "2029-04-06",
    clinicalTrials: "Optional",
    costSharingOnSynopsis: true,
    summary:
      "Additional later-stage R&D for a project that already holds an NIH SBIR or STTR Phase II award. The Grants.gov synopsis flags cost sharing and does not state the rate.",
    listingUrl: "https://simpler.grants.gov/opportunity/359758",
  },
  {
    number: "PAR-27-098",
    title:
      "SBIR/STTR Commercialization Readiness Pilot (CRP) Program (Parent SB1 Clinical Trial Optional)",
    activityCodes: "SB1",
    track: "SBIR/STTR",
    organization: "OD",
    postedOn: "2026-05-28",
    lastResponseOn: "2029-04-05",
    expiresOn: "2029-04-06",
    clinicalTrials: "Optional",
    costSharingOnSynopsis: false,
    summary:
      "Late-stage R&D and technical assistance after Phase II or Phase IIB, including replication, IND- or IDE-enabling studies, clinical studies, and manufacturing scale-up.",
    listingUrl: "https://simpler.grants.gov/opportunity/359669",
  },
  {
    number: "PAR-27-039",
    title:
      "Small Business Transition Grant for New Entrepreneurs (Parent R43/R44 Clinical Trial Optional)",
    activityCodes: "R43/R44",
    track: "SBIR",
    organization: "NIH",
    postedOn: "2026-12-02",
    lastResponseOn: "2029-09-05",
    expiresOn: "2029-09-06",
    clinicalTrials: "Optional",
    costSharingOnSynopsis: false,
    summary:
      "Supports a small business employing an early-career scientist as entrepreneurial PD/PI, plus the R&D at the company. Posted December 2, 2026.",
    listingUrl: "https://simpler.grants.gov/opportunity/362576",
  },
  {
    number: "PAR-27-040",
    title:
      "Small Business Transition Grant for New Entrepreneurs (Parent R41/R42 Clinical Trial Optional)",
    activityCodes: "R41/R42",
    track: "STTR",
    organization: "NIH",
    postedOn: "2026-12-02",
    lastResponseOn: "2029-09-05",
    expiresOn: "2029-09-06",
    clinicalTrials: "Optional",
    costSharingOnSynopsis: false,
    summary:
      "Same new-entrepreneur transition grant on the STTR track. Posted December 2, 2026. Grants.gov records September 5, 2029 as the final response date.",
    listingUrl: "https://simpler.grants.gov/opportunity/362577",
  },
];

/** Server-rendered specific-opportunity block on the snapshot date. */
export const SBIR_STTR_SPECIFIC_OPPORTUNITIES = {
  count: 0,
  pageText: "No SBIR/STTR funding opportunities found.",
} as const;

export type AwardCap =
  | { kind: "usd"; usd: number }
  | { kind: "sba_guideline" };

export interface WomensHealthInstituteCap {
  abbreviation: string;
  component: string;
  /** Coverage areas already on Lacuna. An institute fit, not an eligibility ruling. */
  lacunaCoverage: string;
  phaseI: AwardCap;
  phaseII: AwardCap;
}

/**
 * Women's-health rows from the PA-27-100 participating-component table.
 * "SBA guideline" is left as published. The dollar definition lives on
 * {@link SBA_BUDGET_GUIDELINES}.
 */
export const WOMENS_HEALTH_INSTITUTE_CAPS: readonly WomensHealthInstituteCap[] =
  [
    {
      abbreviation: "NICHD",
      component:
        "Eunice Kennedy Shriver National Institute of Child Health and Human Development",
      lacunaCoverage:
        "Endometriosis, fibroids, contraception, infertility, pregnancy",
      phaseI: { kind: "usd", usd: 400_000 },
      phaseII: { kind: "usd", usd: 2_500_000 },
    },
    {
      abbreviation: "NCI",
      component: "National Cancer Institute",
      lacunaCoverage: "Breast and gynecologic cancers",
      phaseI: { kind: "usd", usd: 700_000 },
      phaseII: { kind: "usd", usd: 2_500_000 },
    },
    {
      abbreviation: "ORWH",
      component: "Office of Research on Women's Health",
      lacunaCoverage: "Women's health across institutes",
      phaseI: { kind: "sba_guideline" },
      phaseII: { kind: "usd", usd: 2_500_000 },
    },
    {
      abbreviation: "NIDDK",
      component:
        "National Institute of Diabetes and Digestive and Kidney Diseases",
      lacunaCoverage: "PCOS and metabolic reproductive disease",
      phaseI: { kind: "usd", usd: 400_000 },
      phaseII: { kind: "usd", usd: 2_500_000 },
    },
    {
      abbreviation: "NIMH",
      component: "National Institute of Mental Health",
      lacunaCoverage: "Perinatal and reproductive mental health",
      phaseI: { kind: "usd", usd: 700_000 },
      phaseII: { kind: "usd", usd: 3_000_000 },
    },
    {
      abbreviation: "NIA",
      component: "National Institute on Aging",
      lacunaCoverage: "Menopause and aging in women",
      phaseI: { kind: "usd", usd: 700_000 },
      phaseII: { kind: "usd", usd: 3_000_000 },
    },
    {
      abbreviation: "NINR",
      component: "National Institute of Nursing Research",
      lacunaCoverage: "Symptom and care research",
      phaseI: { kind: "usd", usd: 400_000 },
      phaseII: { kind: "usd", usd: 2_500_000 },
    },
    {
      abbreviation: "NIMHD",
      component: "National Institute on Minority Health and Health Disparities",
      lacunaCoverage: "Health disparities",
      phaseI: { kind: "sba_guideline" },
      phaseII: { kind: "sba_guideline" },
    },
  ];

/** Topic examples NICHD publishes for its small-business program. */
export const NICHD_TOPIC_EXAMPLES = [
  "Endometriosis, adenomyosis, uterine fibroids, and benign ovarian cysts",
  "Pelvic floor disorders, chronic pelvic pain, and dysmenorrhea",
  "Nonhormonal contraception and multipurpose prevention of pregnancy and infection",
  "Infertility diagnostics, gamete preservation, and treatment",
  "Preeclampsia, gestational diabetes, preterm birth, and stillbirth",
] as const;

export interface SbirCitation {
  label: string;
  reference: string;
  url: string;
}

export const SBIR_STTR_CITATIONS: readonly SbirCitation[] = [
  {
    label: "NIH SEED parent announcements",
    reference:
      "SBIR and STTR Funding Opportunities. Snapshot December 8, 2026. Six parent notices; specific-opportunity block empty.",
    url: SBIR_STTR_PAGE_URL,
  },
  {
    label: "NIH SEED program caps",
    reference:
      "Understanding SBIR and STTR. Phase I $335,937, Phase II $2,239,578, CRP $4,479,156. Set-aside more than $1.4 billion.",
    url: SBIR_STTR_BASICS_URL,
  },
  {
    label: "PA-27-100",
    reference:
      "NIH, CDC and FDA SBIR parent (R43/R44). Institute total-cost caps, statutory periods, and the January 5, 2027 / April 5, 2027 key dates.",
    url: "https://simpler.grants.gov/opportunity/359671",
  },
  {
    label: "NICHD small-business priorities",
    reference:
      "NICHD considerations, contacts, and priorities. Topic examples for gynecology, contraception, fertility, and pregnancy.",
    url: NICHD_SBIR_PRIORITIES_URL,
  },
];

interface CivilDate {
  year: number;
  month: number;
  day: number;
}

function parseIso(iso: string): CivilDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(`Invalid ISO date: ${iso}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  return { year, month, day };
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${
    String(day).padStart(2, "0")
  }`;
}

function dayNumber(date: CivilDate): number {
  return Math.floor(Date.UTC(date.year, date.month - 1, date.day) / 86_400_000);
}

function fromDayNumber(n: number): CivilDate {
  const date = new Date(n * 86_400_000);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function weekday(date: CivilDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

function nthWeekday(
  year: number,
  month: number,
  dow: number,
  n: number,
): number {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return 1 + ((dow - first + 7) % 7) + (n - 1) * 7;
}

function lastWeekday(year: number, month: number, dow: number): number {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lastDow = new Date(Date.UTC(year, month - 1, last)).getUTCDay();
  return last - ((lastDow - dow + 7) % 7);
}

function addObservedFixed(
  into: Set<string>,
  year: number,
  month: number,
  day: number,
): void {
  const dow = weekday({ year, month, day });
  const base = dayNumber({ year, month, day });
  const shift = dow === 6 ? -1 : dow === 0 ? 1 : 0;
  const observed = fromDayNumber(base + shift);
  into.add(toIso(observed.year, observed.month, observed.day));
}

function observedFederalHolidays(year: number): Set<string> {
  const dates = new Set<string>();
  addObservedFixed(dates, year, 1, 1);
  dates.add(toIso(year, 1, nthWeekday(year, 1, 1, 3)));
  dates.add(toIso(year, 2, nthWeekday(year, 2, 1, 3)));
  dates.add(toIso(year, 5, lastWeekday(year, 5, 1)));
  addObservedFixed(dates, year, 6, 19);
  addObservedFixed(dates, year, 7, 4);
  dates.add(toIso(year, 9, nthWeekday(year, 9, 1, 1)));
  dates.add(toIso(year, 10, nthWeekday(year, 10, 1, 2)));
  addObservedFixed(dates, year, 11, 11);
  dates.add(toIso(year, 11, nthWeekday(year, 11, 4, 4)));
  addObservedFixed(dates, year, 12, 25);
  return dates;
}

function isWeekend(date: CivilDate): boolean {
  const dow = weekday(date);
  return dow === 0 || dow === 6;
}

function isObservedFederalHoliday(iso: string): boolean {
  const { year } = parseIso(iso);
  for (const candidate of [year - 1, year, year + 1]) {
    if (observedFederalHolidays(candidate).has(iso)) return true;
  }
  return false;
}

/**
 * Move a standard receipt date to the next business day when it falls on
 * a weekend or an observed U.S. federal holiday. SEED states that rule
 * for the parent announcements.
 */
export function rollStandardReceiptDate(iso: string): string {
  let cursor = dayNumber(parseIso(iso));
  for (let guard = 0; guard < 14; guard += 1) {
    const date = fromDayNumber(cursor);
    const current = toIso(date.year, date.month, date.day);
    if (!isWeekend(date) && !isObservedFederalHoliday(current)) return current;
    cursor += 1;
  }
  throw new Error(`Could not roll ${iso} onto a business day`);
}

/**
 * Next SEED standard receipt on or after `asOf`, whose unrolled September /
 * January / April date is on or before `lastResponseOn`. The returned day
 * is the rolled business day, which can fall after `lastResponseOn` when
 * the printed standard date is a weekend or holiday.
 */
export function nextStandardReceipt(
  asOf: string,
  lastResponseOn: string,
): string | null {
  const start = parseIso(asOf);
  const end = parseIso(lastResponseOn);
  const endNumber = dayNumber(end);
  let best: string | null = null;
  let bestNumber = Number.POSITIVE_INFINITY;
  for (let year = start.year - 1; year <= end.year + 1; year += 1) {
    for (const { month, day } of NIH_STANDARD_RECEIPT_MONTH_DAYS) {
      const unrolled = toIso(year, month, day);
      if (dayNumber(parseIso(unrolled)) > endNumber) continue;
      const rolled = rollStandardReceiptDate(unrolled);
      const rolledNumber = dayNumber(parseIso(rolled));
      if (rolled < asOf || rolledNumber >= bestNumber) continue;
      best = rolled;
      bestNumber = rolledNumber;
    }
  }
  return best;
}

/** Next standard receipt for one notice, using the snapshot date. */
export function noticeNextReceipt(
  notice: SbirNotice,
  asOf: string = SBIR_STTR_SNAPSHOT_AS_OF,
): string | null {
  return nextStandardReceipt(asOf, notice.lastResponseOn);
}

/** Long U.S. date from an ISO day, without a timezone shift. */
export function formatSnapshotDate(iso: string): string {
  const { year, month, day } = parseIso(iso);
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  return `${months[month - 1]} ${day}, ${year}`;
}

/** Whole-dollar label for a PA-27-100 cap cell. */
export function formatAwardCap(cap: AwardCap): string {
  if (cap.kind === "sba_guideline") return "SBA guideline";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cap.usd);
}

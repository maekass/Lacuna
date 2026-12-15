/**
 * Readers for maternal mortality, severe maternal morbidity, and preventability
 * metrics stored on {@link EPIDEMIOLOGY_DATABASE}.
 *
 * MeshIC: a mortality ratio and a preventability statistic are different
 * surveillance constructs. Formatters that mention both keep them in separate
 * sentences.
 */

import {
  EPIDEMIOLOGY_DATABASE,
  type MortalityRatioMetric,
  type PreventabilityMetric,
  type SevereMaternalMorbidityMetric,
  type SurveillanceMetric,
} from "@/lib/impact/oaisCalculator";

function groupedCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function allMetrics(): readonly SurveillanceMetric[] {
  return EPIDEMIOLOGY_DATABASE.flatMap((row) => row.surveillanceMetrics ?? []);
}

/** Surveillance metric by id. Throws when the epidemiology database omits it. */
export function surveillanceMetric(id: string): SurveillanceMetric {
  const found = allMetrics().find((metric) => metric.id === id);
  if (!found) throw new Error(`missing surveillance metric ${id}`);
  return found;
}

function mortalityMetric(id: string): MortalityRatioMetric {
  const found = surveillanceMetric(id);
  if (found.kind !== "mortality_ratio") {
    throw new Error(`${id} is not a mortality ratio`);
  }
  return found;
}

function preventabilityMetric(id: string): PreventabilityMetric {
  const found = surveillanceMetric(id);
  if (found.kind !== "preventability") {
    throw new Error(`${id} is not a preventability statistic`);
  }
  return found;
}

function smmMetric(id: string): SevereMaternalMorbidityMetric {
  const found = surveillanceMetric(id);
  if (found.kind !== "severe_maternal_morbidity") {
    throw new Error(`${id} is not a severe maternal morbidity metric`);
  }
  return found;
}

function requireRate(metric: MortalityRatioMetric): number {
  if (metric.ratePer100k == null) {
    throw new Error(`${metric.id} has no mortality rate`);
  }
  return metric.ratePer100k;
}

function requireDeaths(metric: MortalityRatioMetric): number {
  if (metric.deaths == null) throw new Error(`${metric.id} has no death count`);
  return metric.deaths;
}

function requireYear(metric: MortalityRatioMetric): number {
  if (metric.dataYear == null) throw new Error(`${metric.id} has no data year`);
  return metric.dataYear;
}

function requireCount(metric: SevereMaternalMorbidityMetric): number {
  if (metric.annualCount == null) {
    throw new Error(`${metric.id} has no annual count`);
  }
  return metric.annualCount;
}

/** One-decimal ratio of two stored rates. The multiple is not a separate literal. */
export function oneDecimalRateRatio(
  numeratorId: string,
  denominatorId: string,
): string {
  const denominator = requireRate(mortalityMetric(denominatorId));
  if (denominator === 0) throw new Error(`${denominatorId} rate is zero`);
  return (requireRate(mortalityMetric(numeratorId)) / denominator).toFixed(1);
}

/**
 * NVSS maternal deaths for a stored ratio, in thousands, rounded to one decimal.
 * The burden model uses the 2021 count (`nvss-2021-overall`).
 */
export function maternalDeathsInThousands(metricId: string): number {
  const deaths = requireDeaths(mortalityMetric(metricId));
  return Math.round(deaths / 100) / 10;
}

/**
 * Focus-area disparity label. The mortality ratio and the MMRC preventability
 * headline are separate sentences.
 */
export function maternalHealthDisparityLabel(): string {
  const black = mortalityMetric("nvss-2024-black");
  const white = mortalityMetric("nvss-2024-white");
  const headline = preventabilityMetric("mmrc-2017-2019-headline");
  const year = requireYear(black);
  return `${year} maternal mortality: Black women ${
    requireRate(black)
  } vs White women ${requireRate(white)} deaths per 100,000 live births (~${
    oneDecimalRateRatio("nvss-2024-black", "nvss-2024-white")
  }×). Separately, CDC MMRC review of ${headline.reviewPeriod} pregnancy-related deaths found ${headline.stated} preventable.`;
}

/** Citation line for the maternal-mortality focus area. */
export function maternalHealthSourceLine(): string {
  const overall = mortalityMetric("nvss-2024-overall");
  const headline = preventabilityMetric("mmrc-2017-2019-headline");
  return `${overall.source}; ${headline.source}`;
}

/** Publication year of the NCHS 2024 maternal mortality report. */
export function maternalHealthSourceYear(): number {
  const year = mortalityMetric("nvss-2024-overall").publicationYear;
  if (year == null) {
    throw new Error("2024 maternal report has no publication year");
  }
  return year;
}

/** Bibliographic clause for the 2022 NVSS rate cited from the epidemiology row. */
export function acogMaternal2022Reference(): string {
  const overall = mortalityMetric("nvss-2022-overall");
  return `Centers for Disease Control and Prevention. Pregnancy Mortality Surveillance System. Atlanta, GA: CDC, 2023. US maternal mortality rate ${
    requireRate(overall)
  } per 100,000 live births in ${
    requireYear(overall)
  } — highest among high-income countries.`;
}

/** Bibliographic clause for the 2021 and 2022 NVSS rates and the 2021 disparity. */
export function cdcPmss2023Reference(): string {
  const y2021 = mortalityMetric("nvss-2021-overall");
  const y2022 = mortalityMetric("nvss-2022-overall");
  const black = mortalityMetric("nvss-2021-black");
  const white = mortalityMetric("nvss-2021-white");
  return `Hoyert DL. Maternal Mortality Rates in the United States, 2021. NCHS Health E-Stats. Hyattsville, MD: National Center for Health Statistics. 2023. US rate ${
    requireRate(y2021)
  }/100,000 live births (${requireYear(y2021)}, COVID-driven spike; n=${
    groupedCount(requireDeaths(y2021))
  }); ${requireRate(y2022)}/100,000 in ${requireYear(y2022)} (n=${
    groupedCount(requireDeaths(y2022))
  }). Non-Hispanic Black: ${requireRate(black)}/100,000 (${
    requireYear(black)
  }) — ${
    oneDecimalRateRatio("nvss-2021-black", "nvss-2021-white")
  }× the non-Hispanic White rate of ${
    requireRate(white)
  }. Highest maternal mortality rate among high-income nations.`;
}

/** MMRC citation. Preventability stays a separate clause from cause shares. */
export function mmrcCauses2022Reference(): string {
  const table = preventabilityMetric("mmrc-2017-2019-table");
  const mental = preventabilityMetric("mmrc-mental-health");
  return `Trost SL, Beauregard J, Chandra G, et al. Pregnancy-Related Deaths: Data from Maternal Mortality Review Committees in 36 US States, 2017–2019. Atlanta, GA: CDC, 2022. Mental health conditions/SUD: 23% of deaths; cardiac/coronary: 14%; hemorrhage: 13%; hypertensive disorders: 7%; infection: 10%; thrombotic embolism: 9%. Overall: ${table.stated} of deaths judged preventable by MMRCs. Mental health deaths: ~${mental.stated} preventable. Cardiomyopathy: 40% of CV deaths; 51.2% among non-Hispanic Black persons.`;
}

/** SMM trend citation. The rate series is the unverified stored metric. */
export function smmTrendReference(): string {
  const annual = smmMetric("smm-annual-50k");
  const rate = smmMetric("smm-rate-1993-2014");
  if (
    rate.ratePer10kStart == null || rate.rateYearStart == null ||
    rate.ratePer10kEnd == null || rate.rateYearEnd == null
  ) {
    throw new Error("smm-rate-1993-2014 is incomplete");
  }
  return `Callaghan WM, Creanga AA, Kuklina EV. Severe maternal morbidity among delivery and postpartum hospitalizations in the United States. Obstet Gynecol. 2012;120(5):1029–1036. PMID 29030982 (updated review). SMM rate approximately doubled from ${rate.ratePer10kStart}/10,000 deliveries (${rate.rateYearStart}) to ${rate.ratePer10kEnd}/10,000 (${rate.rateYearEnd}) per CDC national surveillance; ~${
    groupedCount(requireCount(annual))
  } US women affected annually.`;
}

/**
 * Maternal burden-gap note. Mortality ratios, preventability, and SMM counts
 * are read from the epidemiology database. Other access figures in this
 * paragraph are not those three metrics.
 */
export function maternalHealthProviderGapNote(): string {
  const annual = smmMetric("smm-annual-50k");
  const rate = smmMetric("smm-rate-1993-2014");
  const table = preventabilityMetric("mmrc-2017-2019-table");
  const mental = preventabilityMetric("mmrc-mental-health");
  const y2021 = mortalityMetric("nvss-2021-overall");
  const y2022 = mortalityMetric("nvss-2022-overall");
  const black = mortalityMetric("nvss-2021-black");
  const white = mortalityMetric("nvss-2021-white");
  if (
    rate.ratePer10kStart == null || rate.rateYearStart == null ||
    rate.ratePer10kEnd == null || rate.rateYearEnd == null
  ) {
    throw new Error("smm-rate-1993-2014 is incomplete");
  }
  return `Severe maternal morbidity (SMM) affects >${
    groupedCount(requireCount(annual))
  } US women/year — a rate that doubled from ${rate.ratePer10kStart} to >${rate.ratePer10kEnd}/10,000 deliveries between ${rate.rateYearStart} and ${rate.rateYearEnd} per CDC national surveillance. ${table.stated} of pregnancy-related deaths are preventable per 36-state MMRC analysis (Trost et al. 2022, CDC): mental health/SUD account for 23% of causes, cardiac/coronary 14%, hemorrhage 13%, infection 10%; mental health deaths are effectively ${mental.stated} preventable. Suicide accounts for 63% of MH-related maternal deaths; cardiomyopathy for 40% of cardiac deaths (51.2% among non-Hispanic Black women). Mortality rate: ${
    requireRate(y2021)
  }/100,000 live births (${requireYear(y2021)}, n=${
    groupedCount(requireDeaths(y2021))
  }; COVID-associated spike) declining to ${requireRate(y2022)}/100,000 (${
    requireYear(y2022)
  }, n=${
    groupedCount(requireDeaths(y2022))
  }) — still the highest rate among high-income nations. Racial disparity persists: non-Hispanic Black women: ${
    requireRate(black)
  }/100,000 (${requireYear(black)}) — ${
    oneDecimalRateRatio("nvss-2021-black", "nvss-2021-white")
  }× the non-Hispanic White rate of ${
    requireRate(white)
  }; Black race carries adjusted OR 2.09 (95% CI 2.05–2.13) for SMM independent of comorbidity burden (Owusu-Bempah 2024, PMID 38407821). Access crisis: 36% of US counties are maternity care deserts (no OB/GYN or CNM), encompassing 5.6M reproductive-age women; 6 states lost >10% of hospital obstetric units 2018–2022 (March of Dimes 2022). ~13,000 CNMs nationally attend ~10% of US births; ACOG projects net OB/GYN workforce deficit through 2030. Medicaid finances 43% of US births; 1 in 5 perinatal women experience mood/anxiety disorders — untreated burden estimated at $14.2B per birth cohort in healthcare utilization and lost productivity (Luca 2019).`;
}

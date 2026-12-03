import type {
  HealthEconomicsRegistry,
  Parameter,
  ResearchCase,
  Transportability,
} from "./schema";

export interface ApplicabilityConcern {
  parameterId: string;
  parameterVersion: number;
  dimension: Transportability["dimension"];
  detail: string;
}

const UNSPECIFIED = new Set([
  "unspecified",
  "not specified",
  "unspecified condition",
]);

/** A label that names a real binding rather than a shell placeholder. */
export function isSpecified(value: string | undefined): value is string {
  if (!value) return false;
  return !UNSPECIFIED.has(value.trim().toLowerCase());
}

function decisionFor(
  records: readonly Transportability[],
  parameter: Parameter,
  dimension: Transportability["dimension"],
  fromLabel: string,
  toLabel: string,
): Transportability["decision"] | "none" {
  const matches = records.filter((record) =>
    record.parameterId === parameter.id &&
    record.parameterVersion === parameter.version &&
    record.dimension === dimension &&
    record.fromLabel === fromLabel &&
    record.toLabel === toLabel
  );
  if (matches.some((record) => record.decision === "not_applicable")) {
    return "not_applicable";
  }
  if (matches.some((record) => record.decision === "applicable")) {
    return "applicable";
  }
  if (matches.some((record) => record.decision === "uncertain")) {
    return "uncertain";
  }
  return "none";
}

function place(
  binding: { code?: string; label: string; level: string },
): string {
  if (binding.level === "unspecified") return "unspecified";
  return binding.code ?? binding.label;
}

/**
 * Compare one parameter with the case that pins it.
 * A difference is allowed only when a transportability record states the
 * assumption and marks that dimension applicable.
 */
export function applicabilityConcerns(
  parameter: Parameter,
  researchCase: ResearchCase,
  transportability: readonly Transportability[],
): ApplicabilityConcern[] {
  const concerns: ApplicabilityConcern[] = [];

  const check = (
    dimension: Transportability["dimension"],
    left: string | undefined,
    right: string | undefined,
    detail: string,
  ) => {
    const leftNamed = isSpecified(left);
    const rightNamed = isSpecified(right);
    if (!leftNamed && !rightNamed) return;
    if (leftNamed && rightNamed && left === right) return;
    const decision = decisionFor(
      transportability,
      parameter,
      dimension,
      left ?? "",
      right ?? "",
    );
    if (decision === "applicable" && leftNamed && rightNamed) return;
    const transportNote = decision === "not_applicable"
      ? " A transportability record marks this dimension not applicable."
      : decision === "uncertain"
      ? " The transportability record is uncertain."
      : " No transportability assumption is recorded.";
    concerns.push({
      parameterId: parameter.id,
      parameterVersion: parameter.version,
      dimension,
      detail: `${detail}${transportNote}`,
    });
  };

  check(
    "condition",
    parameter.condition.label,
    researchCase.condition.label,
    "Condition differs between the parameter and the case.",
  );
  check(
    "population",
    parameter.population.id,
    researchCase.population.id,
    `Population ${parameter.population.id} is pinned to case population ${researchCase.population.id}.`,
  );
  check(
    "severity",
    parameter.condition.severity,
    researchCase.condition.severity,
    "Severity differs between the parameter and the case.",
  );
  check(
    "subtype",
    parameter.condition.subtype,
    researchCase.condition.subtype,
    "Subtype differs between the parameter and the case.",
  );
  check(
    "geography",
    place(parameter.geography),
    place(researchCase.geography),
    "Geography differs between the parameter and the case.",
  );
  check(
    "payer",
    parameter.geography.payer,
    researchCase.perspective.payer,
    "Payer differs between the parameter and the case.",
  );
  if (!parameter.period && parameter.status !== "missing") {
    concerns.push({
      parameterId: parameter.id,
      parameterVersion: parameter.version,
      dimension: "period",
      detail:
        "The parameter has no observation period. No transportability assumption is recorded.",
    });
  } else if (
    parameter.period && parameter.period.end > researchCase.evidenceCutoff
  ) {
    const decision = decisionFor(
      transportability,
      parameter,
      "period",
      parameter.period.end,
      researchCase.evidenceCutoff,
    );
    if (decision !== "applicable") {
      concerns.push({
        parameterId: parameter.id,
        parameterVersion: parameter.version,
        dimension: "period",
        detail:
          "The observation period ends after the case evidence cutoff. No applicable transportability assumption is recorded.",
      });
    }
  }
  const treatmentBound = parameter.family === "effectiveness" ||
    parameter.family === "cost" ||
    parameter.family === "utilization";
  if (parameter.interventionId || (treatmentBound && !parameter.comparatorId)) {
    check(
      "intervention",
      parameter.interventionId,
      researchCase.intervention?.id,
      "Intervention binding differs.",
    );
  }
  if (parameter.comparatorId) {
    const comparatorIds = researchCase.comparators.map((item) => item.id);
    if (!comparatorIds.includes(parameter.comparatorId)) {
      check(
        "comparator",
        parameter.comparatorId,
        comparatorIds[0],
        "Comparator binding is not on this case.",
      );
    }
  }
  if (parameter.outcomeId) {
    const outcomeIds = researchCase.outcomes.map((item) => item.id);
    if (!outcomeIds.includes(parameter.outcomeId)) {
      check(
        "outcome",
        parameter.outcomeId,
        outcomeIds[0],
        "Outcome binding is not on this case.",
      );
    }
  }
  if (
    parameter.priceYear !== undefined &&
    researchCase.priceYear !== undefined &&
    parameter.priceYear !== researchCase.priceYear
  ) {
    check(
      "price_year",
      String(parameter.priceYear),
      String(researchCase.priceYear),
      "Price year differs between the parameter and the case.",
    );
  }
  if (
    parameter.currency !== undefined &&
    researchCase.currency !== undefined &&
    parameter.currency !== researchCase.currency
  ) {
    check(
      "currency",
      parameter.currency,
      researchCase.currency,
      "Currency differs between the parameter and the case.",
    );
  }
  return concerns;
}

/** Concerns for every parameter the case pins. */
export function caseApplicabilityConcerns(
  researchCase: ResearchCase,
  registry: HealthEconomicsRegistry,
): ApplicabilityConcern[] {
  const concerns: ApplicabilityConcern[] = [];
  for (const pin of researchCase.parameterPins) {
    const parameter = registry.parameters.find((item) =>
      item.id === pin.id && item.version === pin.version
    );
    if (!parameter || parameter.status === "missing") continue;
    concerns.push(
      ...applicabilityConcerns(
        parameter,
        researchCase,
        registry.transportability,
      ),
    );
  }
  return concerns;
}

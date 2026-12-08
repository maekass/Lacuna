import { caseApplicabilityConcerns, isSpecified } from "./applicability";
import type { ApplicabilityConcern } from "./applicability";
import {
  type AnalysisType,
  type HealthEconomicsRegistry,
  type ModelTemplate,
  type Parameter,
  PROHIBITED_EFFECTIVENESS_ROLES,
  type ResearchCase,
} from "./schema";

export interface ReadinessSlot {
  id: string;
  label: string;
  met: boolean;
}

export interface AvailableInput {
  parameterId: string;
  version: number;
  quantity: string;
  status: Parameter["status"];
  admissible: boolean;
}

/**
 * Structural completeness for one analysis.
 *
 * `ready` means every required slot is met and no applicability concern
 * remains. A multi-year budget-impact, cost-consequence, or
 * cost-effectiveness horizon requires recorded discount rates, and an
 * explicit rate of 0 counts. `ready` does not read review status and does
 * not authorize a published ratio.
 *
 * `unresolvedDecisions` is a separate list. It can still be non-empty when
 * the gate is `ready`, which is how a disclosed analyst assumption stays
 * visible. `isStructurallyComplete` is the predicate the gate uses.
 */
export interface ReadinessReport {
  caseId: string;
  caseVersion: number;
  analysisType: AnalysisType;
  gate: "ready" | "blocked";
  required: ReadinessSlot[];
  available: AvailableInput[];
  missing: ReadinessSlot[];
  applicabilityConcerns: ApplicabilityConcern[];
  unresolvedDecisions: string[];
  reviewStatus: ResearchCase["reviewStatus"];
}

/**
 * Structural completeness for one analysis.
 *
 * True only when every required slot is met and no applicability concern
 * remains. Unresolved methodological decisions and review status are not
 * inputs. A missing discount rate blocks a multi-year cost analysis because
 * that rate is a required slot, not because the same sentence is also stored
 * as an unresolved decision. An explicit rate of 0 counts as recorded.
 */
export function isStructurallyComplete(
  report: Pick<ReadinessReport, "missing" | "applicabilityConcerns">,
): boolean {
  return report.missing.length === 0 &&
    report.applicabilityConcerns.length === 0;
}

/** Analyst-facing label. The machine value remains `ready` or `blocked`. */
export function readinessGateLabel(gate: ReadinessReport["gate"]): string {
  return gate === "ready" ? "structurally complete" : "blocked";
}

/**
 * Sentence shown with a readiness result so `ready` is not read as approval.
 */
export const READINESS_GATE_CONTRACT =
  "Structurally complete means every required input is present and no applicability concern remains. Review status does not open or close that result. Unresolved methodological decisions stay listed, including a disclosed analyst assumption. An open result is not approval to publish a ratio.";

const BURDEN_QUANTITIES = [
  "incidence",
  "prevalence",
  "mortality",
  "deaths",
  "yll",
  "yld",
  "daly",
] as const;

const CASCADE_QUANTITIES = [
  "target_population",
  "prevalence",
  "service_reach",
  "diagnosis_rate",
  "treatment_eligibility",
  "uptake",
] as const;

const CONSEQUENCE_QUANTITIES = [
  "events",
  "deaths",
  "hospital_days",
  "cases",
  "absolute_effect",
] as const;

const ANALYSES: readonly AnalysisType[] = [
  "burden",
  "budget_impact",
  "cost_consequence",
  "cost_effectiveness",
];

function templateFor(
  researchCase: ResearchCase,
  registry: HealthEconomicsRegistry,
): ModelTemplate | undefined {
  return registry.templates.find((template) =>
    template.id === researchCase.modelTemplateId &&
    template.version === researchCase.modelTemplateVersion
  );
}

function pinned(
  researchCase: ResearchCase,
  registry: HealthEconomicsRegistry,
): Parameter[] {
  return researchCase.parameterPins.flatMap((pin) => {
    const parameter = registry.parameters.find((item) =>
      item.id === pin.id && item.version === pin.version
    );
    return parameter ? [parameter] : [];
  });
}

function citesSyntheticObservation(
  parameter: Parameter,
  registry: HealthEconomicsRegistry,
): boolean {
  return parameter.observationIds.some((pin) => {
    const observation = registry.observations.find((item) =>
      item.id === pin.id && item.version === pin.version
    );
    return observation?.status === "synthetic_fixture";
  });
}

function prohibitedEffectiveness(
  parameter: Parameter,
  registry: HealthEconomicsRegistry,
): boolean {
  if (parameter.family !== "effectiveness") return false;
  if (parameter.observationIds.length === 0) {
    return parameter.status === "sourced_empirical";
  }
  return parameter.observationIds.every((pin) => {
    const observation = registry.observations.find((item) =>
      item.id === pin.id && item.version === pin.version
    );
    return observation !== undefined &&
      (PROHIBITED_EFFECTIVENESS_ROLES as readonly string[]).includes(
        observation.sourceRole ?? "",
      );
  });
}

function hasConcern(
  parameter: Parameter,
  concerns: readonly ApplicabilityConcern[],
): boolean {
  return concerns.some((concern) =>
    concern.parameterId === parameter.id &&
    concern.parameterVersion === parameter.version
  );
}

/**
 * Readiness for one analysis type.
 *
 * Lists required, available, and missing inputs. It does not emit a score.
 * The gate is `isStructurallyComplete`: missing required slots and
 * applicability concerns close it. Review status is copied onto the report
 * and does not open or close the gate. A reviewed case that is still missing
 * an input is recorded under unresolved decisions. An analyst assumption can
 * leave the gate open.
 */
export function evaluateAnalysisReadiness(
  researchCase: ResearchCase,
  registry: HealthEconomicsRegistry,
  analysisType: AnalysisType,
): ReadinessReport {
  const parameters = pinned(researchCase, registry);
  const concerns = caseApplicabilityConcerns(researchCase, registry);
  const template = templateFor(researchCase, registry);
  const unresolved: string[] = [];
  const slots: ReadinessSlot[] = [];

  const add = (id: string, label: string, met: boolean) => {
    slots.push({ id, label, met });
  };

  add(
    "condition",
    "Condition label",
    isSpecified(researchCase.condition.label),
  );
  add(
    "population",
    "Target population and eligibility",
    isSpecified(researchCase.population.definition),
  );
  add(
    "geography",
    "Geography",
    researchCase.geography.level !== "unspecified" &&
      isSpecified(researchCase.geography.label),
  );
  add(
    "care_setting",
    "Care setting",
    isSpecified(researchCase.careSetting),
  );
  add(
    "evidence_cutoff",
    "Evidence cutoff date",
    researchCase.evidenceCutoff.length > 0,
  );
  add(
    "time_horizon",
    "Time horizon",
    researchCase.timeHorizon.unit !== "not_recorded",
  );
  add(
    "perspective",
    "Decision-maker perspective",
    isSpecified(researchCase.perspective.definition),
  );
  add(
    "template",
    "Model template",
    template !== undefined && template.structure !== "undeclared",
  );

  if (template?.cycleLengthRequired) {
    add(
      "cycle_length",
      "Cycle length",
      researchCase.cycleLength !== undefined,
    );
  }

  const needsCosts = analysisType !== "burden";
  if (needsCosts) {
    add(
      "payer_perspective",
      "Payer or purchaser perspective",
      analysisType === "budget_impact"
        ? researchCase.perspective.role === "payer" ||
          researchCase.perspective.role === "purchaser"
        : researchCase.perspective.role === "payer" ||
          researchCase.perspective.role === "purchaser" ||
          researchCase.perspective.role === "health_system" ||
          researchCase.perspective.role === "societal",
    );
    add(
      "intervention",
      "Intervention",
      researchCase.intervention !== undefined,
    );
    add(
      "comparator",
      "At least one comparator",
      researchCase.comparators.length > 0,
    );
    add(
      "currency",
      "Currency and price year",
      researchCase.currency !== undefined &&
        researchCase.priceYear !== undefined,
    );
  }

  const admissible = parameters.filter((parameter) => {
    if (
      parameter.status === "missing" ||
      parameter.status === "synthetic_fixture" ||
      citesSyntheticObservation(parameter, registry)
    ) {
      return false;
    }
    if (hasConcern(parameter, concerns)) return false;
    if (prohibitedEffectiveness(parameter, registry)) {
      unresolved.push(
        `${parameter.id} cannot support a treatment effect. Its observations are trial registration, trial completion, an acquisition, a valuation, funding, or an investment return.`,
      );
      return false;
    }
    if (parameter.status === "analyst_assumption") {
      unresolved.push(
        `${parameter.id} is an analyst assumption${
          parameter.assumptionRationale
            ? `: ${parameter.assumptionRationale}`
            : ""
        }.`,
      );
    }
    return true;
  });

  const hasQuantity = (quantity: string) =>
    admissible.some((parameter) => parameter.quantity === quantity);

  if (analysisType === "burden") {
    add(
      "burden_measure",
      "One epidemiology or mortality measure (incidence, prevalence, deaths, YLL, YLD, or DALY)",
      BURDEN_QUANTITIES.some((quantity) => hasQuantity(quantity)),
    );
  }

  if (needsCosts && template?.structure === "linear_diagnosis_cascade") {
    for (const quantity of CASCADE_QUANTITIES) {
      add(quantity, `Parameter ${quantity}`, hasQuantity(quantity));
    }
  } else if (needsCosts) {
    add(
      "volume",
      "Uptake or service volume",
      hasQuantity("uptake") || hasQuantity("volume"),
    );
  }

  if (needsCosts) {
    add("unit_cost", "Unit cost", hasQuantity("unit_cost"));
  }

  if (
    analysisType === "cost_consequence" ||
    analysisType === "cost_effectiveness"
  ) {
    add(
      "outcome_definition",
      "Health outcome definition",
      researchCase.outcomes.length > 0,
    );
    add(
      "consequence",
      "Natural-unit consequence",
      admissible.some((parameter) =>
        (CONSEQUENCE_QUANTITIES as readonly string[]).includes(
          parameter.quantity,
        ) &&
        researchCase.outcomes.some((outcome) =>
          outcome.unit === parameter.value.unit
        )
      ),
    );
  }

  if (analysisType === "cost_effectiveness") {
    add(
      "effect",
      "Comparative effectiveness parameter",
      admissible.some((parameter) => parameter.family === "effectiveness"),
    );
    if (researchCase.outcomes.some((outcome) => outcome.composite === "qaly")) {
      add("utility", "Utility weight", hasQuantity("utility"));
    }
    if (researchCase.outcomes.some((outcome) => outcome.composite === "daly")) {
      add(
        "disability_weight",
        "Disability weight",
        hasQuantity("disability_weight"),
      );
    }
  }

  const horizon = researchCase.timeHorizon;
  const multiYear = horizon.unit === "lifetime" ||
    (horizon.unit === "years" && horizon.amount > 1) ||
    (horizon.unit === "days" && horizon.amount > 365);
  if (needsCosts && multiYear) {
    const discountRecorded = researchCase.discountRate !== undefined;
    add(
      "discount_rate",
      "Discount rates for costs and consequences",
      discountRecorded,
    );
    if (!discountRecorded) {
      unresolved.push(
        "Discount rates for costs and consequences are not recorded.",
      );
    }
  }

  for (const parameter of parameters) {
    if (
      parameter.status === "synthetic_fixture" ||
      citesSyntheticObservation(parameter, registry)
    ) {
      unresolved.push(
        `${parameter.id} is a synthetic test fixture and cannot satisfy a research case.`,
      );
    }
  }

  if (
    researchCase.reviewStatus === "reviewed" &&
    slots.some((slot) => !slot.met)
  ) {
    unresolved.push(
      "Review status is reviewed while required inputs are still missing.",
    );
  }

  const missing = slots.filter((slot) => !slot.met);
  const available: AvailableInput[] = parameters.map((parameter) => ({
    parameterId: parameter.id,
    version: parameter.version,
    quantity: parameter.quantity,
    status: parameter.status,
    admissible: admissible.some((item) =>
      item.id === parameter.id && item.version === parameter.version
    ),
  }));

  return {
    caseId: researchCase.id,
    caseVersion: researchCase.version,
    analysisType,
    gate: isStructurallyComplete({
        missing,
        applicabilityConcerns: concerns,
      })
      ? "ready"
      : "blocked",
    required: slots,
    available,
    missing,
    applicabilityConcerns: concerns,
    unresolvedDecisions: unresolved,
    reviewStatus: researchCase.reviewStatus,
  };
}

/** Readiness for every analysis type, so one case can pass burden and fail CEA. */
export function evaluateCaseReadiness(
  researchCase: ResearchCase,
  registry: HealthEconomicsRegistry,
): ReadinessReport[] {
  return ANALYSES.map((analysisType) =>
    evaluateAnalysisReadiness(researchCase, registry, analysisType)
  );
}

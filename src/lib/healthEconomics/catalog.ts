import { type HealthEconomicsRegistry, parseRegistry } from "./schema";

/**
 * Static registry for the health-economics lane.
 * The shell case pins no parameters. It exists so the readiness view can
 * list missing inputs. It is not a disease analysis.
 */
export const HEALTH_ECONOMICS_REGISTRY: HealthEconomicsRegistry = parseRegistry(
  {
    observations: [],
    parameters: [],
    transportability: [],
    templates: [
      {
        schemaVersion: "1.0.0",
        id: "tpl-undeclared",
        version: 1,
        label: "Structure not declared",
        structure: "undeclared",
        applicabilityRule:
          "No transitions. Every numeric analysis stays blocked until a case selects a structure that matches its question.",
        cycleLengthRequired: false,
      },
      {
        schemaVersion: "1.0.0",
        id: "tpl-single-year-count",
        version: 1,
        label: "Single-year count",
        structure: "single_year_count",
        applicabilityRule:
          "One population and one rate or count for one year. No health-state transitions. Applicable only when the question is a stock or a flow, not a disease course.",
        cycleLengthRequired: false,
      },
      {
        schemaVersion: "1.0.0",
        id: "tpl-linear-diagnosis-cascade",
        version: 1,
        label: "Linear diagnosis cascade",
        structure: "linear_diagnosis_cascade",
        applicabilityRule:
          "Target population, prevalence, service reach, diagnosis, eligibility, and uptake, multiplied in that order. A case opts in. This cascade is not the default clinical structure.",
        cycleLengthRequired: false,
      },
      {
        schemaVersion: "1.0.0",
        id: "tpl-markov-cohort",
        version: 1,
        label: "Markov cohort",
        structure: "markov_cohort",
        applicabilityRule:
          "Named states, a cycle length, and a transition matrix supplied by the case. States are not inferred from a condition name.",
        cycleLengthRequired: true,
      },
    ],
    cases: [
      {
        schemaVersion: "1.0.0",
        id: "hec-shell",
        version: 1,
        question:
          "Which inputs are missing before a burden, budget-impact, cost-consequence, or cost-effectiveness result can be computed?",
        condition: { label: "unspecified condition" },
        population: {
          id: "unspecified",
          definition: "not specified",
          eligibility: [],
        },
        comparators: [],
        geography: { level: "unspecified", label: "unspecified" },
        careSetting: "not specified",
        analysisType: "burden",
        perspective: {
          role: "health_system",
          definition: "not specified",
        },
        timeHorizon: { unit: "not_recorded" },
        outcomes: [],
        evidenceCutoff: "2026-12-03",
        modelTemplateId: "tpl-undeclared",
        modelTemplateVersion: 1,
        parameterPins: [],
        reviewStatus: "draft",
      },
    ],
  },
);

import { z } from "zod";

/** Shared contract version for cases, parameters, observations, and templates. */
export const HE_SCHEMA_VERSION = "1.0.0" as const;

export const evidenceInputStatusSchema = z.enum([
  "sourced_empirical",
  "derived",
  "analyst_assumption",
  "synthetic_fixture",
  "missing",
]);

export const sourceRoleSchema = z.enum([
  "empirical_study",
  "registry_status",
  "transaction",
  "valuation",
  "funding",
  "investment_return",
  "regulatory_label",
  "epidemiology",
  "fee_schedule",
  "other",
]);

/** Roles that record activity or price, not a treatment effect. */
export const PROHIBITED_EFFECTIVENESS_ROLES = [
  "registry_status",
  "transaction",
  "valuation",
  "funding",
  "investment_return",
] as const;

export const analysisTypeSchema = z.enum([
  "burden",
  "budget_impact",
  "cost_effectiveness",
  "cost_consequence",
]);

export const reviewStatusSchema = z.enum([
  "draft",
  "in_review",
  "reviewed",
  "rejected",
]);

export const structureSchema = z.enum([
  "undeclared",
  "single_year_count",
  "linear_diagnosis_cascade",
  "decision_tree",
  "markov_cohort",
  "partitioned_survival",
]);

export const parameterFamilySchema = z.enum([
  "epidemiology",
  "mortality",
  "effectiveness",
  "utilization",
  "cost",
  "utility",
  "disability_weight",
  "structural",
]);

export const KNOWN_QUANTITIES = [
  "incidence",
  "prevalence",
  "mortality",
  "deaths",
  "yll",
  "yld",
  "daly",
  "target_population",
  "service_reach",
  "diagnosis_rate",
  "treatment_eligibility",
  "uptake",
  "volume",
  "unit_cost",
  "events",
  "hospital_days",
  "cases",
  "hazard_ratio",
  "risk_ratio",
  "absolute_effect",
  "utility",
  "disability_weight",
] as const;

const isoDateSchema = z.iso.date();

export const licenseSchema = z.object({
  storagePolicy: z.enum(["link_only", "excerpt_only", "full_text_allowed"])
    .default("link_only"),
  redistribution: z.enum(["public", "restricted", "unknown"]).default(
    "unknown",
  ),
  licenseNote: z.string().trim().min(1).optional(),
});

export const sourceLocatorSchema = z.object({
  title: z.string().trim().min(1),
  url: z.url().optional(),
  doi: z.string().trim().min(1).optional(),
  locator: z.string().trim().min(1),
  extractionMethod: z.string().trim().min(1),
  extractionNotes: z.string().trim().min(1).optional(),
}).refine((source) => Boolean(source.url || source.doi), {
  message: "A source needs a URL or a DOI",
});

export const uncertaintySchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("not_quantified"),
    note: z.string().trim().min(1),
  }),
  z.object({
    kind: z.literal("interval"),
    low: z.number().finite(),
    high: z.number().finite(),
  }).refine((interval) => interval.low <= interval.high, {
    message: "Interval low must be less than or equal to high",
  }),
  z.object({
    kind: z.literal("standard_error"),
    standardError: z.number().finite().positive(),
  }),
]);

export const populationBindingSchema = z.object({
  id: z.string().trim().min(1),
  definition: z.string().trim().min(1),
  eligibility: z.array(z.string().trim().min(1)).default([]),
  subgroup: z.string().trim().min(1).optional(),
});

export const geographyBindingSchema = z.object({
  level: z.enum(["global", "country", "subnational", "unspecified"]),
  code: z.string().trim().min(1).optional(),
  label: z.string().trim().min(1),
  payer: z.string().trim().min(1).optional(),
});

export const periodSchema = z.object({
  start: isoDateSchema,
  end: isoDateSchema,
  meaning: z.enum(["calendar", "age", "follow_up"]),
}).refine((period) => period.start <= period.end, {
  message: "Period start must be on or before period end",
});

export const quantityValueSchema = z.object({
  value: z.number().finite().nullable(),
  numerator: z.number().finite().optional(),
  denominator: z.number().finite().positive().optional(),
  unit: z.string().trim().min(1),
  comparator: z.enum(["eq", "lt", "lte", "gt", "gte"]).default("eq"),
});

export const transformationStepSchema = z.object({
  description: z.string().trim().min(1),
  formula: z.string().trim().min(1).optional(),
  inputIds: z.array(z.string().trim().min(1)).default([]),
});

export const reviewerSchema = z.object({
  name: z.string().trim().min(1),
  reviewedAt: isoDateSchema,
  note: z.string().trim().min(1).optional(),
});

export const conditionSchema = z.object({
  label: z.string().trim().min(1),
  subtype: z.string().trim().min(1).optional(),
  severity: z.string().trim().min(1).optional(),
  codeSystem: z.string().trim().min(1).optional(),
  code: z.string().trim().min(1).optional(),
});

export const versionPinSchema = z.object({
  id: z.string().trim().min(1),
  version: z.number().int().positive(),
});

const measuredShape = {
  schemaVersion: z.literal(HE_SCHEMA_VERSION),
  id: z.string().trim().min(1),
  version: z.number().int().positive(),
  description: z.string().trim().min(1),
  status: evidenceInputStatusSchema,
  value: quantityValueSchema,
  population: populationBindingSchema,
  condition: conditionSchema.omit({ codeSystem: true, code: true }),
  careSetting: z.string().trim().min(1).optional(),
  geography: geographyBindingSchema,
  period: periodSchema.optional(),
  monetary: z.boolean().default(false),
  priceYear: z.number().int().min(1900).max(2100).optional(),
  currency: z.string().trim().regex(/^[A-Z]{3}$/).optional(),
  source: sourceLocatorSchema.optional(),
  sourceRole: sourceRoleSchema.optional(),
  uncertainty: uncertaintySchema,
  transformationHistory: z.array(transformationStepSchema).default([]),
  applicabilityConstraints: z.array(z.string().trim().min(1)).default([]),
  assumptionRationale: z.string().trim().min(1).optional(),
  reviewer: reviewerSchema.optional(),
  license: licenseSchema,
};

function measuredIssues(
  record: z.infer<z.ZodObject<typeof measuredShape>>,
  allowInequality: boolean,
): string[] {
  const issues: string[] = [];
  const missing = record.status === "missing";
  if (missing && record.value.value !== null) {
    issues.push("A missing input cannot carry a numeric value");
  }
  if (!missing && record.value.value === null) {
    issues.push("A present input needs a numeric value");
  }
  if (!allowInequality && record.value.comparator !== "eq") {
    issues.push(
      "A parameter must be a point. Keep inequality comparators on the observation",
    );
  }
  if (
    record.value.numerator !== undefined &&
    record.value.denominator === undefined
  ) {
    issues.push("A numerator requires a denominator");
  }
  if (
    record.value.unit === "proportion" &&
    record.value.value !== null &&
    (record.value.value < 0 || record.value.value > 1)
  ) {
    issues.push("A proportion must be between 0 and 1");
  }
  const priceParts = [record.priceYear, record.currency].filter((part) =>
    part !== undefined
  );
  if (record.monetary && !missing && priceParts.length < 2) {
    issues.push("A monetary input needs a price year and a currency");
  }
  if (!record.monetary && priceParts.length === 1) {
    issues.push("Price year and currency are recorded together");
  }
  if (record.status === "sourced_empirical") {
    if (!record.source) issues.push("Sourced input needs a source locator");
    if (!record.sourceRole) issues.push("Sourced input needs a source role");
    if (record.transformationHistory.length > 0) {
      issues.push("Sourced input does not carry a transformation history");
    }
  }
  if (record.status === "derived") {
    if (!record.source) issues.push("Derived input needs a source locator");
    if (record.transformationHistory.length === 0) {
      issues.push("Derived input needs a transformation history");
    }
  }
  if (record.status === "analyst_assumption" && !record.assumptionRationale) {
    issues.push("An analyst assumption needs a rationale");
  }
  if (
    record.status === "synthetic_fixture" && !record.source?.extractionNotes
  ) {
    issues.push("A synthetic fixture needs extraction notes that say so");
  }
  return issues;
}

export const observationSchema = z.object(measuredShape).superRefine(
  (observation, ctx) => {
    for (const issue of measuredIssues(observation, true)) {
      ctx.addIssue({ code: "custom", message: issue });
    }
  },
);

export const parameterSchema = z.object({
  ...measuredShape,
  family: parameterFamilySchema,
  quantity: z.string().trim().min(1),
  quantityDefinition: z.string().trim().min(1).optional(),
  observationIds: z.array(versionPinSchema).default([]),
  interventionId: z.string().trim().min(1).optional(),
  comparatorId: z.string().trim().min(1).optional(),
  outcomeId: z.string().trim().min(1).optional(),
}).superRefine((parameter, ctx) => {
  for (const issue of measuredIssues(parameter, false)) {
    ctx.addIssue({ code: "custom", message: issue });
  }
  const known = (KNOWN_QUANTITIES as readonly string[]).includes(
    parameter.quantity,
  );
  if (!known && !parameter.quantityDefinition) {
    ctx.addIssue({
      code: "custom",
      message: "An unregistered quantity needs a definition",
    });
  }
  if (
    parameter.status === "sourced_empirical" &&
    parameter.observationIds.length === 0
  ) {
    ctx.addIssue({
      code: "custom",
      message: "A sourced parameter points at one or more observations",
    });
  }
  if (parameter.status === "missing" && parameter.observationIds.length > 0) {
    ctx.addIssue({
      code: "custom",
      message: "A missing parameter does not point at observations",
    });
  }
});

export const transportabilitySchema = z.object({
  id: z.string().trim().min(1),
  parameterId: z.string().trim().min(1),
  parameterVersion: z.number().int().positive(),
  dimension: z.enum([
    "population",
    "condition",
    "severity",
    "subtype",
    "geography",
    "payer",
    "period",
    "intervention",
    "comparator",
    "outcome",
    "price_year",
    "currency",
  ]),
  fromLabel: z.string().trim().min(1),
  toLabel: z.string().trim().min(1),
  assumption: z.string().trim().min(1),
  decision: z.enum(["applicable", "uncertain", "not_applicable"]),
  reviewer: z.string().trim().min(1),
  reviewedAt: isoDateSchema,
});

export const modelTemplateSchema = z.object({
  schemaVersion: z.literal(HE_SCHEMA_VERSION),
  id: z.string().trim().min(1),
  version: z.number().int().positive(),
  label: z.string().trim().min(1),
  structure: structureSchema,
  applicabilityRule: z.string().trim().min(1),
  cycleLengthRequired: z.boolean(),
});

export const namedActorSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
});

export const researchCaseSchema = z.object({
  schemaVersion: z.literal(HE_SCHEMA_VERSION),
  id: z.string().trim().min(1),
  version: z.number().int().positive(),
  question: z.string().trim().min(1),
  condition: conditionSchema,
  population: populationBindingSchema,
  intervention: namedActorSchema.optional(),
  comparators: z.array(namedActorSchema).default([]),
  geography: geographyBindingSchema,
  careSetting: z.string().trim().min(1),
  analysisType: analysisTypeSchema,
  perspective: z.object({
    role: z.enum([
      "patient",
      "provider",
      "payer",
      "purchaser",
      "health_system",
      "societal",
    ]),
    definition: z.string().trim().min(1),
    payer: z.string().trim().min(1).optional(),
  }),
  timeHorizon: z.discriminatedUnion("unit", [
    z.object({
      unit: z.literal("not_recorded"),
    }),
    z.object({
      unit: z.enum(["days", "years", "lifetime"]),
      amount: z.number().positive(),
    }),
  ]),
  cycleLength: z.object({
    amount: z.number().positive(),
    unit: z.enum(["days", "weeks", "months", "years"]),
  }).optional(),
  outcomes: z.array(z.object({
    id: z.string().trim().min(1),
    label: z.string().trim().min(1),
    unit: z.string().trim().min(1),
    composite: z.enum(["qaly", "daly"]).optional(),
  })).default([]),
  currency: z.string().trim().regex(/^[A-Z]{3}$/).optional(),
  priceYear: z.number().int().min(1900).max(2100).optional(),
  discountRate: z.object({
    costs: z.number().min(0).max(1),
    consequences: z.number().min(0).max(1),
  }).optional(),
  evidenceCutoff: isoDateSchema,
  modelTemplateId: z.string().trim().min(1),
  modelTemplateVersion: z.number().int().positive(),
  parameterPins: z.array(versionPinSchema).default([]),
  reviewStatus: reviewStatusSchema,
}).superRefine((researchCase, ctx) => {
  if (
    (researchCase.currency === undefined) !==
      (researchCase.priceYear === undefined)
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Case currency and price year are recorded together",
    });
  }
});

export const registrySchema = z.object({
  observations: z.array(observationSchema),
  parameters: z.array(parameterSchema),
  transportability: z.array(transportabilitySchema).default([]),
  templates: z.array(modelTemplateSchema).min(1),
  cases: z.array(researchCaseSchema),
});

export type EvidenceInputStatus = z.infer<typeof evidenceInputStatusSchema>;
export type SourceRole = z.infer<typeof sourceRoleSchema>;
export type AnalysisType = z.infer<typeof analysisTypeSchema>;
export type ReviewStatus = z.infer<typeof reviewStatusSchema>;
export type ModelStructure = z.infer<typeof structureSchema>;
export type Observation = z.infer<typeof observationSchema>;
export type Parameter = z.infer<typeof parameterSchema>;
export type Transportability = z.infer<typeof transportabilitySchema>;
export type ModelTemplate = z.infer<typeof modelTemplateSchema>;
export type ResearchCase = z.infer<typeof researchCaseSchema>;
export type HealthEconomicsRegistry = z.infer<typeof registrySchema>;

function pinKey(id: string, version: number): string {
  return `${id}@${version}`;
}

/**
 * Cross-record checks the field schema cannot see.
 * Returns human-readable issues. An empty array means the registry is coherent.
 */
export function validateRegistry(registry: HealthEconomicsRegistry): string[] {
  const issues: string[] = [];
  const observationKeys = new Set<string>();
  for (const observation of registry.observations) {
    const key = pinKey(observation.id, observation.version);
    if (observationKeys.has(key)) issues.push(`Duplicate observation ${key}`);
    observationKeys.add(key);
  }
  const parameterKeys = new Set<string>();
  for (const parameter of registry.parameters) {
    const key = pinKey(parameter.id, parameter.version);
    if (parameterKeys.has(key)) issues.push(`Duplicate parameter ${key}`);
    parameterKeys.add(key);
    for (const pin of parameter.observationIds) {
      const observation = registry.observations.find((item) =>
        item.id === pin.id && item.version === pin.version
      );
      if (!observation) {
        issues.push(`Parameter ${key} cites missing observation ${pin.id}`);
        continue;
      }
      if (observation.value.comparator !== "eq") {
        issues.push(
          `Parameter ${key} cannot adopt observation ${pin.id}, whose comparator is ${observation.value.comparator}`,
        );
      }
      if (
        parameter.status === "sourced_empirical" &&
        observation.status === "synthetic_fixture"
      ) {
        issues.push(
          `Parameter ${key} is sourced_empirical but cites synthetic fixture observation ${pin.id}`,
        );
      }
    }
    if (parameter.quantity === "unit_cost" && !parameter.monetary) {
      issues.push(`Parameter ${key} unit_cost must be monetary`);
    }
  }
  const templateKeys = new Set(
    registry.templates.map((template) => pinKey(template.id, template.version)),
  );
  const caseKeys = new Set<string>();
  for (const researchCase of registry.cases) {
    const key = pinKey(researchCase.id, researchCase.version);
    if (caseKeys.has(key)) issues.push(`Duplicate case ${key}`);
    caseKeys.add(key);
    const templateKey = pinKey(
      researchCase.modelTemplateId,
      researchCase.modelTemplateVersion,
    );
    if (!templateKeys.has(templateKey)) {
      issues.push(`Case ${key} cites missing template ${templateKey}`);
    }
    for (const pin of researchCase.parameterPins) {
      if (!parameterKeys.has(pinKey(pin.id, pin.version))) {
        issues.push(`Case ${key} cites missing parameter ${pin.id}`);
      }
    }
  }
  return issues;
}

/** Parse a registry and reject cross-record contradictions. */
export function parseRegistry(input: unknown): HealthEconomicsRegistry {
  const registry = registrySchema.parse(input);
  const issues = validateRegistry(registry);
  if (issues.length > 0) {
    throw new Error(issues.join("\n"));
  }
  return registry;
}

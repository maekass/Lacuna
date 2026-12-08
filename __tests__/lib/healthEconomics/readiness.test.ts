import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/research/health-economics/readiness/route";
import ReadinessView from "@/components/healthEconomics/ReadinessView";
import { HEALTH_ECONOMICS_REGISTRY } from "@/lib/healthEconomics/catalog";
import { buildRunManifest } from "@/lib/healthEconomics/manifest";
import {
  evaluateAnalysisReadiness,
  isStructurallyComplete,
  READINESS_GATE_CONTRACT,
} from "@/lib/healthEconomics/readiness";
import { listCatalogReadiness } from "@/lib/healthEconomics/service";
import {
  type HealthEconomicsRegistry,
  parseRegistry,
} from "@/lib/healthEconomics/schema";

const source = {
  title: "Example table",
  url: "https://example.com/table",
  locator: "Table 1",
  extractionMethod: "manual",
};

const uncertainty = {
  kind: "not_quantified" as const,
  note: "Fixture records a point only.",
};

const templates = [
  {
    schemaVersion: "1.0.0",
    id: "tpl-single-year-count",
    version: 1,
    label: "Single-year count",
    structure: "single_year_count",
    applicabilityRule: "One count for one year.",
    cycleLengthRequired: false,
  },
  {
    schemaVersion: "1.0.0",
    id: "tpl-linear-diagnosis-cascade",
    version: 1,
    label: "Cascade",
    structure: "linear_diagnosis_cascade",
    applicabilityRule: "Opt-in cascade.",
    cycleLengthRequired: false,
  },
];

function observation(id: string, role = "epidemiology") {
  return {
    schemaVersion: "1.0.0",
    id,
    version: 1,
    description: "Fixture observation",
    status: "sourced_empirical",
    value: { value: 0.1, unit: "proportion", comparator: "eq" },
    population: {
      id: "pop-a",
      definition: "Adults in setting A",
      eligibility: ["age at least 18"],
    },
    condition: { label: "Condition A" },
    geography: { level: "country", code: "US", label: "United States" },
    period: { start: "2020-01-01", end: "2020-12-31", meaning: "calendar" },
    source,
    sourceRole: role,
    uncertainty,
    license: { storagePolicy: "link_only", redistribution: "public" },
  };
}

function parameter(
  id: string,
  quantity: string,
  family: string,
  observationId: string,
  extra: Record<string, unknown> = {},
) {
  return {
    ...observation(id),
    family,
    quantity,
    observationIds: [{ id: observationId, version: 1 }],
    description: `Fixture ${quantity}`,
    ...extra,
  };
}

function researchCase(extra: Record<string, unknown> = {}) {
  return {
    schemaVersion: "1.0.0",
    id: "case-a",
    version: 1,
    question: "What is the one-year prevalence in population A?",
    condition: { label: "Condition A" },
    population: {
      id: "pop-a",
      definition: "Adults in setting A",
      eligibility: ["age at least 18"],
    },
    comparators: [],
    geography: { level: "country", code: "US", label: "United States" },
    careSetting: "outpatient",
    analysisType: "burden",
    perspective: {
      role: "health_system",
      definition: "Health system costs and consequences",
    },
    timeHorizon: { unit: "years", amount: 1 },
    outcomes: [],
    evidenceCutoff: "2021-01-01",
    modelTemplateId: "tpl-single-year-count",
    modelTemplateVersion: 1,
    parameterPins: [{ id: "prev", version: 1 }],
    reviewStatus: "draft",
    ...extra,
  };
}

function registry(extra: Partial<HealthEconomicsRegistry> = {}) {
  return parseRegistry({
    observations: [observation("obs-prev")],
    parameters: [
      parameter("prev", "prevalence", "epidemiology", "obs-prev"),
    ],
    transportability: [],
    templates,
    cases: [researchCase()],
    ...extra,
  });
}

describe("health economics readiness", () => {
  it("blocks the public shell for every analysis and refuses a run", () => {
    const [record] = listCatalogReadiness();
    expect(record.researchCase.id).toBe("hec-shell");
    expect(record.readiness.every((report) => report.gate === "blocked"))
      .toBe(true);
    expect(record.readiness.every((report) => report.missing.length > 0))
      .toBe(true);
    expect(record.manifest.decision).toBe("refused");
    expect(record.manifest.executed).toBe(false);
    expect(JSON.stringify(record.manifest)).not.toContain("icer");
    const burden = record.readiness.find((report) =>
      report.analysisType === "burden"
    );
    const costs = record.readiness.find((report) =>
      report.analysisType === "cost_effectiveness"
    );
    expect(burden?.missing.some((slot) => slot.id === "burden_measure"))
      .toBe(true);
    expect(costs?.missing.some((slot) => slot.id === "effect")).toBe(true);
    expect(HEALTH_ECONOMICS_REGISTRY.parameters).toHaveLength(0);
  });

  it("opens burden when a matching prevalence is pinned and keeps cost-effectiveness blocked", () => {
    const parsed = registry();
    const research = parsed.cases[0];
    const burden = evaluateAnalysisReadiness(research, parsed, "burden");
    const costs = evaluateAnalysisReadiness(
      research,
      parsed,
      "cost_effectiveness",
    );
    expect(burden.gate).toBe("ready");
    expect(burden.missing).toHaveLength(0);
    expect(burden.available[0]?.admissible).toBe(true);
    expect(costs.gate).toBe("blocked");
    expect(costs.missing.map((slot) => slot.id)).toContain("effect");
  });

  it("refuses to reuse a parameter in another country without a transportability record", () => {
    const parsed = registry({
      cases: [
        researchCase({
          geography: { level: "country", code: "KE", label: "Kenya" },
        }),
      ],
    });
    const burden = evaluateAnalysisReadiness(
      parsed.cases[0],
      parsed,
      "burden",
    );
    expect(burden.gate).toBe("blocked");
    expect(burden.applicabilityConcerns.map((concern) => concern.dimension))
      .toContain("geography");
  });

  it("accepts an explicit transportability assumption", () => {
    const parsed = registry({
      cases: [
        researchCase({
          geography: { level: "country", code: "KE", label: "Kenya" },
        }),
      ],
      transportability: [
        {
          id: "transport-geo",
          parameterId: "prev",
          parameterVersion: 1,
          dimension: "geography",
          fromLabel: "US",
          toLabel: "KE",
          assumption:
            "Reviewer states the US prevalence applies to Kenya for this question.",
          decision: "applicable",
          reviewer: "reviewer",
          reviewedAt: "2021-02-01",
        },
      ],
    });
    const burden = evaluateAnalysisReadiness(
      parsed.cases[0],
      parsed,
      "burden",
    );
    expect(burden.applicabilityConcerns).toHaveLength(0);
    expect(burden.gate).toBe("ready");
  });

  it("does not apply a transportability approval to a different endpoint", () => {
    const parsed = registry({
      cases: [
        researchCase({
          geography: { level: "country", code: "JP", label: "Japan" },
        }),
      ],
      transportability: [
        {
          id: "transport-geo",
          parameterId: "prev",
          parameterVersion: 1,
          dimension: "geography",
          fromLabel: "US",
          toLabel: "KE",
          assumption: "Reviewer states the US prevalence applies to Kenya.",
          decision: "applicable",
          reviewer: "reviewer",
          reviewedAt: "2021-02-01",
        },
      ],
    });
    const burden = evaluateAnalysisReadiness(
      parsed.cases[0],
      parsed,
      "burden",
    );
    expect(burden.gate).toBe("blocked");
    expect(burden.applicabilityConcerns.map((concern) => concern.dimension))
      .toContain("geography");
  });

  it("blocks a parameter whose condition label differs from the case", () => {
    const parsed = registry({
      cases: [researchCase({ condition: { label: "Condition B" } })],
    });
    const burden = evaluateAnalysisReadiness(
      parsed.cases[0],
      parsed,
      "burden",
    );
    expect(burden.gate).toBe("blocked");
    expect(burden.applicabilityConcerns.map((concern) => concern.dimension))
      .toContain("condition");

    const transported = registry({
      cases: [researchCase({ condition: { label: "Condition B" } })],
      transportability: [
        {
          id: "transport-condition",
          parameterId: "prev",
          parameterVersion: 1,
          dimension: "condition",
          fromLabel: "Condition A",
          toLabel: "Condition B",
          assumption:
            "Reviewer states the Condition A prevalence applies to Condition B.",
          decision: "applicable",
          reviewer: "reviewer",
          reviewedAt: "2021-02-01",
        },
      ],
    });
    const cleared = evaluateAnalysisReadiness(
      transported.cases[0],
      transported,
      "burden",
    );
    expect(cleared.applicabilityConcerns).toHaveLength(0);
    expect(cleared.gate).toBe("ready");
  });

  it("blocks a monetary input whose currency differs from the case", () => {
    const cost = parameter("cost", "unit_cost", "cost", "obs-cost", {
      value: { value: 40, unit: "USD per visit" },
      monetary: true,
      priceYear: 2020,
      currency: "EUR",
      sourceRole: "fee_schedule",
    });
    const parsed = registry({
      observations: [observation("obs-prev"), observation("obs-cost")],
      parameters: [
        parameter("prev", "prevalence", "epidemiology", "obs-prev"),
        cost,
      ],
      cases: [
        researchCase({
          currency: "USD",
          priceYear: 2020,
          parameterPins: [
            { id: "prev", version: 1 },
            { id: "cost", version: 1 },
          ],
        }),
      ],
    });
    const burden = evaluateAnalysisReadiness(
      parsed.cases[0],
      parsed,
      "burden",
    );
    expect(burden.gate).toBe("blocked");
    expect(burden.applicabilityConcerns.map((concern) => concern.dimension))
      .toContain("currency");

    const converted = registry({
      observations: [observation("obs-prev"), observation("obs-cost")],
      parameters: [
        parameter("prev", "prevalence", "epidemiology", "obs-prev"),
        cost,
      ],
      cases: [
        researchCase({
          currency: "USD",
          priceYear: 2020,
          parameterPins: [
            { id: "prev", version: 1 },
            { id: "cost", version: 1 },
          ],
        }),
      ],
      transportability: [
        {
          id: "transport-currency",
          parameterId: "cost",
          parameterVersion: 1,
          dimension: "currency",
          fromLabel: "EUR",
          toLabel: "USD",
          assumption:
            "Reviewer records an explicit EUR to USD conversion for this case. The rate is not invented here.",
          decision: "applicable",
          reviewer: "reviewer",
          reviewedAt: "2021-02-01",
        },
      ],
    });
    const cleared = evaluateAnalysisReadiness(
      converted.cases[0],
      converted,
      "burden",
    );
    expect(cleared.applicabilityConcerns).toHaveLength(0);
    expect(cleared.gate).toBe("ready");
  });

  it("rejects a point parameter built from an inequality observation", () => {
    expect(() =>
      registry({
        observations: [
          {
            ...observation("obs-prev"),
            value: { value: 0.2, unit: "proportion", comparator: "lt" },
          },
        ],
      })
    ).toThrow(/comparator is lt/);
  });

  it("does not let a synthetic fixture or a missing slot satisfy burden", () => {
    const synthetic = registry({
      parameters: [
        parameter("prev", "prevalence", "epidemiology", "obs-prev", {
          status: "synthetic_fixture",
          source: { ...source, extractionNotes: "synthetic fixture" },
          observationIds: [],
        }),
      ],
    });
    const syntheticReport = evaluateAnalysisReadiness(
      synthetic.cases[0],
      synthetic,
      "burden",
    );
    expect(syntheticReport.gate).toBe("blocked");
    expect(syntheticReport.available[0]?.admissible).toBe(false);
    expect(syntheticReport.unresolvedDecisions.join(" ")).toContain(
      "synthetic",
    );

    const missing = registry({
      parameters: [
        parameter("prev", "prevalence", "epidemiology", "obs-prev", {
          status: "missing",
          value: { value: null, unit: "proportion" },
          observationIds: [],
          source: undefined,
          sourceRole: undefined,
        }),
      ],
    });
    const missingReport = evaluateAnalysisReadiness(
      missing.cases[0],
      missing,
      "burden",
    );
    expect(missingReport.gate).toBe("blocked");
    expect(missingReport.missing.some((slot) => slot.id === "burden_measure"))
      .toBe(true);
  });

  it("rejects a sourced parameter that cites a synthetic observation", () => {
    expect(() =>
      registry({
        observations: [
          {
            ...observation("obs-prev"),
            status: "synthetic_fixture",
            source: { ...source, extractionNotes: "synthetic fixture" },
          },
        ],
      })
    ).toThrow(/synthetic fixture observation/);

    const parsed = registry();
    const dirty: HealthEconomicsRegistry = {
      ...parsed,
      observations: parsed.observations.map((item) => ({
        ...item,
        status: "synthetic_fixture",
        source: { ...source, extractionNotes: "synthetic fixture" },
      })),
    };
    const burden = evaluateAnalysisReadiness(dirty.cases[0], dirty, "burden");
    expect(burden.gate).toBe("blocked");
    expect(burden.available[0]?.admissible).toBe(false);
    expect(burden.missing.some((slot) => slot.id === "burden_measure")).toBe(
      true,
    );
    expect(burden.unresolvedDecisions.join(" ")).toContain("synthetic");
  });

  it("requires a natural-unit consequence in the declared outcome unit", () => {
    const shared = {
      analysisType: "cost_effectiveness" as const,
      intervention: { id: "int-a", label: "Intervention A" },
      comparators: [{ id: "comp-a", label: "Status quo" }],
      outcomes: [{ id: "out-deaths", label: "Deaths", unit: "deaths" }],
      currency: "USD",
      priceYear: 2020,
      perspective: { role: "payer" as const, definition: "Payer costs" },
    };
    const ratioOnly = registry({
      observations: [
        observation("obs-prev"),
        observation("obs-effect", "empirical_study"),
      ],
      parameters: [
        parameter("prev", "prevalence", "epidemiology", "obs-prev"),
        parameter("effect", "hazard_ratio", "effectiveness", "obs-effect", {
          value: { value: 0.8, unit: "ratio" },
          interventionId: "int-a",
          outcomeId: "out-deaths",
        }),
      ],
      cases: [
        researchCase({
          ...shared,
          parameterPins: [
            { id: "prev", version: 1 },
            { id: "effect", version: 1 },
          ],
        }),
      ],
    });
    const ratioReport = evaluateAnalysisReadiness(
      ratioOnly.cases[0],
      ratioOnly,
      "cost_effectiveness",
    );
    expect(ratioReport.missing.map((slot) => slot.id)).toContain(
      "consequence",
    );

    const counted = registry({
      observations: [
        observation("obs-prev"),
        observation("obs-effect", "empirical_study"),
        observation("obs-deaths"),
      ],
      parameters: [
        parameter("prev", "prevalence", "epidemiology", "obs-prev"),
        parameter("effect", "hazard_ratio", "effectiveness", "obs-effect", {
          value: { value: 0.8, unit: "ratio" },
          interventionId: "int-a",
          outcomeId: "out-deaths",
        }),
        parameter("deaths", "deaths", "mortality", "obs-deaths", {
          value: { value: 12, unit: "deaths" },
          outcomeId: "out-deaths",
        }),
      ],
      cases: [
        researchCase({
          ...shared,
          parameterPins: [
            { id: "prev", version: 1 },
            { id: "effect", version: 1 },
            { id: "deaths", version: 1 },
          ],
        }),
      ],
    });
    const countedReport = evaluateAnalysisReadiness(
      counted.cases[0],
      counted,
      "cost_effectiveness",
    );
    expect(countedReport.missing.map((slot) => slot.id)).not.toContain(
      "consequence",
    );
  });

  it("asks for discount rates when the horizon is more than 365 days", () => {
    const horizonCase = (amount: number) =>
      registry({
        cases: [
          researchCase({
            analysisType: "budget_impact",
            timeHorizon: { unit: "days", amount },
            intervention: { id: "int-a", label: "Intervention A" },
            comparators: [{ id: "comp-a", label: "Status quo" }],
            currency: "USD",
            priceYear: 2020,
            perspective: { role: "payer", definition: "Payer costs" },
          }),
        ],
      });
    const long = evaluateAnalysisReadiness(
      horizonCase(730).cases[0],
      horizonCase(730),
      "budget_impact",
    );
    expect(long.missing.map((slot) => slot.id)).toContain("discount_rate");
    expect(long.gate).toBe("blocked");
    expect(isStructurallyComplete(long)).toBe(false);
    expect(long.unresolvedDecisions.join(" ")).toContain("Discount rates");
    const oneYear = evaluateAnalysisReadiness(
      horizonCase(365).cases[0],
      horizonCase(365),
      "budget_impact",
    );
    expect(oneYear.required.map((slot) => slot.id)).not.toContain(
      "discount_rate",
    );
    expect(oneYear.unresolvedDecisions.join(" ")).not.toContain(
      "Discount rates",
    );
  });

  it("does not treat trial completion as a treatment effect", () => {
    const parsed = registry({
      observations: [
        observation("obs-prev"),
        observation("obs-trial", "registry_status"),
      ],
      parameters: [
        parameter("prev", "prevalence", "epidemiology", "obs-prev"),
        parameter("effect", "hazard_ratio", "effectiveness", "obs-trial", {
          value: { value: 0.8, unit: "ratio" },
          interventionId: "int-a",
        }),
      ],
      cases: [
        researchCase({
          analysisType: "cost_effectiveness",
          intervention: { id: "int-a", label: "Intervention A" },
          comparators: [{ id: "comp-a", label: "Status quo" }],
          parameterPins: [
            { id: "prev", version: 1 },
            { id: "effect", version: 1 },
          ],
        }),
      ],
    });
    const report = evaluateAnalysisReadiness(
      parsed.cases[0],
      parsed,
      "cost_effectiveness",
    );
    expect(report.unresolvedDecisions.join(" ")).toContain(
      "cannot support a treatment effect",
    );
    expect(report.missing.map((slot) => slot.id)).toContain("effect");
  });

  it("records an analyst assumption without hiding it", () => {
    const parsed = registry({
      parameters: [
        parameter("prev", "prevalence", "epidemiology", "obs-prev", {
          status: "analyst_assumption",
          assumptionRationale: "Held at the observation pending a local study.",
          observationIds: [],
          source: undefined,
          sourceRole: undefined,
        }),
      ],
    });
    const burden = evaluateAnalysisReadiness(
      parsed.cases[0],
      parsed,
      "burden",
    );
    expect(burden.gate).toBe("ready");
    expect(isStructurallyComplete(burden)).toBe(true);
    expect(burden.unresolvedDecisions.join(" ")).toContain(
      "analyst assumption",
    );
    const manifest = buildRunManifest(parsed.cases[0], burden);
    expect(manifest.decision).toBe("accepted_not_executed");
    expect(manifest.executed).toBe(false);
    expect(manifest.reasons.join(" ")).toContain("analyst assumption");
    expect(manifest.reasons.join(" ")).toContain("No numeric engine");
  });
});

describe("readiness gate contract", () => {
  function budgetRegistry(
    extra: Record<string, unknown> = {},
  ) {
    return registry({
      cases: [
        researchCase({
          analysisType: "budget_impact",
          timeHorizon: { unit: "years", amount: 2 },
          intervention: { id: "int-a", label: "Intervention A" },
          comparators: [{ id: "comp-a", label: "Status quo" }],
          currency: "USD",
          priceYear: 2020,
          perspective: { role: "payer", definition: "Payer costs" },
          ...extra,
        }),
      ],
    });
  }

  it("treats an explicit zero discount rate as recorded and still blocks when the rate is absent", () => {
    const missingRegistry = budgetRegistry();
    const missing = evaluateAnalysisReadiness(
      missingRegistry.cases[0],
      missingRegistry,
      "budget_impact",
    );
    expect(missing.gate).toBe("blocked");
    expect(missing.missing.map((slot) => slot.id)).toContain("discount_rate");
    expect(missing.unresolvedDecisions.join(" ")).toContain("Discount rates");
    const refused = buildRunManifest(missingRegistry.cases[0], missing);
    expect(refused.decision).toBe("refused");
    expect(refused.reasons.join(" ")).toContain("Discount rates");

    const zeroRegistry = budgetRegistry({
      discountRate: { costs: 0, consequences: 0 },
    });
    const zero = evaluateAnalysisReadiness(
      zeroRegistry.cases[0],
      zeroRegistry,
      "budget_impact",
    );
    expect(zero.missing.map((slot) => slot.id)).not.toContain("discount_rate");
    expect(zero.required.find((slot) => slot.id === "discount_rate")?.met)
      .toBe(true);
    expect(zero.unresolvedDecisions.join(" ")).not.toContain("Discount rates");
    expect(zero.gate).toBe(
      isStructurallyComplete(zero) ? "ready" : "blocked",
    );
  });

  it("does not ask a burden analysis for a discount rate", () => {
    const parsed = registry({
      cases: [
        researchCase({
          timeHorizon: { unit: "lifetime", amount: 1 },
        }),
      ],
    });
    const burden = evaluateAnalysisReadiness(
      parsed.cases[0],
      parsed,
      "burden",
    );
    expect(burden.required.map((slot) => slot.id)).not.toContain(
      "discount_rate",
    );
    expect(burden.gate).toBe("ready");
    expect(burden.unresolvedDecisions.join(" ")).not.toContain(
      "Discount rates",
    );
  });

  it("keeps review status from opening or closing the gate", () => {
    for (const reviewStatus of ["draft", "in_review", "reviewed", "rejected"]) {
      const parsed = registry({
        cases: [researchCase({ reviewStatus })],
      });
      const burden = evaluateAnalysisReadiness(
        parsed.cases[0],
        parsed,
        "burden",
      );
      expect(burden.gate, reviewStatus).toBe("ready");
      expect(burden.reviewStatus).toBe(reviewStatus);
      expect(isStructurallyComplete(burden)).toBe(true);
      expect(burden.unresolvedDecisions.join(" ")).not.toContain(
        "Review status",
      );
    }

    const reviewedIncomplete = registry({
      cases: [
        researchCase({ reviewStatus: "reviewed", parameterPins: [] }),
      ],
    });
    const blocked = evaluateAnalysisReadiness(
      reviewedIncomplete.cases[0],
      reviewedIncomplete,
      "burden",
    );
    expect(blocked.gate).toBe("blocked");
    expect(blocked.reviewStatus).toBe("reviewed");
    expect(isStructurallyComplete(blocked)).toBe(false);
    expect(blocked.unresolvedDecisions.join(" ")).toContain(
      "Review status is reviewed while required inputs are still missing.",
    );
    expect(
      buildRunManifest(reviewedIncomplete.cases[0], blocked).reasons.join(
        " ",
      ),
    ).toContain("Review status is reviewed");
  });

  it("labels an open gate as structurally complete and keeps assumptions visible", () => {
    const parsed = registry({
      parameters: [
        parameter("prev", "prevalence", "epidemiology", "obs-prev", {
          status: "analyst_assumption",
          assumptionRationale: "Held at the observation pending a local study.",
          observationIds: [],
          source: undefined,
          sourceRole: undefined,
        }),
      ],
      cases: [researchCase({ reviewStatus: "rejected" })],
    });
    const burden = evaluateAnalysisReadiness(
      parsed.cases[0],
      parsed,
      "burden",
    );
    const markup = renderToStaticMarkup(
      createElement(ReadinessView, {
        records: [{
          researchCase: parsed.cases[0],
          readiness: [burden],
          manifest: buildRunManifest(parsed.cases[0], burden),
        }],
      }),
    );
    expect(markup).toContain(READINESS_GATE_CONTRACT);
    expect(markup).toContain("structurally complete");
    expect(markup).toContain("Unresolved methodological decisions remain");
    expect(markup).toContain("not approval to publish a ratio");
    expect(markup).toContain("Review status: rejected");
    expect(markup).not.toContain(">ready<");
  });
});

describe("health economics boundaries", () => {
  it("does not import deal, valuation, or trial-completion modules", () => {
    const directory = join(process.cwd(), "src/lib/healthEconomics");
    const files = readdirSync(directory).filter((file) => file.endsWith(".ts"));
    const banned = [
      "dataset.verified",
      "burdenCapitalGap",
      "rnpvSimulator",
      "rnpvBenchmarks",
      "getVerifiedDataset",
    ];
    for (const file of files) {
      const text = readFileSync(join(directory, file), "utf8");
      for (const token of banned) {
        expect(text.includes(token), `${file} mentions ${token}`).toBe(false);
      }
    }
  });
});

describe("health economics readiness route", () => {
  it("returns the blocked shell", async () => {
    const response = GET();
    const body = await response.json() as {
      cases: { manifest: { decision: string; executed: boolean } }[];
    };
    expect(response.status).toBe(200);
    expect(body.cases[0]?.manifest.decision).toBe("refused");
    expect(body.cases[0]?.manifest.executed).toBe(false);
  });
});

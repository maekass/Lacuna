import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/research/health-economics/readiness/route";
import { HEALTH_ECONOMICS_REGISTRY } from "@/lib/healthEconomics/catalog";
import { evaluateAnalysisReadiness } from "@/lib/healthEconomics/readiness";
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
    expect(burden.unresolvedDecisions.join(" ")).toContain(
      "analyst assumption",
    );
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

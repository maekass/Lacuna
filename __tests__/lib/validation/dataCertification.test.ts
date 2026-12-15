import { describe, expect, it } from "vitest";
import verifiedJson from "@/data/dataset.verified.json";
import { parseStaticVerifiedDatasetJson } from "@/lib/data/staticDataset";
import { minimalVerifiedDataset } from "../../helpers/fixtures";
import {
  createDailyCertification,
  DataCertification,
  generateVerificationBadge,
  useDataCertification,
} from "@/lib/validation/dataCertification";

const verifiedDataset = parseStaticVerifiedDatasetJson(verifiedJson);

describe("DataCertification.certify", () => {
  it("certifies verified company slice with quality score (success)", () => {
    const certifier = DataCertification.getInstance();
    const result = certifier.certify(
      minimalVerifiedDataset.companies,
      "companies",
    );

    expect(result.layers).toHaveLength(5);
    expect(result.qualityScore).toBeGreaterThan(0);
    expect(result.hash).toHaveLength(16);
    expect(result.summary).toContain("Certification");
  });

  it("fails schema validation for null data (error)", () => {
    const certifier = DataCertification.getInstance();
    const result = certifier.certify(null, "companies");
    expect(result.isValid).toBe(false);
    expect(result.layers[0].passed).toBe(false);
    expect(result.layers[0].details.join(" ")).toContain("not an object");
  });

  it("fails schema validation for empty array (edge)", () => {
    const certifier = DataCertification.getInstance();
    const result = certifier.certify([], "companies");
    expect(result.isValid).toBe(false);
    expect(result.layers[0].details).toContain("Empty dataset");
  });
});

describe("generateVerificationBadge", () => {
  it("maps high scores to A grade (success)", () => {
    const badge = generateVerificationBadge({
      isValid: true,
      qualityScore: 95,
      hash: "abc",
      timestamp: "",
      layers: [],
      summary: "",
    });
    expect(badge).toContain("A+");
    expect(badge).toContain("green");
  });

  it("maps low scores to C grade (edge)", () => {
    const badge = generateVerificationBadge({
      isValid: false,
      qualityScore: 75,
      hash: "abc",
      timestamp: "",
      layers: [],
      summary: "",
    });
    expect(badge).toContain("C");
    expect(badge).toContain("red");
  });
});

describe("createDailyCertification", () => {
  it("creates dated certification record (success)", () => {
    const daily = createDailyCertification(
      minimalVerifiedDataset.companies,
      "companies",
    );
    expect(daily.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(daily.hash).toHaveLength(16);
    expect(daily.details).toContain("Certification");
  });
});

describe("useDataCertification", () => {
  it("returns singleton instance (success)", () => {
    expect(useDataCertification()).toBe(DataCertification.getInstance());
  });
});

describe("verified dataset daily certification", () => {
  const certifier = DataCertification.getInstance();

  it("certifies companies, including founding years before 1990", () => {
    const result = certifier.certify(verifiedDataset.companies, "companies");
    const consistency = result.layers.find((layer) =>
      layer.name === "Consistency"
    );

    const varian = verifiedDataset.companies.find((company) =>
      company.id === "c57"
    );
    expect(varian?.founded).toBe(1948);
    expect(result.isValid).toBe(true);
    expect(consistency?.passed).toBe(true);
    expect(consistency?.details.join(" ")).not.toContain("1948");
  });

  it("certifies deals that cite a single source field", () => {
    const result = certifier.certify(
      verifiedDataset.acquisitions,
      "acquisitions",
    );
    const schema = result.layers.find((layer) =>
      layer.name === "Schema Validation"
    );
    const provenance = result.layers.find((layer) =>
      layer.name === "Provenance"
    );

    expect(result.isValid).toBe(true);
    expect(schema?.details.join(" ")).not.toContain("Missing required field");
    expect(provenance?.passed).toBe(true);
    expect(provenance?.details.join(" ")).toContain("Source coverage: 100.0%");
  });

  it("checks one company object the same way it checks an array", () => {
    const varian = verifiedDataset.companies.find((company) =>
      company.id === "c57"
    );
    const result = certifier.certify(
      { ...varian, founded: 1700 },
      "companies",
    );
    const consistency = result.layers.find((layer) =>
      layer.name === "Consistency"
    );
    const quality = result.layers.find((layer) => layer.name === "Quality");
    expect(consistency?.details.join(" ")).toContain("1700");
    expect(quality?.details.join(" ")).toContain(
      "Small dataset size (1 records)",
    );
  });

  it("records an out-of-range founding year on a real company copy", () => {
    const varian = verifiedDataset.companies.find((company) =>
      company.id === "c57"
    );
    expect(varian?.founded).toBe(1948);

    const result = certifier.certify(
      [{ ...varian, founded: 1700 }],
      "companies",
    );
    const consistency = result.layers.find((layer) =>
      layer.name === "Consistency"
    );
    expect(consistency?.details.join(" ")).toContain("1700");
  });

  it("fails schema when a deal copy drops its source", () => {
    const { source, ...withoutSource } = verifiedDataset.acquisitions[0];
    expect(source.length).toBeGreaterThan(0);
    const result = certifier.certify([withoutSource], "acquisitions");
    expect(result.layers[0].passed).toBe(false);
    expect(result.layers[0].details.join(" ")).toContain(
      "Missing required field: source",
    );
  });
});

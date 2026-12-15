import { describe, expect, it } from "vitest";
import verifiedJson from "@/data/dataset.verified.json";
import { parseStaticVerifiedDatasetJson } from "@/lib/data/staticDataset";
import type {
  VerifiedAcquisition,
  VerifiedCompany,
} from "@/lib/data/datasetSchema";
import { minimalVerifiedDataset } from "../../helpers/fixtures";
import {
  createDailyCertification,
  DataCertification,
  generateVerificationBadge,
  useDataCertification,
} from "@/lib/validation/dataCertification";

const verifiedDataset = parseStaticVerifiedDatasetJson(verifiedJson);
const certifier = DataCertification.getInstance();
const varian = verifiedDataset.companies.find((company) =>
  company.id === "c57"
);
const modern = verifiedDataset.companies.find((company) =>
  company.name === "Modern Fertility"
);
const deal = verifiedDataset.acquisitions[0];

if (!varian || !modern || !deal) {
  throw new Error("verified certification fixtures are missing");
}

function layer(
  data: unknown,
  dataType: "companies" | "acquisitions",
  name: string,
) {
  return certifier.certify(data, dataType).layers.find((item) =>
    item.name === name
  );
}

describe("DataCertification.certify", () => {
  it("certifies a real company slice at 100", () => {
    const result = certifier.certify(
      minimalVerifiedDataset.companies,
      "companies",
    );

    expect(result.layers).toHaveLength(5);
    expect(result.isValid).toBe(true);
    expect(result.qualityScore).toBe(100);
    expect(result.layers.every((item) => item.score === 100)).toBe(true);
    expect(result.hash).toHaveLength(16);
    expect(result.summary).toContain("5/5 layers passed");
  });

  it("fails schema validation for null data (error)", () => {
    const result = certifier.certify(null, "companies");
    expect(result.isValid).toBe(false);
    expect(result.qualityScore).toBeLessThan(100);
    expect(result.layers[0].passed).toBe(false);
    expect(result.layers[0].details.join(" ")).toContain("not an object");
  });

  it("fails schema validation for empty array (edge)", () => {
    const result = certifier.certify([], "companies");
    expect(result.isValid).toBe(false);
    expect(result.layers[0].details).toContain("Empty dataset");
  });
});

describe("generateVerificationBadge", () => {
  it("maps 100 to A+", () => {
    const badge = generateVerificationBadge({
      isValid: true,
      qualityScore: 100,
      hash: "abc",
      timestamp: "",
      layers: [],
      summary: "",
    });
    expect(badge).toContain("A+");
    expect(badge).toContain("100/100");
    expect(badge).toContain("green");
  });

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
  it("creates a passing daily record for the verified companies", () => {
    const daily = createDailyCertification(
      verifiedDataset.companies,
      "companies",
    );
    expect(daily.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(daily.hash).toHaveLength(16);
    expect(daily.isValid).toBe(true);
    expect(daily.qualityScore).toBe(100);
    expect(daily.details).toContain("5/5 layers passed");
  });
});

describe("useDataCertification", () => {
  it("returns singleton instance (success)", () => {
    expect(useDataCertification()).toBe(DataCertification.getInstance());
  });
});

describe("verified dataset daily certification", () => {
  it("scores companies at 100, including founding years before 1990", () => {
    const result = certifier.certify(verifiedDataset.companies, "companies");
    const consistency = layer(
      verifiedDataset.companies,
      "companies",
      "Consistency",
    );
    const completeness = layer(
      verifiedDataset.companies,
      "companies",
      "Completeness",
    );

    expect(varian?.founded).toBe(1948);
    expect(modern?.totalFunding).toBe(155);
    expect(modern?.lastKnownValuation).toBe(225);
    expect(result.isValid).toBe(true);
    expect(result.qualityScore).toBe(100);
    expect(result.layers.every((item) => item.passed && item.score === 100))
      .toBe(true);
    expect(consistency?.details.join(" ")).not.toContain("1948");
    expect(consistency?.details.join(" ")).not.toContain("seems high");
    expect(completeness?.details.join(" ")).toContain(
      "catalogEntryDate left null",
    );
  });

  it("scores deals at 100 with one source field each", () => {
    const result = certifier.certify(
      verifiedDataset.acquisitions,
      "acquisitions",
    );
    const provenance = layer(
      verifiedDataset.acquisitions,
      "acquisitions",
      "Provenance",
    );

    expect(result.isValid).toBe(true);
    expect(result.qualityScore).toBe(100);
    expect(provenance?.passed).toBe(true);
    expect(provenance?.score).toBe(100);
    expect(provenance?.details.join(" ")).toContain("Source coverage: 100.0%");
    expect(provenance?.details.join(" ")).toContain(
      "Resolvable URL or SEC citations:",
    );
    expect(provenance?.details.join(" ")).not.toContain("Low source density");
  });

  it("fails consistency for one company object with a year outside 1800", () => {
    expect(varian).toBeDefined();
    const company = { ...varian, founded: 1700 } as VerifiedCompany;
    const result = certifier.certify(company, "companies");
    const consistency = layer(company, "companies", "Consistency");
    const quality = layer(company, "companies", "Quality");

    expect(result.isValid).toBe(false);
    expect(result.qualityScore).toBeLessThan(100);
    expect(consistency?.passed).toBe(false);
    expect(consistency?.details.join(" ")).toContain("1700");
    expect(quality?.details.join(" ")).toContain("1 record");
  });

  it("keeps a disclosed funding-to-valuation pair", () => {
    expect(modern).toBeDefined();
    const result = certifier.certify([modern], "companies");
    expect(layer([modern], "companies", "Consistency")?.passed).toBe(true);
    expect(result.isValid).toBe(true);
    expect(result.qualityScore).toBe(100);
  });

  it("does not certify 100 when one company in the file has a bad year", () => {
    const broken = verifiedDataset.companies.map((company) =>
      company.id === "c57" ? { ...company, founded: 1700 } : company
    );
    const result = certifier.certify(broken, "companies");
    expect(result.isValid).toBe(false);
    expect(result.qualityScore).toBeLessThan(100);
  });
});

describe("certification failures on copies of real records", () => {
  it("fails when a deal copy drops its source", () => {
    const { source, ...withoutSource } = deal;
    expect(source.length).toBeGreaterThan(0);
    const result = certifier.certify([withoutSource], "acquisitions");
    expect(result.isValid).toBe(false);
    expect(result.layers[0].passed).toBe(false);
    expect(result.layers[0].details.join(" ")).toContain(
      "Missing required field: source",
    );
  });

  const companyCases: Array<[string, Partial<VerifiedCompany>]> = [
    ["blank name", { name: "  " }],
    ["empty sources", { sources: [] }],
    ["blank source string", { sources: ["  "] }],
    ["non-integer founded year", { founded: 1948.5 }],
  ];

  it.each(companyCases)(
    "fails schema for a company with %s",
    (_label, patch) => {
      const result = certifier.certify(
        [{ ...varian, ...patch }],
        "companies",
      );
      expect(result.layers[0].passed).toBe(false);
      expect(result.isValid).toBe(false);
    },
  );

  const yearCases = [1700, 1799, new Date().getUTCFullYear() + 1];

  it.each(yearCases)("fails consistency for founding year %s", (founded) => {
    const consistency = layer(
      [{ ...varian, founded }],
      "companies",
      "Consistency",
    );
    expect(consistency?.passed).toBe(false);
    expect(consistency?.details.join(" ")).toContain(String(founded));
  });

  it("fails schema for an impossible announcement date", () => {
    const schema = layer(
      [{ ...deal, announcedDate: "2020-02-31" }],
      "acquisitions",
      "Schema Validation",
    );
    expect(schema?.passed).toBe(false);
    expect(schema?.details.join(" ")).toContain("Invalid field: announcedDate");
  });

  it("fails schema for a whitespace deal source", () => {
    const schema = layer(
      [{ ...deal, source: "   " }],
      "acquisitions",
      "Schema Validation",
    );
    expect(schema?.passed).toBe(false);
    expect(schema?.details.join(" ")).toContain("Invalid field: source");
  });

  it("fails consistency when close is before announcement", () => {
    const patched: VerifiedAcquisition = {
      ...deal,
      announcedDate: "2021-06-01",
      closedDate: "2020-01-15",
    };
    const consistency = layer([patched], "acquisitions", "Consistency");
    expect(consistency?.passed).toBe(false);
    expect(consistency?.details.join(" ")).toContain(
      "closedDate 2020-01-15 is before announcedDate 2021-06-01",
    );
  });

  it("fails consistency for a future announcement year", () => {
    const year = new Date().getUTCFullYear() + 1;
    const consistency = layer(
      [{ ...deal, announcedDate: `${year}-01-15`, closedDate: undefined }],
      "acquisitions",
      "Consistency",
    );
    expect(consistency?.passed).toBe(false);
    expect(consistency?.details.join(" ")).toContain(String(year));
  });

  it("fails consistency for a negative deal value", () => {
    const consistency = layer(
      [{ ...deal, dealValue: -1 }],
      "acquisitions",
      "Consistency",
    );
    expect(consistency?.passed).toBe(false);
    expect(consistency?.details.join(" ")).toContain("Negative dealValue");
  });

  it("fails consistency for a negative company valuation", () => {
    const consistency = layer(
      [{ ...modern, lastKnownValuation: -5 }],
      "companies",
      "Consistency",
    );
    expect(consistency?.passed).toBe(false);
    expect(consistency?.details.join(" ")).toContain(
      "Negative lastKnownValuation",
    );
  });

  it("reports prose citations as unresolved without lowering a present source", () => {
    const prose = {
      ...deal,
      source: "TechCrunch - acquisition coverage (May 2021)",
    };
    const provenance = layer([prose], "acquisitions", "Provenance");
    expect(provenance?.score).toBe(100);
    expect(provenance?.details.join(" ")).toContain(
      "Resolvable URL or SEC citations: 0/1",
    );
  });
});

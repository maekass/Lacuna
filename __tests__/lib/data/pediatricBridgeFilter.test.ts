import { describe, expect, it } from "vitest";
import verifiedJson from "@/data/dataset.verified.json";
import {
  filterPediatricBridgeCompanies,
  isPediatricBridgeCompany,
  PEDIATRIC_BRIDGE_MATCH_LABEL,
  PEDIATRIC_BRIDGE_PATTERN,
  pediatricBridgeHaystack,
} from "@/lib/data/pediatricBridgeFilter";

describe("pediatricBridgeFilter", () => {
  it("uses the pediatric keyword pattern (success)", () => {
    expect(PEDIATRIC_BRIDGE_PATTERN.source).toBe(
      "\\b(?:pa?ediatrics?|newborns?|neonat\\w*|infants?|adolescen\\w*|child(?:ren|hood)?)\\b",
    );
    expect(PEDIATRIC_BRIDGE_PATTERN.flags).toBe("i");
    expect(PEDIATRIC_BRIDGE_MATCH_LABEL).toBe("Keyword match");
  });

  it("matches pediatric keywords in the name or description (success)", () => {
    const hits = [
      "Pediatric surgery devices",
      "Paediatric clinic",
      "Pediatrics practice",
      "Paediatrics unit",
      "Newborn screening",
      "Care for newborns",
      "Neonatal intensive support",
      "Neonate monitoring",
      "Infant formula research",
      "Infants in the trial",
      "Adolescent health",
      "Adolescence cohort",
      "Child health record",
      "Children's hospital supply",
      "Childhood screening",
    ];
    for (const description of hits) {
      expect(isPediatricBridgeCompany({ name: "Example", description })).toBe(
        true,
      );
    }
    expect(
      isPediatricBridgeCompany({
        name: "Pediatric Labs",
        description: "Adult assays",
      }),
    ).toBe(true);
  });

  it("treats a missing description as an empty string (edge)", () => {
    expect(pediatricBridgeHaystack({ name: "Pediatric Labs" })).toBe(
      "Pediatric Labs ",
    );
    expect(isPediatricBridgeCompany({ name: "Pediatric Labs" })).toBe(true);
    expect(pediatricBridgeHaystack({ name: "Example Co" })).toBe("Example Co ");
    expect(isPediatricBridgeCompany({ name: "Example Co" })).toBe(false);
    expect(
      isPediatricBridgeCompany({ name: "Example Co", description: undefined }),
    ).toBe(false);
  });

  it("does not match childbirth or childbearing (edge)", () => {
    expect(
      isPediatricBridgeCompany({
        name: "Example",
        description: "Supports childbirth and childbearing",
      }),
    ).toBe(false);
    expect(
      isPediatricBridgeCompany({
        name: "The Childbirth Center",
        description: "Childbearing support",
      }),
    ).toBe(false);
    expect(PEDIATRIC_BRIDGE_PATTERN.test("childbirth")).toBe(false);
    expect(PEDIATRIC_BRIDGE_PATTERN.test("childbearing")).toBe(false);
  });

  it("ignores sector and still matches after a non-match (edge)", () => {
    const adult = {
      name: "Adult Oncology",
      description: "Solid tumor assays",
      sector: "Pediatrics",
    };
    expect(isPediatricBridgeCompany(adult)).toBe(false);
    expect(isPediatricBridgeCompany(adult)).toBe(false);
    expect(
      isPediatricBridgeCompany({
        name: "Example",
        description: "pediatric surgery",
      }),
    ).toBe(true);
    expect(
      filterPediatricBridgeCompanies([
        adult,
        { name: "Generate Life Sciences", description: "newborn stem cell" },
      ]).map((company) => company.name),
    ).toEqual(["Generate Life Sciences"]);
  });

  it("matches verified companies on name and description only (success)", () => {
    const matches = filterPediatricBridgeCompanies(verifiedJson.companies);
    expect(matches.map((company) => company.name).sort()).toEqual([
      "Bolder Surgical",
      "Generate Life Sciences",
    ]);
    expect(matches.map((company) => company.sector).sort()).toEqual([
      "Gynecological Surgery",
      "Reproductive Health",
    ]);
    for (const company of matches) {
      const haystack = pediatricBridgeHaystack(company);
      expect(PEDIATRIC_BRIDGE_PATTERN.test(haystack)).toBe(true);
      expect(haystack.toLowerCase()).not.toContain(
        company.sector.toLowerCase(),
      );
    }

    const acquirerHits = verifiedJson.acquirers.filter((acquirer) =>
      isPediatricBridgeCompany(acquirer)
    );
    expect(acquirerHits.map((acquirer) => acquirer.name)).toEqual([
      "PerkinElmer (Revvity)",
    ]);
    expect(matches.some((company) => company.name.includes("PerkinElmer")))
      .toBe(false);

    const bolderDeal = verifiedJson.acquisitions.find((deal) =>
      deal.id === "deal24"
    );
    expect(bolderDeal?.strategicRationale).toBeTruthy();
    expect(
      PEDIATRIC_BRIDGE_PATTERN.test(bolderDeal?.strategicRationale ?? ""),
    ).toBe(true);
    expect(
      isPediatricBridgeCompany({
        name: "Bolder Surgical",
        description: "",
      }),
    ).toBe(false);
  });
});

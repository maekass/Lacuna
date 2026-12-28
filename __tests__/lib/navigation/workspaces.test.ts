import { describe, expect, it } from "vitest";
import {
  LEGACY_HASH_REDIRECTS,
  sectionsForPath,
  workspaceForPath,
} from "@/lib/navigation/workspaces";

describe("sectionsForPath", () => {
  it("returns the deals outline on the workspace root", () => {
    expect(sectionsForPath("/deals").map((section) => section.id)).toContain(
      "sector-deals",
    );
    expect(sectionsForPath("/intelligence").map((section) => section.id))
      .not.toContain("sector-deals");
    expect(sectionsForPath("/deals").map((section) => section.id)).toContain(
      "network",
    );
    expect(sectionsForPath("/deals/").map((section) => section.id)).toContain(
      "network",
    );
  });

  it("hides the outline on nested deal routes", () => {
    expect(workspaceForPath("/deals/deal1")?.slug).toBe("deals");
    expect(sectionsForPath("/deals/deal1")).toEqual([]);
    expect(sectionsForPath("/deals/staging/deal1")).toEqual([]);
  });

  it("lists the pediatric keyword section on the research outline", () => {
    expect(sectionsForPath("/research").map((section) => section.id)).toContain(
      "pediatric-keyword-match",
    );
    expect(sectionsForPath("/deals").map((section) => section.id)).not
      .toContain("pediatric-keyword-match");
  });

  it("lists HEART diligence on the research and payer-ops outlines", () => {
    expect(sectionsForPath("/research").map((section) => section.id))
      .toContain("heart-diligence");
    expect(sectionsForPath("/payer-ops").map((section) => section.id))
      .toContain("heart-diligence");
    expect(sectionsForPath("/deals").map((section) => section.id)).not
      .toContain("heart-diligence");
  });

  it("keeps duplicate legacy hashes on their previous destinations", () => {
    expect(LEGACY_HASH_REDIRECTS.network).toBe("/deals#network");
    expect(LEGACY_HASH_REDIRECTS.matrix).toBe("/deals#matrix");
    expect(LEGACY_HASH_REDIRECTS["heart-diligence"]).toBe(
      "/research#heart-diligence",
    );
  });

  it("hides the outline on nested research routes", () => {
    expect(workspaceForPath("/research/biotheranostics")?.slug).toBe(
      "research",
    );
    expect(sectionsForPath("/research/biotheranostics")).toEqual([]);
    expect(sectionsForPath("/")).toEqual([]);
  });
});

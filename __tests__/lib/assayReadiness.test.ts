import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ASSAY_RECORD_MISSING,
  ASSAY_RECORDS,
  assayStagesInUse,
  filterDealsByAssayStage,
  getAssayRecord,
  groupAssayDossiers,
} from "@/lib/assayReadiness";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";

const ROOT = path.resolve(__dirname, "../..");

describe("assay readiness lookup", () => {
  it("keeps four slug-keyed records and the empty-state sentence", () => {
    expect(Object.keys(ASSAY_RECORDS).sort()).toEqual([
      "bioreference-health",
      "biotheranostics",
      "celmatix",
      "gynesonics",
    ]);
    expect(ASSAY_RECORD_MISSING).toBe(
      "Explicit uncertainty: Assay validation record not yet documented in public dataset.",
    );
  });

  it("matches name, slug, catalog id, and case without throwing", () => {
    expect(getAssayRecord("Biotheranostics")?.format).toBe(
      "RT-PCR Gene Expression (Breast Cancer Index)",
    );
    expect(getAssayRecord("  BIOTHERANOSTICS ")?.stage).toBe(
      "Clinically Validated (IVD/FDA)",
    );
    expect(getAssayRecord("biotheranostics")?.companySlugOrName).toBe(
      "Biotheranostics",
    );
    expect(getAssayRecord("c24")?.companySlugOrName).toBe("Biotheranostics");
    expect(getAssayRecord("BioReference Health")?.stage).toBe(
      "Analytically Validated (LDT/CLIA)",
    );
    expect(getAssayRecord("bioreference-health")?.format).toBe(
      "Immunoassay & Clinical Pathology (4Kscore / Women's Health)",
    );
    expect(getAssayRecord("BioReference")?.companySlugOrName).toBe(
      "BioReference Health",
    );
    expect(getAssayRecord("Celmatix")?.stage).toBe("Cell-Based / Functional");
    expect(getAssayRecord("celmatix")?.format).toBe(
      "Ovarian Aging & Granulosa Cell Functional Screens",
    );
    expect(getAssayRecord("c35")?.companySlugOrName).toBe("Celmatix");
    expect(getAssayRecord("Gynesonics")?.stage).toBe(
      "Clinically Validated (IVD/FDA)",
    );
    expect(getAssayRecord("gynesonics")?.format).toBe(
      "Intrauterine Ultrasound-Guided RF System (Device/Diagnostic Hybrid)",
    );
    expect(getAssayRecord("c26")?.companySlugOrName).toBe("Gynesonics");

    expect(getAssayRecord("")).toBeNull();
    expect(getAssayRecord("   ")).toBeNull();
    expect(getAssayRecord("Sequenom")).toBeNull();
    expect(getAssayRecord("Hologic")).toBeNull();
    expect(getAssayRecord("Acquired Celmatix rival")).toBeNull();
    expect(getAssayRecord(undefined as unknown as string)).toBeNull();
    expect(getAssayRecord(null as unknown as string)).toBeNull();
  });

  it("matches longer catalog names for both BioReference asset bundles", () => {
    const clinical = getAssayRecord(
      "BioReference Health (clinical, women's health, urology and 4Kscore assets)",
    );
    const reproductive = getAssayRecord(
      "BioReference Health (clinical diagnostics and reproductive & women's health, outside NY/NJ)",
    );
    expect(clinical?.companySlugOrName).toBe("BioReference Health");
    expect(reproductive?.companySlugOrName).toBe("BioReference Health");
    expect(clinical).toBe(reproductive);
  });

  it("links curated companies to their verified dossiers", () => {
    const dataset = getStaticVerifiedDataset();
    const groups = groupAssayDossiers(
      dataset.acquisitions.map((deal) => ({
        id: deal.id,
        targetName: deal.targetName,
      })),
    );
    expect(groups.map((group) => group.record.companySlugOrName)).toEqual([
      "BioReference Health",
      "Biotheranostics",
      "Celmatix",
      "Gynesonics",
    ]);
    const byName = new Map(
      groups.map((group) => [group.record.companySlugOrName, group]),
    );
    expect(byName.get("Biotheranostics")?.dossiers.map((d) => d.dealId))
      .toEqual(["deal7"]);
    expect(byName.get("Gynesonics")?.dossiers.map((d) => d.dealId)).toEqual([
      "deal9",
    ]);
    expect(byName.get("Celmatix")?.dossiers.map((d) => d.dealId)).toEqual([
      "deal18",
    ]);
    expect(
      byName.get("BioReference Health")?.dossiers.map((d) => d.dealId),
    ).toEqual(["deal60", "deal61"]);
  });

  it("filters deal rows by a curated stage without dropping the full list", () => {
    const rows = [
      { id: "deal7", targetName: "Biotheranostics" },
      { id: "deal9", targetName: "Gynesonics" },
      { id: "deal18", targetName: "Celmatix" },
      {
        id: "deal61",
        targetName:
          "BioReference Health (clinical, women's health, urology and 4Kscore assets)",
      },
      { id: "deal1", targetName: "Maven Clinic" },
    ];
    expect(assayStagesInUse()).toEqual([
      "Cell-Based / Functional",
      "Analytically Validated (LDT/CLIA)",
      "Clinically Validated (IVD/FDA)",
    ]);
    expect(filterDealsByAssayStage(rows, "all").map((row) => row.id)).toEqual(
      rows.map((row) => row.id),
    );
    expect(
      filterDealsByAssayStage(rows, "Clinically Validated (IVD/FDA)").map((
        row,
      ) => row.id),
    ).toEqual(["deal7", "deal9"]);
    expect(
      filterDealsByAssayStage(rows, "Analytically Validated (LDT/CLIA)").map((
        row,
      ) => row.targetName),
    ).toEqual([
      "BioReference Health (clinical, women's health, urology and 4Kscore assets)",
    ]);
    expect(
      filterDealsByAssayStage(rows, "Cell-Based / Functional").map((row) =>
        row.id
      ),
    ).toEqual(["deal18"]);
  });

  it("keeps interpretation descriptive and stays out of the verified file", () => {
    for (const record of Object.values(ASSAY_RECORDS)) {
      expect(record.uncertaintyFlags.length).toBeGreaterThan(0);
      expect(record.observedEvidence.length).toBeGreaterThan(0);
      expect(record.interpretation.toLowerCase()).not.toMatch(
        /forecast|will grow|expected to|predicted adoption/,
      );
    }
    const b42 = ASSAY_RECORDS.biotheranostics.uncertaintyFlags.join(" ");
    expect(b42).toMatch(/extended-letrozole benefit/);
    expect(b42).not.toMatch(
      /groups did not differ significantly on the primary/,
    );
    const moduleSource = readFileSync(
      path.join(ROOT, "src/lib/assayReadiness.ts"),
      "utf8",
    );
    expect(moduleSource).not.toMatch(
      /from ["'][^"']*dataset\.verified|getVerifiedDataset\(/,
    );
    const dataset = readFileSync(
      path.join(ROOT, "src/data/dataset.verified.json"),
      "utf8",
    );
    expect(dataset).not.toMatch(/AssayRecord|ASSAY_RECORDS|assayReadiness/);
    const economics = readFileSync(
      path.join(ROOT, "src/components/DealEconomicsCard.tsx"),
      "utf8",
    );
    expect(economics).not.toMatch(/assayReadiness/);
  });
});

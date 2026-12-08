import { readdirSync, readFileSync, statSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatAwardCap,
  nextStandardReceipt,
  noticeNextReceipt,
  PA_27_100_NORMAL_LIMITS,
  rollStandardReceiptDate,
  SBA_BUDGET_GUIDELINES,
  SBIR_STTR_NOTICES,
  SBIR_STTR_PROHIBITED_USES,
  SBIR_STTR_SNAPSHOT_AS_OF,
  SBIR_STTR_SPECIFIC_OPPORTUNITIES,
  SBIR_STTR_TIER,
  WOMENS_HEALTH_INSTITUTE_CAPS,
} from "@/lib/research/sbirSttrNotices";

const ROOT = process.cwd();

function walk(dir: string): string[] {
  const entries = readdirSync(dir);
  const files: string[] = [];
  for (const entry of entries) {
    const path = resolve(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) files.push(...walk(path));
    else if (/\.(ts|tsx)$/.test(entry)) files.push(path);
  }
  return files;
}

describe("sbirSttrNotices", () => {
  it("keeps the December 8, 2026 snapshot of six parent notices", () => {
    expect(SBIR_STTR_TIER).toBe("cited_nih_seed");
    expect(SBIR_STTR_SNAPSHOT_AS_OF).toBe("2026-12-08");
    expect(SBIR_STTR_NOTICES.map((notice) => notice.number)).toEqual([
      "PA-27-100",
      "PA-27-102",
      "PA-27-101",
      "PAR-27-098",
      "PAR-27-039",
      "PAR-27-040",
    ]);
    expect(SBIR_STTR_SPECIFIC_OPPORTUNITIES.count).toBe(0);
    expect(SBIR_STTR_PROHIBITED_USES).toEqual([
      "verified_acquisition",
      "form_d_offering",
      "company_total_funding",
      "valuation_comp",
      "company_score",
    ]);
  });

  it("stores PA-27-100 institute caps without rewriting SBA guideline cells", () => {
    const nichd = WOMENS_HEALTH_INSTITUTE_CAPS.find((row) =>
      row.abbreviation === "NICHD"
    );
    const orwh = WOMENS_HEALTH_INSTITUTE_CAPS.find((row) =>
      row.abbreviation === "ORWH"
    );
    const nimhd = WOMENS_HEALTH_INSTITUTE_CAPS.find((row) =>
      row.abbreviation === "NIMHD"
    );
    expect(nichd?.phaseI).toEqual({ kind: "usd", usd: 400_000 });
    expect(nichd?.phaseII).toEqual({ kind: "usd", usd: 2_500_000 });
    expect(orwh?.phaseI).toEqual({ kind: "sba_guideline" });
    expect(orwh?.phaseII).toEqual({ kind: "usd", usd: 2_500_000 });
    expect(nimhd?.phaseI).toEqual({ kind: "sba_guideline" });
    expect(nimhd?.phaseII).toEqual({ kind: "sba_guideline" });
    expect(formatAwardCap({ kind: "sba_guideline" })).toBe("SBA guideline");
    expect(SBA_BUDGET_GUIDELINES.phaseIUsd).toBe(335_937);
    expect(SBA_BUDGET_GUIDELINES.phaseIIUsd).toBe(2_239_578);
    expect(SBA_BUDGET_GUIDELINES.crpUsd).toBe(4_479_156);
    expect(PA_27_100_NORMAL_LIMITS).toContain("normal total-cost limits");
    expect(PA_27_100_NORMAL_LIMITS).toContain(
      "may exceed the SBA guideline",
    );
  });

  it("rolls September 5, 2026 past the weekend and Labor Day", () => {
    expect(rollStandardReceiptDate("2026-09-05")).toBe("2026-09-08");
    expect(rollStandardReceiptDate("2027-01-05")).toBe("2027-01-05");
    expect(rollStandardReceiptDate("2027-04-05")).toBe("2027-04-05");
  });

  it("picks the next standard receipt still inside each notice", () => {
    expect(nextStandardReceipt("2026-12-08", "2027-04-05")).toBe("2027-01-05");
    expect(nextStandardReceipt("2027-01-05", "2027-04-05")).toBe("2027-01-05");
    expect(nextStandardReceipt("2027-01-06", "2027-04-05")).toBe("2027-04-05");
    expect(nextStandardReceipt("2027-04-06", "2027-04-05")).toBeNull();
    expect(nextStandardReceipt("2026-09-06", "2027-04-05")).toBe("2026-09-08");
    const omnibus = SBIR_STTR_NOTICES.find((notice) =>
      notice.number === "PA-27-100"
    );
    const transition = SBIR_STTR_NOTICES.find((notice) =>
      notice.number === "PAR-27-039"
    );
    expect(omnibus && noticeNextReceipt(omnibus)).toBe("2027-01-05");
    expect(transition && noticeNextReceipt(transition)).toBe("2027-01-05");
  });

  it("stays out of valuation, scoring, quant, biopharma, and ml modules", () => {
    const roots = [
      "src/lib/valuation",
      "src/lib/scoring",
      "src/lib/quant",
      "src/lib/biopharma",
      "src/lib/ml",
      "src/lib/healthEconomics",
    ];
    const importers = roots.flatMap((root) =>
      walk(resolve(ROOT, root))
        .map((path) => relative(ROOT, path))
        .filter((path) =>
          readFileSync(path, "utf8").includes("sbirSttrNotices")
        )
    );
    expect(importers).toEqual([]);
  });
});

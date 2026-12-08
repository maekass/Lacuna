import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CatalyticVehiclesPanel from "@/components/research/CatalyticVehiclesPanel";
import { HEART_CASES } from "@/lib/research/heartDiligence";
import {
  CATALYTIC_CATALOG_LABEL,
  CATALYTIC_CITATIONS,
  CATALYTIC_NON_ADVICE,
  CATALYTIC_ROLE_LABELS,
  CATALYTIC_VEHICLES,
  type CatalyticFigure,
  targetReusedAsCommitted,
} from "@/lib/research/catalyticVehicles";

const ADVICE =
  /you should (invest|buy|finance)|expected return|acquisition probability|will be acquired|target price/i;

function source(path: string): string {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

function figure(id: string): CatalyticFigure {
  const found = CATALYTIC_VEHICLES.flatMap((vehicle) => vehicle.figures).find((
    item,
  ) => item.id === id);
  if (!found) throw new Error(`missing figure ${id}`);
  return found;
}

describe("catalytic vehicle catalog", () => {
  it("keeps the descriptive label and does not advise a trade", () => {
    expect(CATALYTIC_CATALOG_LABEL).toBe(
      "Descriptive Capital Catalog — Not Investment Advice",
    );
    expect(CATALYTIC_NON_ADVICE).toContain("Not a forecast");
    expect(CATALYTIC_NON_ADVICE).not.toMatch(ADVICE);
    expect(HEART_CASES).toHaveLength(2);
  });

  it("requires a citation and an as-of date on every figure", () => {
    const citationIds = new Set(CATALYTIC_CITATIONS.map((item) => item.id));
    for (const vehicle of CATALYTIC_VEHICLES) {
      expect(vehicle.citationIds.length).toBeGreaterThan(0);
      expect(targetReusedAsCommitted(vehicle.figures)).toBe(false);
      for (const item of vehicle.figures) {
        expect(item.asOf.trim().length).toBeGreaterThan(0);
        expect(citationIds.has(item.citationId)).toBe(true);
        expect(item.statement).not.toMatch(ADVICE);
        expect(item.statement).not.toBe("0");
      }
    }
  });

  it("rejects a stated goal copied into money received", () => {
    const goal: CatalyticFigure = {
      id: "goal",
      role: "target-size",
      statement: "A $100 million initiative.",
      citationId: "bcrf-ap-2026-10-06",
      asOf: "2026-09-22",
    };
    const received: CatalyticFigure = {
      ...goal,
      id: "received",
      role: "committed-amount",
    };
    expect(targetReusedAsCommitted([goal, received])).toBe(true);
    expect(figure("bcrf-target").statement).not.toBe(
      figure("bcrf-committed").statement,
    );
    expect(figure("bcrf-target").role).toBe("target-size");
    expect(figure("bcrf-committed").role).toBe("committed-amount");
    expect(figure("milken-target").statement).toContain("$50–100 million");
    expect(
      CATALYTIC_VEHICLES.find((item) => item.id === "milken-catalytic-fund")
        ?.figures.some((item) => item.role === "committed-amount"),
    ).toBe(false);
  });

  it("keeps the Nammi commitment separate from the round", () => {
    expect(figure("mif-nammi-commitment").statement).toContain("$1 million");
    expect(figure("mif-nammi-round").statement).toContain("$30 million");
    expect(figure("mif-nammi-commitment").statement).not.toBe(
      figure("mif-nammi-round").statement,
    );
    expect(figure("mif-nammi-commitment").role).not.toBe(
      figure("mif-nammi-round").role,
    );
  });

  it("leaves conflicting Myeloma Investment Fund counts unresolved", () => {
    expect(figure("mif-blog-23-20").statement).toContain("$23 million");
    expect(figure("mif-blog-23-20").statement).toContain("20 companies");
    expect(figure("mif-2025-window").statement).toContain("about $23 million");
    expect(figure("mif-2025-2-25").statement).toContain("three companies");
    expect(figure("mif-2025-letter-two").statement).toContain("two companies");
    expect(figure("mif-2025-letter-two").statement).not.toContain("$2.25");
    expect(figure("mif-2024-6-05").statement).toContain("$6.05 million");
    expect(figure("mif-2024-6-05").statement).toContain("8 companies");
    expect(figure("mif-2024-letter-five").statement).toContain("five");
    expect(figure("mif-2024-letter-five").statement).not.toContain("$6.05");
    expect(figure("mif-active-cards").statement).toContain("17 company cards");
    expect(figure("mif-active-cards").statement).toContain(
      "not treated as the blog's 20",
    );
  });

  it("marks undated and silent fields instead of filling them", () => {
    expect(figure("cif-1-85").asOf).toBe("undated");
    expect(figure("cif-1-85").statement).toContain("$1.85 million");
    expect(figure("cif-prize-100").statement).toContain("$100,000");
    expect(figure("cif-prize-50").statement).toContain("$50,000");
    const cif = CATALYTIC_VEHICLES.find((item) => item.id === "cif");
    expect(cif?.missionOutcome).toBe("not stated");
    expect(cif?.silences).toContain("A date for the $1.85 million total");
    const milken = CATALYTIC_VEHICLES.find((item) =>
      item.id === "milken-catalytic-fund"
    );
    expect(milken?.recyclesReturns.status).toBe("not-stated");
    expect(milken?.selfReported).toBe(true);
    const bcrf = CATALYTIC_VEHICLES.find((item) => item.id === "bcrf-ventures");
    expect(bcrf?.selfReported).toBe(false);
    expect(bcrf?.recyclesReturns.status).toBe("stated");
  });

  it("stays out of the verified dataset and out of deal math", () => {
    const catalog = source("src/lib/research/catalyticVehicles.ts");
    expect(catalog).not.toMatch(/dataset\.verified|getVerifiedDataset/);
    const blocked = [
      "components/DealEconomicsCard.tsx",
      "lib/deals/listComparableDeals.ts",
      "lib/quant/valuationEngine.ts",
    ];
    for (const relative of blocked) {
      const file = source(`src/${relative}`);
      expect(file).not.toMatch(/catalyticVehicles/);
    }
  });
});

describe("catalytic vehicle markup", () => {
  it("renders role labels, the oncology reference, and not stated", () => {
    const html = renderToStaticMarkup(<CatalyticVehiclesPanel />);
    expect(html).toContain(CATALYTIC_CATALOG_LABEL);
    expect(html).toContain("Not a forecast");
    expect(html).toContain("Structural reference from oncology");
    expect(html).toContain(CATALYTIC_ROLE_LABELS["target-size"]);
    expect(html).toContain(CATALYTIC_ROLE_LABELS["committed-amount"]);
    expect(html).toContain(CATALYTIC_ROLE_LABELS["vehicle-amount"]);
    expect(html).toContain(CATALYTIC_ROLE_LABELS["round-size"]);
    expect(html).toContain("not stated");
    expect(html).toContain("$100 million initiative");
    expect(html).toContain("$11 million donation");
    expect(html).toContain('data-reference-case="yes"');
    expect(html).toContain('data-catalytic-vehicle="mif"');
    expect(html).not.toMatch(ADVICE);
  });
});

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { applyDatasetScope } from "@/lib/data/medBiotechFilters";
import { getDealById, getDealDetailView } from "@/lib/deals";
import {
  dealMatchesAcquirerQuery,
  workspaceDealLinks,
} from "@/lib/deals/verifiedDealLinks";

describe("workspace deal links", () => {
  const dataset = getStaticVerifiedDataset();

  it("links every medicine and biotech dossier without a price", () => {
    const links = workspaceDealLinks(dataset, "med_biotech");
    const scoped = applyDatasetScope(dataset, "med_biotech");
    expect(links).toHaveLength(scoped.acquisitions.length);
    expect(links.length).toBeGreaterThan(0);
    expect(links.length).toBeLessThan(dataset.acquisitions.length);
    const ids = new Set(links.map((link) => link.id));
    expect(ids.size).toBe(links.length);
    for (const link of links) {
      expect(link.href).toBe(`/deals/${link.id}`);
      expect(link.title.length).toBeGreaterThan(0);
      expect(link.announcedLabel.length).toBeGreaterThan(0);
      expect(JSON.stringify(link)).not.toMatch(/\$\d/);
    }
    for (let index = 1; index < links.length; index++) {
      expect(
        links[index - 1].announcedDate >= links[index].announcedDate,
      ).toBe(true);
    }
  });

  it("states a missing close date and can limit the rows", () => {
    const links = workspaceDealLinks(dataset, "med_biotech");
    const open = links.find((link) =>
      link.status === "Close date is not recorded."
    );
    expect(open).toBeDefined();
    const recent = workspaceDealLinks(dataset, "med_biotech", 8);
    expect(recent).toHaveLength(8);
    expect(recent[0].id).toBe(links[0].id);
  });

  it("resolves a transaction that exists only on the directory's dataset", () => {
    const base = getStaticVerifiedDataset();
    const listed = workspaceDealLinks(base, "med_biotech")[0];
    const source = base.acquisitions.find((row) => row.id === listed.id);
    expect(source).toBeDefined();
    const extra = {
      ...source!,
      id: "deal-db-only",
      announcedDate: "2026-12-01",
    };
    const dataset = {
      ...base,
      acquisitions: [...base.acquisitions, extra],
    };
    const links = workspaceDealLinks(dataset, "med_biotech");
    expect(
      links.some((link) =>
        link.id === "deal-db-only" && link.href === "/deals/deal-db-only"
      ),
    ).toBe(true);
    expect(getDealDetailView(dataset, "deal-db-only")?.deal.acquisition.id)
      .toBe("deal-db-only");
    expect(getDealById(base, "deal-db-only")).toBeNull();
  });

  it("loads a dossier from the same snapshot as the directory", () => {
    const page = readFileSync(
      path.join(process.cwd(), "src/app/(product)/deals/[id]/page.tsx"),
      "utf8",
    );
    const image = readFileSync(
      path.join(
        process.cwd(),
        "src/app/(product)/deals/[id]/opengraph-image.tsx",
      ),
      "utf8",
    );
    const requestLookup = page.split(
      "export async function generateMetadata",
    )[1];
    expect(requestLookup).toMatch(/getRequestDatasetSnapshot/);
    expect(requestLookup).not.toMatch(/getStaticVerifiedDataset/);
    expect(page).toMatch(/dynamicParams = true/);
    expect(image).toMatch(/getRequestDatasetSnapshot/);
    expect(image).not.toMatch(/getStaticVerifiedDataset/);
  });

  it("matches an acquirer on the row label or the record name, exactly", () => {
    const med = workspaceDealLinks(dataset, "med_biotech");
    const hologic = med.filter((link) =>
      dealMatchesAcquirerQuery(link, "Hologic")
    );
    expect(hologic.length).toBeGreaterThan(0);
    expect(
      hologic.every((link) =>
        link.acquirerName === "Hologic" ||
        link.canonicalAcquirerName === "Hologic"
      ),
    ).toBe(true);
    expect(med.some((link) => dealMatchesAcquirerQuery(link, "Labcorp")))
      .toBe(false);
    expect(med.some((link) => dealMatchesAcquirerQuery(link, "PinkDx")))
      .toBe(false);

    const consumer = workspaceDealLinks(dataset, "consumer_health");
    const byRecordName = consumer.filter((link) =>
      dealMatchesAcquirerQuery(link, "Teladoc Health")
    );
    expect(byRecordName.length).toBeGreaterThan(0);
    expect(byRecordName.every((link) => link.acquirerName === "Teladoc"))
      .toBe(true);
  });

  it("keeps consumer transactions on the consumer scope", () => {
    const consumer = workspaceDealLinks(dataset, "consumer_health");
    const med = new Set(
      workspaceDealLinks(dataset, "med_biotech").map((link) => link.id),
    );
    expect(consumer.length).toBeGreaterThan(0);
    expect(consumer.every((link) => !med.has(link.id))).toBe(true);
  });
});

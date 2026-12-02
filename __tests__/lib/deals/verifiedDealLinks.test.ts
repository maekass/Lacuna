import { describe, expect, it } from "vitest";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { applyDatasetScope } from "@/lib/data/medBiotechFilters";
import { workspaceDealLinks } from "@/lib/deals/verifiedDealLinks";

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

  it("keeps consumer transactions on the consumer scope", () => {
    const consumer = workspaceDealLinks(dataset, "consumer_health");
    const med = new Set(
      workspaceDealLinks(dataset, "med_biotech").map((link) => link.id),
    );
    expect(consumer.length).toBeGreaterThan(0);
    expect(consumer.every((link) => !med.has(link.id))).toBe(true);
  });
});

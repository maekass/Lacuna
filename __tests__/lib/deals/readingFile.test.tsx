import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { announcedYearChart } from "@/lib/deals/announcedYearChart";
import { dossierPlace } from "@/lib/deals/dossierPlace";
import DossierPlaceNav from "@/components/deals/DossierPlaceNav";
import NotFoundPage from "@/components/seo/NotFoundPage";
import {
  acquirerOptions,
  filterDealLinks,
  orderDealLinks,
} from "@/lib/deals/filterDealLinks";
import { getDealDetailView } from "@/lib/deals";
import {
  CONSUMER_FEATURED_DEAL_ID,
  FEATURED_DEAL_ID,
} from "@/lib/deals/dealTypes";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import {
  type VerifiedDealLink,
  workspaceDealLinks,
} from "@/lib/deals/verifiedDealLinks";
import { WORKSPACES } from "@/lib/navigation/workspaces";

function link(
  partial:
    & Partial<VerifiedDealLink>
    & Pick<
      VerifiedDealLink,
      "id" | "announcedDate"
    >,
): VerifiedDealLink {
  return {
    href: `/deals/${partial.id}`,
    title: partial.title ?? partial.id,
    announcedLabel: partial.announcedLabel ?? partial.announcedDate,
    status: partial.status ?? "Close date is not recorded.",
    acquirerName: partial.acquirerName ?? "Acquirer",
    canonicalAcquirerName: partial.canonicalAcquirerName ??
      partial.acquirerName ?? "Acquirer",
    ...partial,
  };
}

describe("announcement year chart", () => {
  it("fills gaps and draws no bar for an empty year", () => {
    const chart = announcedYearChart(["2020-01-02", "2022-06-01"]);
    expect(chart?.range).toBe("2020 to 2022");
    expect(chart?.datedCount).toBe(2);
    expect(chart?.emptyYears).toBe(1);
    expect(chart?.rows.map((row) => [row.year, row.count, row.barPx])).toEqual(
      [
        [2020, 1, 96],
        [2021, 0, 0],
        [2022, 1, 96],
      ],
    );
  });

  it("keeps a short bar readable and skips undated strings", () => {
    const dates = ["not-a-date", "2020-01-01", ...Array(99).fill("2021-03-01")];
    const chart = announcedYearChart(dates);
    expect(chart?.datedCount).toBe(100);
    expect(chart?.rows.find((row) => row.year === 2020)?.barPx).toBe(4);
    expect(chart?.rows.find((row) => row.year === 2021)?.barPx).toBe(96);
    expect(announcedYearChart(["soon", ""])).toBeNull();
  });
});

describe("directory scan", () => {
  const rows = [
    link({
      id: "b",
      announcedDate: "2021-01-01",
      title: "Beta Acquisition by Hologic",
      acquirerName: "Hologic",
      canonicalAcquirerName: "Hologic",
    }),
    link({
      id: "a",
      announcedDate: "2021-01-01",
      title: "Alpha Acquisition by Labcorp",
      acquirerName: "Labcorp",
      canonicalAcquirerName: "Labcorp",
    }),
    link({
      id: "c",
      announcedDate: "2024-05-01",
      title: "Gamma Acquisition by Hologic",
      acquirerName: "Hologic, Inc.",
      canonicalAcquirerName: "Hologic",
      status: "Closed May 2, 2024",
    }),
  ];

  it("matches title, acquirer, and status without dropping the file", () => {
    expect(filterDealLinks(rows, "  ")).toHaveLength(3);
    expect(filterDealLinks(rows, "hologic").map((row) => row.id)).toEqual([
      "b",
      "c",
    ]);
    expect(filterDealLinks(rows, "closed may").map((row) => row.id)).toEqual([
      "c",
    ]);
    expect(filterDealLinks(rows, "no-such-row")).toEqual([]);
  });

  it("orders newest first with the smaller id winning a tied date", () => {
    expect(orderDealLinks(rows, "newest").map((row) => row.id)).toEqual([
      "c",
      "a",
      "b",
    ]);
    expect(orderDealLinks(rows, "oldest").map((row) => row.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("counts acquirer record names, most frequent first", () => {
    expect(acquirerOptions(rows)).toEqual([
      { name: "Hologic", count: 2 },
      { name: "Labcorp", count: 1 },
    ]);
  });

  it("keeps the verified medicine list in newest-first order", () => {
    const dataset = getStaticVerifiedDataset();
    const links = workspaceDealLinks(dataset, "med_biotech");
    expect(orderDealLinks(links, "newest").map((row) => row.id)).toEqual(
      links.map((row) => row.id),
    );
  });
});

describe("dossier place", () => {
  const dataset = getStaticVerifiedDataset();

  it("puts the featured medicine deal in that workspace", () => {
    const place = dossierPlace(dataset, FEATURED_DEAL_ID);
    expect(place?.scope).toBe("med_biotech");
    expect(place?.listHref).toBe("/deals#verified-transactions");
    expect(place?.position).toBeGreaterThan(0);
    expect(place?.total).toBe(
      workspaceDealLinks(dataset, "med_biotech").length,
    );
    expect(getDealDetailView(dataset, FEATURED_DEAL_ID)?.place?.scope).toBe(
      "med_biotech",
    );
  });

  it("puts the featured consumer deal in the consumer workspace", () => {
    const place = dossierPlace(dataset, CONSUMER_FEATURED_DEAL_ID);
    expect(place?.scope).toBe("consumer_health");
    expect(place?.listHref).toBe("/consumer#transactions");
    expect(place?.scopeLabel).toBe("Consumer health");
  });

  it("names the newer and older neighbors, and the ends of the list", () => {
    const links = workspaceDealLinks(dataset, "med_biotech");
    const newest = links[0];
    const oldest = links[links.length - 1];
    expect(newest).toBeDefined();
    expect(oldest).toBeDefined();
    const top = dossierPlace(dataset, newest!.id);
    const bottom = dossierPlace(dataset, oldest!.id);
    expect(top?.position).toBe(1);
    expect(top?.newer).toBeNull();
    expect(top?.older?.id).toBe(links[1]?.id);
    expect(bottom?.position).toBe(links.length);
    expect(bottom?.older).toBeNull();
    expect(bottom?.newer?.id).toBe(links[links.length - 2]?.id);
    expect(dossierPlace(dataset, "missing-deal")).toBeNull();
  });

  it("renders both neighbors and the workspace list", () => {
    const links = workspaceDealLinks(dataset, "med_biotech");
    const middle = links[Math.floor(links.length / 2)];
    const place = middle ? dossierPlace(dataset, middle.id) : null;
    expect(place?.newer).toBeTruthy();
    expect(place?.older).toBeTruthy();
    const html = renderToStaticMarkup(<DossierPlaceNav place={place!} />);
    expect(html).toContain("Newer announcement");
    expect(html).toContain("Older announcement");
    expect(html).toContain('href="/deals#verified-transactions"');
    expect(html).not.toMatch(/\$\d/);
  });
});

describe("unknown addresses", () => {
  it("offers every workspace and does not invent a page", () => {
    const html = renderToStaticMarkup(<NotFoundPage />);
    expect(html).toContain("Page not found");
    expect(html).toContain("verified file");
    expect(html).toContain('href="/"');
    for (const workspace of WORKSPACES) {
      expect(html).toContain(`href="${workspace.href}"`);
      expect(html).toContain(workspace.label);
    }
    expect(html).not.toContain("$22.1");
  });
});

describe("transaction lists on the public pages", () => {
  it("keeps the deals table in the static fallback and lists consumer rows", () => {
    const deals = readFileSync(
      path.join(process.cwd(), "src/app/(product)/deals/page.tsx"),
      "utf8",
    );
    const consumer = readFileSync(
      path.join(process.cwd(), "src/app/(product)/consumer/page.tsx"),
      "utf8",
    );
    expect(deals).toMatch(/VerifiedDealDirectory/);
    expect(consumer).toMatch(/workspaceDealLinks\(full, "consumer_health"\)/);
    expect(consumer).toMatch(/id="transactions"/);
    const dealsNav = WORKSPACES.find((workspace) => workspace.slug === "deals");
    const consumerNav = WORKSPACES.find((workspace) =>
      workspace.slug === "consumer"
    );
    expect(
      dealsNav?.sections.some((section) =>
        section.id === "verified-transactions"
      ),
    ).toBe(true);
    expect(
      consumerNav?.sections.some((section) => section.id === "transactions"),
    ).toBe(true);
  });
});

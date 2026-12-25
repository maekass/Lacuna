import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { getDealById } from "@/lib/deals";
import {
  biotheranosticsPageInput,
  INDEXABLE_WORKSPACE_PAGES,
} from "@/lib/seo/pageCopy";
import { dealPageMetadata, publicPageMetadata } from "@/lib/seo/publicMetadata";
import { absoluteUrl, SITE_ORIGIN } from "@/lib/seo/siteUrl";
import {
  BIOTHERANOSTICS_DOSSIER,
  BIOTHERANOSTICS_DOSSIER_PATH,
} from "@/lib/research/biotheranosticsDossier";

const ROOT = path.resolve(__dirname, "../../..");

/** Route module that publishes each sitemap workspace path. */
const WORKSPACE_PAGE_FILES: Record<string, { file: string; marker: string }> = {
  "/": {
    file: "src/app/(product)/page.tsx",
    marker: "publicPageMetadata(HOME_PAGE)",
  },
  "/deals": {
    file: "src/app/(product)/deals/page.tsx",
    marker: "publicPageMetadata(DEALS_PAGE)",
  },
  "/research": {
    file: "src/app/(product)/research/page.tsx",
    marker: "publicPageMetadata(RESEARCH_PAGE)",
  },
  "/methods": {
    file: "src/app/(product)/methods/page.tsx",
    marker: "publicPageMetadata(METHODS_PAGE)",
  },
  "/intelligence": {
    file: "src/app/(product)/intelligence/page.tsx",
    marker: "publicPageMetadata(INTELLIGENCE_PAGE)",
  },
  "/consumer": {
    file: "src/app/(product)/consumer/page.tsx",
    marker: "publicPageMetadata(CONSUMER_PAGE)",
  },
  "/payer-ops": {
    file: "src/app/(product)/payer-ops/page.tsx",
    marker: "publicPageMetadata(PAYER_OPS_PAGE)",
  },
};

describe("product sitemap and robots", () => {
  it("lists product workspaces and every verified deal dossier", () => {
    const dataset = getStaticVerifiedDataset();
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain(absoluteUrl("/"));
    expect(urls).not.toContain(`${SITE_ORIGIN}/`);
    expect(urls).toContain(`${SITE_ORIGIN}/deals`);
    expect(urls).toContain(`${SITE_ORIGIN}/research`);
    expect(urls).toContain(`${SITE_ORIGIN}/payer-ops`);
    expect(urls).toContain(`${SITE_ORIGIN}/deals/deal1`);
    expect(urls).toContain(
      `${SITE_ORIGIN}/deals/${dataset.acquisitions[0]!.id}`,
    );
    expect(urls).toContain(`${SITE_ORIGIN}/research/biotheranostics`);
    expect(urls).toHaveLength(8 + dataset.acquisitions.length);
    expect(urls.some((url) => url.includes("/staging"))).toBe(false);
    expect(urls.some((url) => url.includes("/therapeutics"))).toBe(false);
    expect(
      urls.every((url) =>
        url.startsWith(`${SITE_ORIGIN}/`) || url === SITE_ORIGIN
      ),
    ).toBe(true);
  });

  it("points crawlers at the sitemap and leaves noindex HTML crawlable", () => {
    const file = robots();
    expect(file.sitemap).toBe(`${SITE_ORIGIN}/sitemap.xml`);
    expect(file.host).toBe(SITE_ORIGIN);
    const rules = Array.isArray(file.rules) ? file.rules[0] : file.rules;
    expect(rules?.allow).toBe("/");
    expect(rules?.disallow).toEqual(["/api/"]);
    const blocked = Array.isArray(rules?.disallow)
      ? rules.disallow.join(" ")
      : String(rules?.disallow ?? "");
    expect(blocked).not.toContain("/deals/staging");
    expect(blocked).not.toContain("/therapeutics");
    expect(blocked).not.toContain("/research");
    expect(blocked).not.toContain("/methods");
  });

  it("dates entries from recorded content and matches each canonical", () => {
    const dataset = getStaticVerifiedDataset();
    const entries = sitemap();
    const byUrl = new Map(entries.map((entry) => [entry.url, entry]));
    const allowed = new Set<string>(
      INDEXABLE_WORKSPACE_PAGES.map((page) => absoluteUrl(page.path)),
    );
    for (const deal of dataset.acquisitions) {
      allowed.add(absoluteUrl(`/deals/${deal.id}`));
    }
    allowed.add(absoluteUrl(BIOTHERANOSTICS_DOSSIER_PATH));
    expect(entries).toHaveLength(allowed.size);
    expect(new Set(byUrl.keys())).toEqual(allowed);

    for (const page of INDEXABLE_WORKSPACE_PAGES) {
      const url = absoluteUrl(page.path);
      const route = WORKSPACE_PAGE_FILES[page.path];
      expect(route).toBeDefined();
      expect(byUrl.get(url)?.lastModified).toBe(
        dataset.provenance.lastUpdated,
      );
      expect(publicPageMetadata(page).alternates).toEqual({ canonical: url });
      const source = readFileSync(path.join(ROOT, route!.file), "utf8");
      expect(source).toContain(route!.marker);
    }

    for (const deal of dataset.acquisitions) {
      const url = absoluteUrl(`/deals/${deal.id}`);
      expect(byUrl.get(url)?.lastModified).toBe(
        dataset.provenance.lastUpdated,
      );
      expect(dealPageMetadata(getDealById(dataset, deal.id)).alternates)
        .toEqual({ canonical: url });
    }

    const dossierUrl = absoluteUrl(BIOTHERANOSTICS_DOSSIER_PATH);
    expect(byUrl.get(dossierUrl)?.lastModified).toBe(
      BIOTHERANOSTICS_DOSSIER.checkedAt,
    );
    expect(publicPageMetadata(biotheranosticsPageInput()).alternates)
      .toEqual({ canonical: dossierUrl });
    const dossierPage = readFileSync(
      path.join(ROOT, "src/app/(product)/research/biotheranostics/page.tsx"),
      "utf8",
    );
    expect(dossierPage).toContain(
      "publicPageMetadata(biotheranosticsPageInput())",
    );
    const dealPage = readFileSync(
      path.join(ROOT, "src/app/(product)/deals/[id]/page.tsx"),
      "utf8",
    );
    expect(dealPage).toContain("dealPageMetadata");
    expect(dealPage).toContain("generateStaticParams");

    const source = readFileSync(
      path.join(ROOT, "src/app/sitemap.ts"),
      "utf8",
    );
    expect(source).not.toContain("new Date(");
  });

  it("gives payer-ops its own canonical instead of inheriting /", () => {
    const page = readFileSync(
      path.join(ROOT, "src/app/(product)/payer-ops/page.tsx"),
      "utf8",
    );
    expect(page).toContain("publicPageMetadata(PAYER_OPS_PAGE)");
    expect(page).not.toMatch(/canonical:\s*"\/"/);
  });

  it("noindexes unknown addresses", () => {
    for (
      const file of ["src/app/not-found.tsx", "src/app/(product)/not-found.tsx"]
    ) {
      const source = readFileSync(path.join(ROOT, file), "utf8");
      expect(source).toContain("noindexPageMetadata");
      expect(source).toContain("NotFoundPage");
    }
  });

  it("keeps prototype routes out of the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);
    for (
      const blocked of [
        "/deals/staging",
        "/therapeutics",
        "/research/evidence",
        "/research/rnpv",
        "/research/oncology",
        "/payer-ops/coding-review",
        "/methods/evals",
        "/methods/operations",
        "/research/biotheranostics/brief",
      ]
    ) {
      expect(urls.some((url) => url.includes(blocked))).toBe(false);
    }
    const evals = readFileSync(
      path.join(ROOT, "src/app/(product)/methods/evals/page.tsx"),
      "utf8",
    );
    expect(evals).toContain("publicPageMetadata(METHODS_EVALS_PAGE)");
    expect(evals).not.toContain("noindexPageMetadata");
    const brief = readFileSync(
      path.join(
        ROOT,
        "src/app/(product)/research/biotheranostics/brief/route.ts",
      ),
      "utf8",
    );
    expect(brief).toContain('"X-Robots-Tag": "noindex"');
  });

  it("does not ship /deals as a full-page loading shell", () => {
    const page = readFileSync(
      path.join(ROOT, "src/app/(product)/deals/page.tsx"),
      "utf8",
    );
    expect(page).not.toMatch(/Loading deals workspace/);
    expect(page).toMatch(/<DealsPage[\s>]/);
    expect(page).toMatch(/VerifiedDealDirectory/);
  });
});

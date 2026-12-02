import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { absoluteUrl, SITE_ORIGIN } from "@/lib/seo/siteUrl";

const ROOT = path.resolve(__dirname, "../../..");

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

  it("points crawlers at the sitemap and keeps staging out of the crawl", () => {
    const file = robots();
    expect(file.sitemap).toBe(`${SITE_ORIGIN}/sitemap.xml`);
    expect(file.host).toBe(SITE_ORIGIN);
    const rules = Array.isArray(file.rules) ? file.rules[0] : file.rules;
    expect(rules?.disallow).toEqual(
      expect.arrayContaining(["/deals/staging/", "/api/", "/therapeutics"]),
    );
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
      ]
    ) {
      expect(urls.some((url) => url.includes(blocked))).toBe(false);
    }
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

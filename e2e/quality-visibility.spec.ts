import { expect, test } from "@playwright/test";

test.describe("measurement layer visibility", () => {
  test("intelligence replaces the invented pipeline panel", async ({ page }) => {
    await page.goto("/intelligence");
    await expect(
      page.getByRole("heading", { name: /Measurement layer/i }),
    ).toBeVisible();
    await expect(page.getByText(/Published/)).toBeVisible();
    // Pipeline rows also say "Withheld". The census line is the one that
    // names how many registered metrics are withheld.
    const withheldCensus = page.getByText(/^Withheld of /);
    await expect(withheldCensus).toHaveCount(1);
    await expect(withheldCensus).toBeVisible();
    await expect(page.getByText(/computedPremium/i)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Data Pipeline Status/i }),
    ).toBeVisible();
    // f2038eaa replaced the "Not configured (static dataset)" badge with the
    // public ingest sentence. Static mode has no recorded SEC run.
    const ingest = page.getByText(
      /SEC filing ingest is not running in this deployment/i,
    );
    await expect(ingest).toHaveCount(1);
    await expect(ingest).toBeVisible();
    await expect(page.getByText("Avg Stage Duration")).toHaveCount(0);
    await expect(page.getByText("Success Rate", { exact: true })).toHaveCount(
      0,
    );
    const published = page.getByRole("button", {
      name: "Why this number: 4. Published gated metrics",
      exact: true,
    });
    await expect(published).toHaveCount(1);
    await expect(published).toHaveAttribute(
      "data-provenance-class",
      "assumption",
    );
    // 87d5739d stopped publishing funding ratios whose denominators the
    // evidence ledger does not admit. Two sector.moic.median rows and
    // acquirer.premium.totalFunding left the published set (7 -> 4).
    // Acquirers with no admitted denominator also dropped out of the
    // registry, so withheld moved 214 -> 205 (registered 221 -> 209).
    // v13 catalog corrections moved withheld from 205 to 202.
    await expect(published).toContainText("4");
    const withheld = page.getByRole("button", {
      name: "Why this number: 202. Withheld metrics",
      exact: true,
    });
    await expect(withheld).toHaveCount(1);
    await expect(withheld).toContainText("202");
    const layerOpacity = await page
      .getByRole("heading", { name: /Measurement layer/i })
      .evaluate((el) => {
        const section = el.closest("section");
        return section ? getComputedStyle(section).opacity : "";
      });
    expect(layerOpacity).toBe("1");
  });

  test("methods leads with the weakest quality grades", async ({ page }) => {
    await page.goto("/methods#data-quality");
    // 111cda33 capped composite grades at source quality, moving D/F companies
    // from 62 of 150 (41.3%) to 66 of 150. The v13 catalog has 169 companies;
    // 78 of those are D or F, which is 46.2%.
    const lead = page.getByText(
      /78 of 169 company records \(46\.2%\) are graded D or F/i,
    );
    await expect(lead).toHaveCount(1);
    await expect(lead).toBeVisible();
  });

  test("deals and consumer show the census under coverage", async ({ page }) => {
    await page.goto("/deals");
    await expect(
      page.getByRole("heading", { name: /What Our Data Covers/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Measurement layer/i }),
    ).toBeVisible();
    const companies = page.getByRole("button", {
      name: /^Why this number: \d+\. Companies$/,
    });
    await expect(companies).toHaveCount(1);
    const companyCount = (await companies.innerText()).match(/\d+/)?.[0];
    expect(companyCount).toBeTruthy();
    await expect(companies).toHaveAccessibleName(
      `Why this number: ${companyCount}. Companies`,
    );
    await expect(companies).toHaveAttribute(
      "data-provenance-class",
      "assumption",
    );
    await expect(page.getByText("Success Rate", { exact: true })).toHaveCount(
      0,
    );

    await page.goto("/consumer");
    await expect(
      page.getByRole("heading", { name: /Measurement layer/i }),
    ).toBeVisible();
  });

  test("quality visibility API returns the slim census", async ({ request }) => {
    const response = await request.get("/api/quality/visibility");
    expect(response.ok()).toBeTruthy();
    const body = await response.json() as {
      metrics: { published: number; withheld: number };
      premiums: { computed: number; reproducible: number };
    };
    // Same census as the measurement-layer tiles. See 87d5739d.
    expect(body.metrics.published).toBe(4);
    expect(body.metrics.withheld).toBe(202);
    expect(body.premiums.reproducible).toBe(body.premiums.computed);
  });
});

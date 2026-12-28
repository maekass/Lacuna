import { expect, test } from "@playwright/test";

test("a pending dossier shows its classification", async ({ page }) => {
  await page.goto("/deals/deal60");
  const classification = page.getByLabel("Deal classification");
  await expect(classification).toContainText("Adjacency");
  await expect(classification).toContainText("Pending close");
  await expect(classification).toContainText("Asset purchase");
  await expect(page.locator("#post-close")).toHaveCount(0);
});

test("a closed dossier links sourced events and fields", async ({ page }) => {
  await page.goto("/deals/deal29");
  const ledger = page.locator("#post-close");
  for (
    const label of [
      "Close",
      "Integration",
      "Product continuity",
      "Later financing",
    ]
  ) {
    await expect(ledger.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(
    ledger.getByRole("link", { name: /Illumina completes the divestiture/ }),
  ).toHaveAttribute("href", /^https:\/\/www\.sec\.gov\//);
  await page.getByText("Show sources for each field").click();
  await expect(page.getByRole("table", { name: "Deal fields" }))
    .toBeVisible();
});

test("the deals workspace lists coverage gaps and the ledger", async ({ page, request }) => {
  await page.goto("/deals");
  await expect(page.locator("#coverage-gaps")).toContainText("PitchBook");
  await expect(page.locator("#post-close-ledger")).toContainText(
    "Post-close ledger",
  );
  await expect(page.getByText("Did the Deal Deliver?")).toHaveCount(0);
  const response = await request.get("/api/dataset/coverage-gaps");
  expect(response.ok()).toBe(true);
  expect((await response.json()).promotion).toBe("human_review_only");
});

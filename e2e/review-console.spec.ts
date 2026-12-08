import { expect, test } from "@playwright/test";

test.describe("Review console (static CI)", () => {
  test("deals review console section renders", async ({ page }) => {
    await page.goto("/deals#review");
    await expect(page.getByRole("heading", { name: /Review console/i }))
      .toBeVisible();
    await expect(page.getByRole("button", { name: /M&A queue/i }))
      .toBeVisible();
    await expect(page.getByRole("button", { name: /Funding/i }))
      .toBeVisible();
  });

  test("methods coverage footnote links to the review console", async ({ page }) => {
    await page.goto("/methods");
    // The homepage uses the compact footnote, which omits this link.
    // Methods renders the full variant.
    const footnote = page.locator('p[role="note"]').filter({
      hasText: "Tier 1 is the curated file",
    });
    await expect(footnote).toHaveCount(1);
    await expect(footnote).toContainText(/verified deal/i);
    const link = footnote.getByRole("link", {
      name: "review console",
      exact: true,
    });
    await expect(link).toHaveCount(1);
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/deals#review");
  });

  test("staging dossier route resolves candidate or auth state", async ({ page }) => {
    await page.goto("/deals/staging/demo-candidate");
    // Static CI has no review database, so the route reports that the queue
    // is unavailable. A configured deployment may instead ask for auth or
    // show the candidate state.
    const state = page.getByText(
      /Staging candidate not found|Review tools require authentication|Candidate · not verified|The review queue is not available in this deployment/i,
    );
    await expect(state).toHaveCount(1);
    await expect(state).toBeVisible();
  });
});

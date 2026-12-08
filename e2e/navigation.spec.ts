import { expect, type Page, test } from "@playwright/test";

function primaryNav(page: Page) {
  return page.getByRole("navigation", { name: "Primary navigation" });
}

/**
 * Workspace links sit in a closed disclosure. Chromium exposes that
 * disclosure as the only group in the primary nav, not as a button.
 */
async function openWorkspaces(page: Page) {
  const nav = primaryNav(page);
  const menu = nav.getByRole("group");
  await expect(menu).toHaveCount(1);
  await expect(menu).toContainText(/^Workspaces\b/);
  const closed = await menu.evaluate((el) => !(el as HTMLDetailsElement).open);
  if (closed) await menu.click();
  await expect(menu).toHaveJSProperty("open", true);
  return nav;
}

async function followWorkspace(page: Page, name: RegExp) {
  const nav = await openWorkspaces(page);
  const link = nav.getByRole("link", { name });
  await expect(link).toHaveCount(1);
  await link.click();
}

test.describe("Lacuna workspace navigation", () => {
  test("hub loads and workspace routes resolve", async ({ page }) => {
    await page.goto("/");
    const heading = page.getByRole("heading", {
      name: /Where women's health .* is heading/i,
    });
    await expect(heading).toHaveCount(1);
    await expect(heading).toBeVisible();

    const caption = page.getByText(/, n = \d+ dated deals\./);
    await expect(caption).toHaveCount(1);
    const captionText = (await caption.innerText()).replace(/\s+/g, " ");
    const counted = captionText.match(
      /^(.*), announced .*, n = (\d+) dated deals\.$/,
    );
    expect(counted).not.toBeNull();
    const coverage = page.getByRole("button", {
      name: `Why this number: ${counted?.[2]}. Dated acquisitions in the ${
        counted?.[1]
      }`,
      exact: true,
    });
    await expect(coverage).toHaveCount(1);
    await expect(page.getByRole("heading", {
      name: /Where women's health financing is heading/i,
    })).toBeVisible();

    await followWorkspace(page, /^Deals\b/);
    await expect(page).toHaveURL(/\/deals$/);
    const dealsHeading = page.getByRole("heading", {
      name: /Deals workspace/i,
    });
    await expect(dealsHeading).toHaveCount(1);
    await expect(dealsHeading).toBeVisible();

    await followWorkspace(page, /^Consumer health\b/);
    await expect(page).toHaveURL(/\/consumer$/);
    const consumerHeading = page.getByRole("heading", {
      name: /Consumer health workspace/i,
    });
    await expect(consumerHeading).toHaveCount(1);
    await expect(consumerHeading).toBeVisible();

    await followWorkspace(page, /^Research\b/);
    await expect(page).toHaveURL(/\/research$/);
    const researchHeading = page.getByRole("heading", {
      name: /Research workspace/i,
    });
    await expect(researchHeading).toHaveCount(1);
    await expect(researchHeading).toBeVisible();

    await followWorkspace(page, /^Methods\b/);
    await expect(page).toHaveURL(/\/methods$/);
    const methodsHeading = page.getByRole("heading", {
      name: /Methods workspace/i,
    });
    await expect(methodsHeading).toHaveCount(1);
    await expect(methodsHeading).toBeVisible();

    await followWorkspace(page, /^Intelligence\b/);
    await expect(page).toHaveURL(/\/intelligence$/);
    const exportSection = page.locator("#export");
    await expect(exportSection).toHaveCount(1);
    await expect(exportSection).toBeAttached();
  });

  test("in-page section anchors exist on deals route", async ({ page }) => {
    await page.goto("/deals");
    for (const id of ["data-coverage", "network", "sector-deals", "matrix"]) {
      const anchor = page.locator(`#${id}`);
      await expect(anchor).toHaveCount(1);
      await expect(anchor).toBeAttached();
    }
  });
});

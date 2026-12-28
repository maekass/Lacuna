import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HubDeskNav from "@/components/hub/HubDeskNav";
import HubQuickActions from "@/components/hub/HubQuickActions";
import { hubLayoutFromView } from "@/lib/navigation/homeDestinations";

describe("HubQuickActions", () => {
  it("lists the four research paths and the two secondary destinations", () => {
    const html = renderToStaticMarkup(<HubQuickActions />);
    for (
      const href of [
        "/deals",
        "/research",
        "/intelligence",
        "/methods",
        "/consumer",
        "/payer-ops",
      ]
    ) {
      expect(html).toContain(`href="${href}"`);
    }
    expect(html).toContain("Explore");
    expect(html).toContain("Investigate");
    expect(html).toContain("Analyze");
    expect(html).toContain("Validate");
    expect(html).toContain("Research paths");
    expect(html).not.toContain("Where to read next");
    expect(html).not.toContain("Six workspaces");
    expect(html).not.toContain("Add product");
    expect(html).not.toContain("$284,920");
    expect(html).not.toContain("Welcome back");
  });
});

describe("HubDeskNav", () => {
  it("uses real workspace links and marks Home as the current desk page", () => {
    const html = renderToStaticMarkup(<HubDeskNav />);
    expect(html).toContain('href="/?view=desk"');
    expect(html).toContain('href="/deals"');
    expect(html).toContain('href="/research"');
    expect(html).toContain('href="/intelligence"');
    expect(html).toContain('href="/methods"');
    expect(html).toContain('href="/consumer"');
    expect(html).toContain('href="/payer-ops"');
    expect(html).toContain('aria-current="page"');
    expect(html).not.toContain("aria-pressed");
  });
});

describe("hubLayoutFromView", () => {
  it("opens the desk only for view=desk", () => {
    expect(hubLayoutFromView("desk")).toBe("desk");
    expect(hubLayoutFromView(undefined)).toBe("ledger");
    expect(hubLayoutFromView("ledger")).toBe("ledger");
  });
});

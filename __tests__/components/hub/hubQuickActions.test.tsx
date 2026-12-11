import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HubQuickActions from "@/components/hub/HubQuickActions";

describe("HubQuickActions", () => {
  it("lists the workspaces on the curated file", () => {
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
    expect(html).toContain("Where to read next");
    expect(html).toContain("same curated file");
    expect(html).not.toContain("Add product");
    expect(html).not.toContain("$284,920");
    expect(html).not.toContain("Welcome back");
  });
});

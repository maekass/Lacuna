import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ResearchMethodologyDrawer } from "@/components/research/ResearchMethodologyDrawer";

describe("ResearchMethodologyDrawer", () => {
  it("ties the closed panel to the toggle", () => {
    const html = renderToStaticMarkup(
      <ResearchMethodologyDrawer title="Methodology: gap index">
        <p>How the index is built.</p>
      </ResearchMethodologyDrawer>,
    );
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("aria-controls=");
    expect(html).toContain("How the index is built.");
    expect(html).toContain("hidden");
  });
});

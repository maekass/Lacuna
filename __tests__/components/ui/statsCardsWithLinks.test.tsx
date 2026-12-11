import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import StatsCardsWithLinks from "@/components/ui/stats-cards-with-links";

describe("StatsCardsWithLinks", () => {
  it("renders the caller values and links", () => {
    const html = renderToStaticMarkup(
      <StatsCardsWithLinks
        items={[{
          name: "Verified deals",
          value: "61",
          href: "/deals",
          linkLabel: "View deals",
        }]}
      />,
    );
    expect(html).toMatch(/<dt[^>]*>Verified deals<\/dt>/);
    expect(html).toMatch(/<dd[^>]*>61<\/dd>/);
    expect(html.startsWith("<div")).toBe(true);
    expect(html).toContain('href="/deals"');
    expect(html).toContain("View deals");
    expect(html).not.toContain("$34.1K");
    expect(html).not.toContain("500.1K");
    expect(html).not.toContain("+6.1%");
  });

  it("shows a change only when the caller provides one", () => {
    const html = renderToStaticMarkup(
      <StatsCardsWithLinks
        items={[{
          name: "Disclosed prices",
          value: "52",
          href: "/deals",
          change: "+2",
          changeType: "positive",
        }]}
      />,
    );
    expect(html).toContain("+2");
  });

  it("joins cells into one strip without a sample series", () => {
    const html = renderToStaticMarkup(
      <StatsCardsWithLinks
        layout="joined"
        items={[{
          name: "Verified deals",
          value: "61",
          href: "/deals",
          linkLabel: "View deals",
        }]}
      />,
    );
    expect(html).toContain("gap-px");
    expect(html).toContain("rounded-none");
    expect(html).toContain("61");
    expect(html).not.toContain("$284,920");
    expect(html).not.toContain("Active users");
    expect(html).not.toContain("+6.1%");
  });
});

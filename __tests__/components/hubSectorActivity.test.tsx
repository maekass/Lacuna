import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HubSectorActivity } from "@/components/hub/HubCredibility";
import { applyDatasetScope } from "@/lib/data/medBiotechFilters";
import { buildPublicDatasetCensus } from "@/lib/data/publicDatasetCensus";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { VerifiedDatasetProvider } from "@/lib/data/VerifiedDatasetContext";

describe("hub sector activity population", () => {
  it.each([
    {
      scope: "med_biotech" as const,
      population: "Medicine &amp; biotech workspace",
      count: 8,
      otherPopulationCount: 10,
    },
    {
      scope: "curated" as const,
      population: "curated file",
      count: 10,
      otherPopulationCount: 8,
    },
  ])("renders the $scope count and ranking in the same population", ({
    scope,
    population,
    count,
    otherPopulationCount,
  }) => {
    const full = getStaticVerifiedDataset();
    const dataset = scope === "curated" ? full : applyDatasetScope(full, scope);
    const markup = renderToStaticMarkup(
      <VerifiedDatasetProvider
        dataset={dataset}
        census={buildPublicDatasetCensus(full)}
        activeScope={scope}
      >
        <HubSectorActivity />
      </VerifiedDatasetProvider>,
    );

    expect(markup).toContain(
      `Fertility has ${count} verified deals announced from 2022 through 2026 in the ${population}`,
    );
    expect(markup).toContain(
      `the largest sector count in that window for the ${population}`,
    );
    expect(markup).not.toContain(`${otherPopulationCount} verified deals`);
    expect(markup).not.toContain("curated sample");
    expect(markup).not.toContain("verified acquisitions");
  });
});

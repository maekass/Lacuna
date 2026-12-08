import { applyDatasetScope } from "@/lib/data/medBiotechFilters";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { staticRatioDenominatorValues } from "@/lib/data/staticDataset";
import { VerifiedDatasetProvider } from "@/lib/data/VerifiedDatasetContext";

/** Consumer health workspace uses its own scoped dataset (nested provider). */
export default async function ConsumerLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { full, census } = await getRequestDatasetSnapshot();
  const dataset = applyDatasetScope(full, "consumer_health");
  return (
    <VerifiedDatasetProvider
      dataset={dataset}
      census={census}
      activeScope="consumer_health"
      fundingDenominators={staticRatioDenominatorValues(
        "totalFunding",
      )}
    >
      {children}
    </VerifiedDatasetProvider>
  );
}

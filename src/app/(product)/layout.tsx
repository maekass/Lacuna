import AppShell from "@/components/layout/AppShell";
import LegacyHashRedirect from "@/components/layout/LegacyHashRedirect";
import { getDataMode, getVerifiedDataset } from "@/lib/data/datasetProvider";
import {
  buildPublicDatasetCensus,
  formatPublicDatasetStatusLine,
} from "@/lib/data/publicDatasetCensus";
import { applyDatasetScope } from "@/lib/data/medBiotechFilters";
import { staticRatioDenominatorValues } from "@/lib/data/staticDataset";
import { VerifiedDatasetProvider } from "@/lib/data/VerifiedDatasetContext";
import { commandDealsFromDataset } from "@/lib/ui/commandPalette";

export default async function ProductLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const full = await getVerifiedDataset();
  const dataset = applyDatasetScope(full, "med_biotech");
  const deals = commandDealsFromDataset(full);
  const provenanceLine = formatPublicDatasetStatusLine(
    buildPublicDatasetCensus(full, { dataMode: getDataMode() }),
  );
  return (
    <VerifiedDatasetProvider
      dataset={dataset}
      fundingDenominators={staticRatioDenominatorValues(
        "totalFunding",
      )}
    >
      <LegacyHashRedirect />
      <AppShell
        deals={deals}
        provenanceLine={provenanceLine}
      >
        {children}
      </AppShell>
    </VerifiedDatasetProvider>
  );
}

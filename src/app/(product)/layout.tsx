import AppShell from "@/components/layout/AppShell";
import LegacyHashRedirect from "@/components/layout/LegacyHashRedirect";
import { applyDatasetScope } from "@/lib/data/medBiotechFilters";
import { formatCuratedDatasetLine } from "@/lib/data/publicDatasetCensus";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { staticRatioDenominatorValues } from "@/lib/data/staticDataset";
import { VerifiedDatasetProvider } from "@/lib/data/VerifiedDatasetContext";
import { commandDealsFromDataset } from "@/lib/ui/commandPalette";

export default async function ProductLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { full, census } = await getRequestDatasetSnapshot();
  const dataset = applyDatasetScope(full, "med_biotech");
  const deals = commandDealsFromDataset(full);
  const provenanceLine = formatCuratedDatasetLine(census);
  return (
    <VerifiedDatasetProvider
      dataset={dataset}
      census={census}
      activeScope="med_biotech"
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

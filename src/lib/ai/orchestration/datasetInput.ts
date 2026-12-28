import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import type { TextInput } from "./modalities";

/** Read-only projection of the verified deal table as one mission input. */
export function verifiedDealsInput(id = "verified-deals"): TextInput {
  const dataset = getStaticVerifiedDataset();
  const companies = new Map(dataset.companies.map((c) => [c.id, c]));
  const deals = dataset.acquisitions.map((deal) => {
    const target = companies.get(deal.targetId);
    return {
      id: deal.id,
      target: deal.targetName,
      targetSector: target?.sector,
      acquirer: deal.acquirerName,
      announcedDate: deal.announcedDate,
      closedDate: deal.closedDate,
      dealType: deal.dealType,
      dealStructure: deal.dealStructure,
      dealValueUsdMillions: deal.dealValue,
      dealValueNote: deal.dealValueNote,
      source: deal.source,
    };
  });
  return {
    id,
    modality: "data",
    mediaType: "application/json",
    text: JSON.stringify({
      provenance: dataset.provenance,
      note: "Verified deal table. Omitted fields are not disclosed.",
      deals,
    }),
  };
}

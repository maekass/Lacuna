import { describe, expect, it } from "vitest";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { getDealById, getDealDetailView } from "@/lib/deals";
import {
  considerationCaption,
  considerationLabel,
  dealDocumentTitle,
  dealMetadataTitle,
  dealStatusSentence,
  missingConsiderationText,
  recordedConsiderationIsDisclosed,
} from "@/lib/deals/dealDossierCopy";
import { dealPageMetadata } from "@/lib/seo/publicMetadata";

describe("deal dossier titles and consideration captions", () => {
  const dataset = getStaticVerifiedDataset();

  function deal(id: string) {
    const row = getDealById(dataset, id);
    expect(row).not.toBeNull();
    return row!;
  }

  it("names each recorded transaction type without a brand suffix", () => {
    expect(dealDocumentTitle(deal("deal2"))).toBe(
      "Modern Fertility Acquisition by Ro",
    );
    expect(dealDocumentTitle(deal("deal50"))).toBe(
      "Ethicon GYNECARE TVT Products Asset Acquisition by Caldera Medical",
    );
    expect(dealDocumentTitle(deal("deal38"))).toBe(
      "TherapeuticsMD License and Asset Acquisition by Mayne Pharma",
    );
    expect(dealDocumentTitle(deal("deal5"))).toBe(
      "Teladoc Strategic Investment in Maven Clinic",
    );
    expect(dealMetadataTitle(deal("deal2"))).toBe(
      "Ro Acquires Modern Fertility: Deal Analysis",
    );
    expect(dealMetadataTitle(deal("deal50"))).toBe(
      "Ethicon GYNECARE TVT Products Asset Acquisition by Caldera Medical",
    );
    expect(dealMetadataTitle(deal("deal38"))).toBe(
      "TherapeuticsMD License and Asset Acquisition by Mayne Pharma",
    );
    expect(dealMetadataTitle(deal("deal5"))).toBe(
      "Teladoc Strategic Investment in Maven Clinic",
    );
    const meta = dealPageMetadata(deal("deal2"));
    expect(meta.title).toBe("Ro Acquires Modern Fertility: Deal Analysis");
    expect(meta.openGraph).toMatchObject({
      title: "Ro Acquires Modern Fertility: Deal Analysis",
      type: "article",
    });
    expect(String(meta.title)).not.toContain("| Lacuna");
    expect(dealPageMetadata(deal("deal5")).title).toBe(
      "Teladoc Strategic Investment in Maven Clinic",
    );
    expect(dealPageMetadata(deal("deal38")).title).toBe(
      "TherapeuticsMD License and Asset Acquisition by Mayne Pharma",
    );
  });

  it("falls back to the existing title when a party name is missing", () => {
    const missingTarget = structuredClone(deal("deal2"));
    missingTarget.acquisition.targetName = "  ";
    expect(dealMetadataTitle(missingTarget)).toBe(
      dealDocumentTitle(missingTarget),
    );
    const missingAcquirer = structuredClone(deal("deal2"));
    missingAcquirer.acquisition.acquirerName = "";
    expect(dealMetadataTitle(missingAcquirer)).toBe(
      dealDocumentTitle(missingAcquirer),
    );
  });

  it("keeps a stored dollar figure's caption tied to the value note", () => {
    const estimated = deal("deal2").acquisition;
    expect(recordedConsiderationIsDisclosed(
      estimated.dealValue,
      estimated.dealValueNote,
    )).toBe(false);
    expect(considerationLabel(estimated.dealValue, estimated.dealValueNote))
      .toBe("Recorded amount");
    expect(considerationCaption(true, estimated.dealValueNote)).toBe(
      "Recorded amount",
    );

    const disclosed = deal("deal38").acquisition;
    expect(considerationCaption(true, disclosed.dealValueNote)).toBe(
      "Disclosed consideration",
    );

    const missing = deal("deal50").acquisition;
    expect(typeof missing.dealValue).not.toBe("number");
    expect(missingConsiderationText(missing.dealValueNote)).toBe(
      missing.dealValueNote,
    );
    expect(considerationCaption(false, missing.dealValueNote)).toBe(
      "Insufficient disclosed data",
    );
    expect(missingConsiderationText(undefined)).toBe(
      "Insufficient disclosed data.",
    );
  });

  it("states a missing close date instead of inventing one", () => {
    const view = getDealDetailView(dataset, "deal5");
    expect(view).not.toBeNull();
    expect(view!.closedLabel).toBeNull();
    expect(dealStatusSentence(view!.announcedLabel, view!.closedLabel))
      .toContain("Close date is not recorded.");
    expect(view!.datasetUpdated).toBe(dataset.provenance.lastUpdated);
    expect(view!.briefMarkdown).toContain(
      "Teladoc Strategic Investment in Maven Clinic",
    );
    expect(view!.briefMarkdown).toContain("Close date: not recorded.");
    expect(view!.briefMarkdown).toContain(view!.deal.acquisition.dealValueNote);
    expect(view!.briefMarkdown).not.toContain("Deal value: Undisclosed");
  });
});

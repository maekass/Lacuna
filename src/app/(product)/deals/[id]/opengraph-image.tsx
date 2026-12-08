import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { getDealById } from "@/lib/deals";
import { dealDocumentTitle } from "@/lib/deals/dealDossierCopy";
import { formatDealDate } from "@/lib/deals/formatDealDate";
import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  renderWorkspaceOgImage,
} from "@/lib/og/workspaceImage";

export const alt =
  "Curated public-source transaction recorded by Lacuna. Not a forecast or an investment recommendation.";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

interface OgProps {
  params: Promise<{ id: string }>;
}

export default async function Image({ params }: OgProps) {
  const { id } = await params;
  const { full } = await getRequestDatasetSnapshot();
  const deal = getDealById(full, id);
  const acq = deal?.acquisition;
  const title = deal ? dealDocumentTitle(deal) : "No verified deal";
  const subtitle = acq
    ? `${acq.dealType} · Announced ${formatDealDate(acq.announcedDate)}`
    : "No verified acquisition is recorded at this address.";
  const sector = deal?.target.sector.trim() ?? "";
  const tags = sector.length > 0
    ? [sector, "public sources"]
    : ["not recorded"];

  return renderWorkspaceOgImage({
    title,
    subtitle,
    tags,
    eyebrow: deal ? "Verified record" : "Not recorded",
  });
}

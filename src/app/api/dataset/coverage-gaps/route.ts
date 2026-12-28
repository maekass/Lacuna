import { NextResponse } from "next/server";
import { getVerifiedDataset } from "@/lib/data/datasetProvider";
import { buildCoverageGapList, publicationDay } from "@/lib/deals/coverageGaps";
import { reportError } from "@/lib/observability/reportError";

/** Daily coverage-gap list. Read-only; promotion requires a human reviewer. */
export async function GET() {
  try {
    const dataset = await getVerifiedDataset();
    return NextResponse.json(
      buildCoverageGapList(dataset.acquisitions, publicationDay()),
      {
        headers: {
          "cache-control": "public, max-age=3600, stale-while-revalidate=3600",
        },
      },
    );
  } catch (error) {
    const message = reportError("api.dataset.coverage-gaps", error);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

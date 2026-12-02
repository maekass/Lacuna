import { NextRequest, NextResponse } from "next/server";
import { getClientIp, rateLimit } from "@/lib/api/rateLimit";
import {
  fetchMarketContext,
  marketContextQuery,
} from "@/lib/ingestion/marketContext";

/**
 * GET /api/enrichment/market-context?name=Organon
 * After-market public files. Not verified M&A and not for /deals/[id].
 */
export async function GET(request: NextRequest) {
  const query = marketContextQuery(
    request.nextUrl.searchParams.get("name") ?? "",
  );
  if (!query) {
    return NextResponse.json(
      {
        error: "Query param 'name' must be 3–80 letters, numbers, or & . ' -",
      },
      { status: 400 },
    );
  }

  const bucket = await rateLimit({
    key: `marketContext:${getClientIp(request)}`,
    limit: 8,
    windowMs: 60_000,
  });
  if (!bucket.ok) {
    return NextResponse.json(
      { error: "Rate limited", retryAt: bucket.resetAtMs },
      { status: 429 },
    );
  }

  try {
    const result = await fetchMarketContext(query);
    return NextResponse.json(result);
  } catch (error) {
    console.error("market context error:", error);
    return NextResponse.json(
      { error: "Market-context lookup failed" },
      { status: 500 },
    );
  }
}

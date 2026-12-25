import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api/rateLimitGuard";
import { getVerifiedDataset } from "@/lib/data/datasetProvider";
import { operationsSpreadsheet } from "@/lib/operations/spreadsheet";
import { reportError } from "@/lib/observability/reportError";

export async function GET(request: Request) {
  const limited = await enforceRateLimit(request, {
    key: "operationsCsv",
    limit: 30,
    windowMs: 60_000,
  });
  if (limited) return limited;

  try {
    const dataset = await getVerifiedDataset();
    const csv = operationsSpreadsheet(dataset);
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="lacuna-operations.csv"',
        "cache-control": "public, max-age=60",
      },
    });
  } catch (error) {
    const message = reportError("api.export.operations.csv", error);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api/rateLimitGuard";
import { operationsSqlScript } from "@/lib/operations/queries";
import { reportError } from "@/lib/observability/reportError";

export async function GET(request: Request) {
  const limited = await enforceRateLimit(request, {
    key: "operationsSql",
    limit: 30,
    windowMs: 60_000,
  });
  if (limited) return limited;

  try {
    return new NextResponse(operationsSqlScript(), {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "content-disposition": 'attachment; filename="lacuna-operations.sql"',
        "cache-control": "public, max-age=60",
      },
    });
  } catch (error) {
    const message = reportError("api.export.operations.sql", error);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

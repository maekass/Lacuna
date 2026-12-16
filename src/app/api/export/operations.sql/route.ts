import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api/rateLimitGuard";
import { operationsSqlScript } from "@/lib/operations/queries";

export async function GET(request: Request) {
  const limited = await enforceRateLimit(request, {
    key: "operationsSql",
    limit: 30,
    windowMs: 60_000,
  });
  if (limited) return limited;

  return new NextResponse(operationsSqlScript(), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "content-disposition": 'attachment; filename="lacuna-operations.sql"',
      "cache-control": "public, max-age=60",
    },
  });
}

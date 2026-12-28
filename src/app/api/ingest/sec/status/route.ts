import process from "node:process";
import { NextResponse } from "next/server";
import { isDatabaseUnreachable } from "@/lib/infra/databaseAvailability";
import { buildSecIngestStatusPayload } from "@/lib/ingestion/buildSecIngestStatus";
import { SEC_INGEST_PUBLIC_UNAVAILABLE } from "@/lib/ingestion/publicStatusCopy";

/** Latest SEC EDGAR ingest run + pending review queue count (Postgres). */
export async function GET() {
  if (!process.env.DATABASE_URL?.trim()) {
    return NextResponse.json(
      {
        ok: false,
        error: SEC_INGEST_PUBLIC_UNAVAILABLE,
      },
      { status: 503 },
    );
  }

  try {
    const payload = await buildSecIngestStatusPayload();
    return NextResponse.json(payload, {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    console.error("ingest/sec/status:", error);
    if (isDatabaseUnreachable(error)) {
      return NextResponse.json(
        { ok: false, error: SEC_INGEST_PUBLIC_UNAVAILABLE },
        { status: 503, headers: { "cache-control": "no-store" } },
      );
    }
    const message = "Failed to load SEC ingest status";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

import process from "node:process";
import { NextResponse } from "next/server";
import { buildSecIngestStatusPayload } from "@/lib/ingestion/buildSecIngestStatus";

/** Latest SEC EDGAR ingest run + pending review queue count (Postgres). */
export async function GET() {
  if (!process.env.DATABASE_URL?.trim()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "SEC filing ingest is not running in this deployment. Coverage is the curated file only.",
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
    const message = "Failed to load SEC ingest status";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

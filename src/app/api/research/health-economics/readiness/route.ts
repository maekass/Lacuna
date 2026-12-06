import { NextResponse } from "next/server";
import { listCatalogReadiness } from "@/lib/healthEconomics/service";

/** Readiness for the static health-economics catalog. No numeric result. */
export function GET() {
  try {
    return NextResponse.json({ cases: listCatalogReadiness() });
  } catch (error) {
    console.error("health economics readiness:", error);
    return NextResponse.json(
      { error: "Readiness could not be loaded." },
      { status: 500 },
    );
  }
}

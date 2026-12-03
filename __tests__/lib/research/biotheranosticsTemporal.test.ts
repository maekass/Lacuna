import { describe, expect, it } from "vitest";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import {
  BIOTHERANOSTICS_ANNOUNCED_ON,
  BIOTHERANOSTICS_COMPLETED_ON,
  biotheranosticsClaimTimings,
} from "@/lib/research/biotheranosticsTemporal";

describe("Biotheranostics publication timing", () => {
  const timings = biotheranosticsClaimTimings();

  it("uses the verified deal7 announcement and completion dates", () => {
    const deal = getStaticVerifiedDataset().acquisitions.find((row) =>
      row.id === "deal7"
    );
    expect(deal?.announcedDate).toBe(BIOTHERANOSTICS_ANNOUNCED_ON);
    expect(deal?.closedDate).toBe(BIOTHERANOSTICS_COMPLETED_ON);
  });

  it("matches the dossier cutoff counts from the evidence triage", () => {
    const count = (status: string, field: "atAnnouncement" | "atCompletion") =>
      timings.filter((timing) => timing[field].status === status).length;
    expect(count("admissible", "atAnnouncement")).toBe(0);
    expect(count("future", "atAnnouncement")).toBe(4);
    expect(count("publication_date_unknown", "atAnnouncement")).toBe(1);
    expect(count("admissible", "atCompletion")).toBe(1);
    expect(count("future", "atCompletion")).toBe(3);
    expect(count("publication_date_unknown", "atCompletion")).toBe(1);
  });

  it("keeps the 2024 study and the undated page out of acquisition-day evidence", () => {
    const clinical = timings.find((timing) =>
      timing.claimId === "clinical-counterevidence"
    );
    const product = timings.find((timing) =>
      timing.claimId === "product-scope"
    );
    const announced = timings.find((timing) =>
      timing.claimId === "announced-price"
    );
    expect(clinical?.context).toBe("later_current_context");
    expect(clinical?.atCompletion.status).toBe("future");
    expect(product?.context).toBe("publication_date_unknown");
    expect(announced?.context).toBe("available_by_completion");
    expect(announced?.atAnnouncement.status).toBe("future");
  });
});

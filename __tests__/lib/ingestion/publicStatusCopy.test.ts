import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEAL_READING_GUIDE,
  NEXT_DILIGENCE_QUESTION,
} from "@/lib/deals/dealReadingGuide";
import {
  FUNDING_QUEUE_PUBLIC_UNAVAILABLE,
  GENOMICS_PUBLIC_DESCRIPTION,
  QUEUE_METRICS_PUBLIC_UNAVAILABLE,
  REVIEW_QUEUE_PUBLIC_UNAVAILABLE,
  SEC_INGEST_PUBLIC_UNAVAILABLE,
} from "@/lib/ingestion/publicStatusCopy";

const PUBLIC_SURFACES = [
  "src/components/PipelineStatusStrip.tsx",
  "src/components/QueueMetricsBreakdown.tsx",
  "src/components/DataIngestPanel.tsx",
  "src/components/DealReviewQueue.tsx",
  "src/components/FundingEventsPanel.tsx",
  "src/components/VariantCallsetBrowser.tsx",
  "src/app/sections/HubPage.tsx",
];

describe("public status copy", () => {
  it("does not include setup instructions", () => {
    const messages = [
      SEC_INGEST_PUBLIC_UNAVAILABLE,
      REVIEW_QUEUE_PUBLIC_UNAVAILABLE,
      FUNDING_QUEUE_PUBLIC_UNAVAILABLE,
      QUEUE_METRICS_PUBLIC_UNAVAILABLE,
    ];
    for (const message of messages) {
      expect(message).not.toMatch(/DATABASE_URL|Postgres|configure/i);
    }
    expect(GENOMICS_PUBLIC_DESCRIPTION).toMatch(/does not certify HIPAA/);
    expect(GENOMICS_PUBLIC_DESCRIPTION).not.toMatch(/de-identification/);

    for (const relative of PUBLIC_SURFACES) {
      const text = readFileSync(path.join(process.cwd(), relative), "utf8");
      expect(text, relative).not.toMatch(/DATABASE_URL/);
      expect(text, relative).not.toMatch(/configure Postgres/i);
      expect(text, relative).not.toMatch(/GENOMICS_VARIANT_STORE/);
    }
  });
});

describe("deal reading guide", () => {
  it("names evidence, interpretation, and unknown in text", () => {
    expect(DEAL_READING_GUIDE.map((item) => item.title)).toEqual([
      "Evidence",
      "Interpretation",
      "Unknown",
    ]);
    expect(NEXT_DILIGENCE_QUESTION.length).toBeGreaterThan(20);
    expect(DEAL_READING_GUIDE[2]?.body).toMatch(/does not establish clinical/);
  });
});

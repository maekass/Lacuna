import { afterEach, describe, expect, it, vi } from "vitest";
import { buildLiftEvalSet } from "@/lib/ai/evals/lift/evalSet";
import { buildVerifiedDatasetCorpus } from "@/lib/ai/evals/lift/corpus";
import { retrievalRecall } from "@/lib/ai/evals/lift/report";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { fixtureEvidenceCorpus } from "@/lib/ai/rag/corpus";
import { FlatIpIndex, parseFlatIpIndex } from "@/lib/ai/rag/faissFlat";
import { evidenceAskEnabled, runEvidenceAsk } from "@/lib/ai/rag/answer";
import {
  resolveRetrievalAlgorithm,
  retrieveEvidence,
} from "@/lib/ai/rag/retrieve";

const scope = { asOfDate: "2026-10-24", lane: "research_draft" as const };

describe("embedding and FAISS retrieval", () => {
  afterEach(() => {
    delete process.env.LACUNA_EVIDENCE_ASK;
    delete process.env.LACUNA_RETRIEVER;
    delete process.env.LACUNA_FAISS_INDEX;
  });

  it("keeps lexical-v1 as the default", () => {
    expect(resolveRetrievalAlgorithm(undefined)).toBe("lexical-v1");
    const result = retrieveEvidence({
      corpus: fixtureEvidenceCorpus(),
      query: "screening Pap pelvic cervical Medicare",
      scope,
      topK: 12,
    });
    expect(result.retrievalAlgorithm).toBe("lexical-v1");
    expect(result.retrievalFallback).toBeNull();
    expect(result.passages.length).toBeLessThanOrEqual(8);
  });

  it("embeds only after the admissibility filter", () => {
    const result = retrieveEvidence({
      corpus: fixtureEvidenceCorpus(),
      query: "screening Pap pelvic cervical Medicare",
      scope,
      topK: 8,
      algorithm: "embedding-v1",
    });
    expect(result.retrievalAlgorithm).toBe("embedding-v1");
    expect(result.retrievedPassageIds).not.toContain("syn:future-dated");
    expect(result.retrievedPassageIds).not.toContain(
      "passage:claim:sa051-source",
    );
  });

  it("falls back to lexical search when the FAISS store is missing", () => {
    const result = retrieveEvidence({
      corpus: fixtureEvidenceCorpus(),
      query: "screening Pap pelvic cervical Medicare",
      scope,
      topK: 5,
      algorithm: "faiss-flat-ip-v1",
      indexPath: "/tmp/lacuna-missing-faiss-index.json",
    });
    expect(result.retrievalAlgorithm).toBe("lexical-v1");
    expect(result.retrievalFallback).toBeTruthy();
  });

  it("drops index rows that failed the admissibility filter before ranking", () => {
    const lexical = retrieveEvidence({
      corpus: fixtureEvidenceCorpus(),
      query: "screening Pap pelvic cervical Medicare",
      scope,
      topK: 5,
    });
    const kept = lexical.passages[0]?.passageId;
    expect(kept).toBeTruthy();
    const index = new FlatIpIndex(
      ["syn:future-dated", kept ?? "missing"],
      [[1, 0], [0.2, 1]],
    );
    const result = retrieveEvidence({
      corpus: fixtureEvidenceCorpus(),
      query: "ignored",
      scope,
      topK: 1,
      algorithm: "faiss-flat-ip-v1",
      index,
      embed: () => [1, 0],
    });
    expect(result.retrievalAlgorithm).toBe("faiss-flat-ip-v1");
    expect(result.retrievedPassageIds).not.toContain("syn:future-dated");
    expect(result.retrievedPassageIds).toEqual([kept]);
  });

  it("searches a flat inner-product index like FAISS IndexFlatIP", () => {
    const index = new FlatIpIndex(
      ["far", "near"],
      [[1, 0], [0, 1]],
    );
    expect(index.search([0, 1], 1)[0]?.id).toBe("near");
    const parsed = parseFlatIpIndex(JSON.stringify({
      schema: "lacuna-faiss-flat-ip-v1",
      dims: 2,
      ids: ["near"],
      vectors: [[0, 1]],
    }));
    expect(parsed.search([0, 2], 1)[0]?.id).toBe("near");
  });
});

describe("lift recall", () => {
  it("uses embedding-v1 on the ask route when recall matches lexical", async () => {
    const dataset = getStaticVerifiedDataset();
    const evalSet = buildLiftEvalSet(dataset);
    const corpus = buildVerifiedDatasetCorpus(dataset);
    const lexical = retrievalRecall(evalSet, corpus, { resamples: 20 });
    const embedding = retrievalRecall(evalSet, corpus, {
      resamples: 20,
      algorithm: "embedding-v1",
    });
    expect(lexical.estimate).toBe(1);
    expect(embedding.estimate).toBe(1);
    expect(resolveRetrievalAlgorithm(undefined)).toBe("lexical-v1");
    const asked = await runEvidenceAsk({
      corpus: [],
      request: {
        question: "conversion factor",
        asOfDate: "2026-10-24",
        lane: "research_draft",
        topK: 5,
      },
      requestId: "ask-embedding",
    });
    expect(asked.body).toMatchObject({ retrievalAlgorithm: "embedding-v1" });
  });
});

describe("evidence ask kill switch", () => {
  afterEach(() => {
    delete process.env.LACUNA_EVIDENCE_ASK;
    vi.restoreAllMocks();
  });

  it("stops the route without recording the question", async () => {
    process.env.LACUNA_EVIDENCE_ASK = "off";
    expect(evidenceAskEnabled()).toBe(false);
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const result = await runEvidenceAsk({
      request: {
        question: "secret cervical screening question",
        asOfDate: "2026-10-24",
        lane: "research_draft",
        topK: 5,
      },
      requestId: "ask-off",
    });
    expect(result.status).toBe(503);
    expect(JSON.stringify(result.body)).not.toContain("secret cervical");
    expect(info).not.toHaveBeenCalled();
  });
});

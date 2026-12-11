import { sha256Json } from "@/lib/ai/evals/clinicalEvidenceEval";
import { hashingEmbed } from "@/lib/ai/evals/similarity";
import {
  type EvidenceAskRequest,
  type EvidencePassage,
  RETRIEVAL_ALGORITHM,
  type RetrievalAlgorithm,
  RETRIEVER_VERSION,
} from "./contracts";
import { rankByEmbedding } from "./embedRank";
import { type FlatIpIndex, readFlatIpIndex } from "./faissFlat";
import {
  type EvidenceRetrievalScope,
  filterAdmissiblePassages,
} from "./filters";
import { rankPassages } from "./rank";

export const MAX_TOP_K = 8;

export interface RetrievalResult {
  passages: EvidencePassage[];
  retrievedPassageIds: string[];
  retrieverVersion: typeof RETRIEVER_VERSION;
  retrievalAlgorithm: RetrievalAlgorithm;
  retrievalConfigHash: string;
  retrievalScopeHash: string;
  retrievalFallback: string | null;
  scope: EvidenceRetrievalScope;
}

export function retrievalScopeFromRequest(
  request: Pick<
    EvidenceAskRequest,
    "asOfDate" | "lane" | "geographyCode" | "payer" | "setting" | "dataYear"
  >,
): EvidenceRetrievalScope {
  return {
    asOfDate: request.asOfDate,
    lane: request.lane,
    geographyCode: request.geographyCode,
    payer: request.payer,
    setting: request.setting,
    dataYear: request.dataYear,
  };
}

export function clampTopK(topK: number): number {
  if (!Number.isFinite(topK)) return 1;
  return Math.min(MAX_TOP_K, Math.max(1, Math.floor(topK)));
}

export function resolveRetrievalAlgorithm(
  raw: string | undefined = process.env.LACUNA_RETRIEVER,
): RetrievalAlgorithm {
  if (
    raw === "embedding-v1" || raw === "faiss-flat-ip-v1" || raw === "lexical-v1"
  ) {
    return raw;
  }
  return RETRIEVAL_ALGORITHM;
}

export function retrieveEvidence(input: {
  corpus: readonly EvidencePassage[];
  query: string;
  scope: EvidenceRetrievalScope;
  topK: number;
  algorithm?: RetrievalAlgorithm;
  embed?: (text: string) => number[];
  index?: FlatIpIndex;
  indexPath?: string;
}): RetrievalResult {
  const topK = clampTopK(input.topK);
  const admissible = filterAdmissiblePassages(input.corpus, input.scope);
  const requested = input.algorithm ?? RETRIEVAL_ALGORITHM;
  const ranked = rankRequested(admissible, input.query, topK, requested, input);
  const retrievalConfigHash = sha256Json({
    algorithm: ranked.algorithm,
    retrieverVersion: RETRIEVER_VERSION,
    topK,
  });
  const retrievalScopeHash = sha256Json(input.scope);
  return {
    passages: ranked.passages,
    retrievedPassageIds: ranked.passages.map((passage) => passage.passageId),
    retrieverVersion: RETRIEVER_VERSION,
    retrievalAlgorithm: ranked.algorithm,
    retrievalConfigHash,
    retrievalScopeHash,
    retrievalFallback: ranked.fallback,
    scope: input.scope,
  };
}

function rankRequested(
  admissible: readonly EvidencePassage[],
  query: string,
  topK: number,
  requested: RetrievalAlgorithm,
  input: {
    embed?: (text: string) => number[];
    index?: FlatIpIndex;
    indexPath?: string;
  },
): {
  passages: EvidencePassage[];
  algorithm: RetrievalAlgorithm;
  fallback: string | null;
} {
  if (requested === "lexical-v1") {
    return {
      passages: rankPassages(admissible, query, topK),
      algorithm: "lexical-v1",
      fallback: null,
    };
  }
  try {
    if (requested === "faiss-flat-ip-v1") {
      const path = input.indexPath ?? process.env.LACUNA_FAISS_INDEX;
      if (!input.index && !path) {
        throw new Error("FAISS index path is unset");
      }
      const index = input.index ?? readFlatIpIndex(path ?? "");
      return {
        passages: searchAdmissible(index, admissible, query, topK, input.embed),
        algorithm: "faiss-flat-ip-v1",
        fallback: null,
      };
    }
    return {
      passages: rankByEmbedding(
        admissible,
        query,
        topK,
        input.embed ?? hashingEmbed,
      ),
      algorithm: "embedding-v1",
      fallback: null,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "retriever failed";
    return {
      passages: rankPassages(admissible, query, topK),
      algorithm: "lexical-v1",
      fallback: reason,
    };
  }
}

function searchAdmissible(
  index: FlatIpIndex,
  admissible: readonly EvidencePassage[],
  query: string,
  topK: number,
  embed: ((text: string) => number[]) | undefined,
): EvidencePassage[] {
  const allowed = new Map(
    admissible.map((passage) => [passage.passageId, passage]),
  );
  const hits = index.search(
    (embed ?? hashingEmbed)(query),
    topK,
    new Set(allowed.keys()),
  );
  const passages: EvidencePassage[] = [];
  for (const hit of hits) {
    const passage = allowed.get(hit.id);
    if (passage) passages.push(passage);
  }
  return passages;
}

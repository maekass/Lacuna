/**
 * Write a local flat inner-product index of admissible evidence passages.
 * The file is the same geometry as faiss.IndexFlatIP on L2-normalized vectors.
 * It is not loaded unless LACUNA_RETRIEVER=faiss-flat-ip-v1 and LACUNA_FAISS_INDEX
 * point at it. A missing file falls back to lexical-v1.
 *
 *   npm run rag:faiss -- ml/clinical_trials/output/evidence-faiss.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { defaultEvidenceCorpus } from "@/lib/ai/rag/corpus";
import {
  FAISS_FLAT_SCHEMA,
  indexAdmissiblePassages,
} from "@/lib/ai/rag/faissFlat";
import { filterAdmissiblePassages } from "@/lib/ai/rag/filters";

const asOfDate = process.env.LACUNA_FAISS_AS_OF ?? "2026-11-01";
const destination = process.argv[2] ??
  "ml/clinical_trials/output/evidence-faiss.json";
const admissible = filterAdmissiblePassages(defaultEvidenceCorpus(), {
  asOfDate,
  lane: "research_draft",
});
const index = indexAdmissiblePassages(admissible);
const dims = index.vectors[0]?.length ?? 0;
mkdirSync(dirname(destination), { recursive: true });
writeFileSync(
  destination,
  `${
    JSON.stringify({
      schema: FAISS_FLAT_SCHEMA,
      dims,
      ids: index.ids,
      vectors: index.vectors,
    })
  }\n`,
);
console.log(
  `wrote ${destination} passages=${index.ids.length} dims=${dims} asOf=${asOfDate}`,
);

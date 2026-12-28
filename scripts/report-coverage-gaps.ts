import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import process from "node:process";
import { getStaticVerifiedDataset } from "../src/lib/data/staticDataset";
import {
  buildCoverageGapList,
  publicationDay,
} from "../src/lib/deals/coverageGaps";

const list = buildCoverageGapList(
  getStaticVerifiedDataset().acquisitions,
  publicationDay(),
);
mkdirSync("artifacts", { recursive: true });
writeFileSync(
  "artifacts/coverage-gaps.json",
  `${JSON.stringify(list, null, 2)}\n`,
);

const summary = [
  `## Coverage gaps for ${list.publishedOn}`,
  "",
  "| Frame | Reference | Lacuna | Gap |",
  "| --- | --- | --- | --- |",
  ...list.frames.map((frame) =>
    `| [${frame.name}](${frame.url}) | ${frame.referenceLabel} | ${frame.lacunaLabel} | ${frame.gapLabel} |`
  ),
  "",
  "### Candidates awaiting human review",
  "",
  ...list.candidates.map((row) =>
    `- ${row.acquirer} / ${row.target} (${row.announced}): ${row.url}`
  ),
  "",
].join("\n");
const target = process.env.GITHUB_STEP_SUMMARY;
if (target) appendFileSync(target, summary);
console.log(summary);

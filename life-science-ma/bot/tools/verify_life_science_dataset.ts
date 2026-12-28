import { defineTool } from "@grok/agent-sdk/tools";

import { verifyLifeScienceDataset } from "../lib/lifeScience.ts";

export default defineTool({
  description:
    "Read the verified dataset and report the women's health life-science slice. Consumer health and wellness companies are counted as excluded. This does not edit the dataset or fetch the web.",
  effect: "read",
  async execute() {
    return await verifyLifeScienceDataset();
  },
});

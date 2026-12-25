import { defineAgent } from "@grok/agent-sdk";

export default defineAgent({
  hosting: {
    egressDomains: ["efts.sec.gov", "www.sec.gov", "data.sec.gov"],
    secretNames: ["SEC_EDGAR_USER_AGENT"],
  },
  model: {
    id: "grok-4.7",
    params: [
      { id: "reasoning_effort", value: "high" },
      { id: "fast", value: "true" },
    ],
  },
});

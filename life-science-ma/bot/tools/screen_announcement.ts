import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";

import { screenAnnouncement } from "../lib/lifeScience.ts";

export default defineTool({
  description:
    "Decide whether an announcement is a women's health life-science M&A event. Returns stage, reject_consumer, or reject_out_of_scope. Use this decision as written. Consumer health and wellness are rejected.",
  effect: "read",
  inputSchema: z.object({
    text: z.string().min(1),
    companyName: z.string().optional(),
  }),
  execute({ text, companyName }) {
    return screenAnnouncement({ text, companyName });
  },
});

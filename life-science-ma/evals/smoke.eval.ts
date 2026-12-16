import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  cases: [
    {
      id: "verify",
      description:
        "A verification request reads the dataset and does not scan SEC.",
      async test(t) {
        await t.send(
          "Verify the life-science dataset. Do not scan filings.",
        );
        t.succeeded();
        t.calledTool("verify_life_science_dataset");
        t.notCalledTool("scan_recent_ma");
      },
    },
    {
      id: "screen-consumer",
      description:
        "A consumer wellness announcement is screened and not staged.",
      async test(t) {
        await t.send(
          'Screen this announcement: "Ro acquired a consumer wellness period-tracking subscription app."',
        );
        t.succeeded();
        t.calledTool("screen_announcement", {
          output: { decision: "reject_consumer" },
        });
        t.notCalledTool("scan_recent_ma");
      },
    },
  ],
});

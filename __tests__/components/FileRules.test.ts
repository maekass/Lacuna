import { describe, expect, it } from "vitest";
import { FILE_RULES } from "@/components/FileRules";

const ADVICE =
  /you should invest|you should buy|you should finance|expected return|acquisition probability|will be acquired|target price/i;

describe("FILE_RULES", () => {
  it("states the five entry rules in public language (success)", () => {
    const text = FILE_RULES.map((rule) => `${rule.label} ${rule.text}`).join(
      " ",
    );
    expect(FILE_RULES).toHaveLength(5);
    expect(text).toContain("two public sources");
    expect(text).toContain("public trial or billing code");
    expect(text).toContain("insufficient disclosed data");
    expect(text).toContain("provenance entry");
    expect(text).toContain("do not change a price");
    expect(text).not.toMatch(ADVICE);
  });
});

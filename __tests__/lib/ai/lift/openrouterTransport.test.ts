import { generateText } from "ai";
import { afterEach, describe, expect, it } from "vitest";
import {
  dropEmptyOptionalFields,
  installCurlOpenRouterTransport,
  type OpenRouterTransportHandle,
  pinUpstream,
  toStrictSchema,
} from "@/lib/ai/evals/lift/openrouterTransport";

interface StrictNode {
  required: string[];
  additionalProperties: boolean;
  properties: Record<string, unknown> & {
    nested: { items: StrictNode & { properties: Record<string, unknown> } };
  };
}

interface SeenBody {
  model: string;
  provider: unknown;
}

describe("toStrictSchema", () => {
  it("makes every property required and optional ones nullable", () => {
    const strict = toStrictSchema({
      type: "object",
      properties: {
        metric: { type: "string" },
        comparator: { type: "string", default: "eq" },
        nested: {
          type: "array",
          items: {
            type: "object",
            properties: { a: { type: "string" }, b: { type: "number" } },
            required: ["a"],
          },
        },
      },
      required: ["metric", "nested"],
    }) as StrictNode;

    expect(strict.required).toEqual(["metric", "comparator", "nested"]);
    expect(strict.additionalProperties).toBe(false);
    expect(strict.properties.metric).toEqual({ type: "string" });
    expect(strict.properties.comparator).toEqual({
      anyOf: [{ type: "string" }, { type: "null" }],
    });
    const item = strict.properties.nested.items;
    expect(item.required).toEqual(["a", "b"]);
    expect(item.properties.b).toEqual({
      anyOf: [{ type: "number" }, { type: "null" }],
    });
  });
});

describe("dropEmptyOptionalFields", () => {
  it("removes null and placeholder optional fields only", () => {
    const input = JSON.stringify({
      disposition: "answer",
      answer: "Deal value: $534 million (USD).",
      claims: [{
        id: "c1",
        text: "Deal value: $534 million (USD).",
        passageIds: ["vd:deal58:value"],
        record: {
          metric: "deal_value_usd_millions",
          value: 534,
          comparator: "eq",
          unit: null,
          code: "",
          dataYear: 0,
        },
      }],
      limitations: [],
      conflicts: [],
      abstentionReason: null,
    });
    const { content, changed } = dropEmptyOptionalFields(input);
    expect(changed).toBe(true);
    expect(JSON.parse(content)).toEqual({
      disposition: "answer",
      answer: "Deal value: $534 million (USD).",
      claims: [{
        id: "c1",
        text: "Deal value: $534 million (USD).",
        passageIds: ["vd:deal58:value"],
        record: {
          metric: "deal_value_usd_millions",
          value: 534,
          comparator: "eq",
        },
      }],
      limitations: [],
      conflicts: [],
    });
  });

  it("keeps a null record value and drops a null or metric-less record", () => {
    const { content } = dropEmptyOptionalFields(JSON.stringify({
      disposition: "abstain",
      answer: "",
      claims: [
        { id: "a", text: "t", passageIds: [], record: null },
        {
          id: "b",
          text: "t",
          passageIds: [],
          record: { metric: "", value: 1 },
        },
        {
          id: "c",
          text: "t",
          passageIds: [],
          record: { metric: "m", value: null },
        },
      ],
      limitations: [],
      conflicts: [],
      abstentionReason: "Not disclosed.",
    }));
    const draft = JSON.parse(content);
    expect(draft.claims[0]).not.toHaveProperty("record");
    expect(draft.claims[1]).not.toHaveProperty("record");
    expect(draft.claims[2].record).toEqual({ metric: "m", value: null });
    expect(draft.abstentionReason).toBe("Not disclosed.");
  });

  it("leaves the answer, disposition, claim text and cited ids untouched", () => {
    const draft = {
      disposition: "qualified_answer",
      answer: "",
      claims: [{ id: "c1", text: "x", passageIds: ["p1", "p2"] }],
      limitations: [],
      conflicts: [],
      abstentionReason: "Stated reason.",
    };
    const input = JSON.stringify(draft);
    expect(dropEmptyOptionalFields(input)).toEqual({
      content: input,
      changed: false,
    });
    expect(dropEmptyOptionalFields("not json")).toEqual({
      content: "not json",
      changed: false,
    });
  });
});

describe("pinUpstream", () => {
  it("pins the upstream, drops fallbacks and sends the strict schema", () => {
    const body = JSON.parse(pinUpstream(JSON.stringify({
      model: "openai/gpt-4o-mini",
      models: ["other/model"],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "Draft",
          strict: true,
          schema: {
            type: "object",
            properties: { a: { type: "string" }, b: { type: "string" } },
            required: ["a"],
          },
        },
      },
    })));
    expect(body.models).toBeUndefined();
    expect(body.provider).toEqual({ only: ["openai"], allow_fallbacks: false });
    expect(body.usage).toEqual({ include: true });
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(body.response_format.json_schema.schema.required).toEqual([
      "a",
      "b",
    ]);
  });
});

describe("installCurlOpenRouterTransport", () => {
  let handle: OpenRouterTransportHandle | undefined;
  afterEach(() => {
    handle?.restore();
    handle = undefined;
  });

  it("routes a string model id to OpenRouter chat completions and records what served it", async () => {
    const seen: { url: string; body: SeenBody; auth: string | null }[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const request = new Request(input, init);
      seen.push({
        url: request.url,
        body: JSON.parse(await request.text()) as SeenBody,
        auth: request.headers.get("authorization"),
      });
      return new Response(
        JSON.stringify({
          id: "gen-1",
          object: "chat.completion",
          created: 1,
          model: "openai/gpt-4o-mini",
          choices: [{
            index: 0,
            finish_reason: "stop",
            message: { role: "assistant", content: "ok" },
          }],
          usage: {
            prompt_tokens: 3,
            completion_tokens: 1,
            total_tokens: 4,
            cost: 0.0002,
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    handle = installCurlOpenRouterTransport({
      apiKey: "placeholder",
      baseURL: "http://127.0.0.1:9/api/v1",
      fetchImpl,
    });

    const { text } = await generateText({
      model: "openai/gpt-4o-mini",
      prompt: "Say ok",
      maxRetries: 0,
    });

    expect(text).toBe("ok");
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe("http://127.0.0.1:9/api/v1/chat/completions");
    expect(seen[0].auth).toBe("Bearer placeholder");
    expect(seen[0].body.model).toBe("openai/gpt-4o-mini");
    expect(seen[0].body.provider).toEqual({
      only: ["openai"],
      allow_fallbacks: false,
    });
    expect(handle.servedModels()).toEqual({ "openai/gpt-4o-mini": 1 });
    expect(handle.reportedCostUsd()).toBeCloseTo(0.0002);
    expect(handle.replyCounts()).toEqual({ replies: 1, normalized: 0 });
    expect(handle.proxyReissues()).toBe(0);
  });

  it("reissues a proxy tunnel 429 and gives up after the budget", async () => {
    let calls = 0;
    const waits: number[] = [];
    const fetchImpl: typeof fetch = () => {
      calls += 1;
      return Promise.reject(
        new TypeError(
          "curl transport failed (exit 7): curl: (7) CONNECT tunnel failed, response 429",
        ),
      );
    };
    handle = installCurlOpenRouterTransport({
      apiKey: "placeholder",
      baseURL: "http://127.0.0.1:9/api/v1",
      fetchImpl,
      maxProxyReissues: 2,
      proxyReissueDelayMs: 7,
      sleep: (ms) => {
        waits.push(ms);
        return Promise.resolve();
      },
    });

    await expect(
      generateText({
        model: "openai/gpt-4o-mini",
        prompt: "Say ok",
        maxRetries: 0,
      }),
    ).rejects.toThrow();
    expect(calls).toBe(3);
    expect(waits).toEqual([7, 7]);
    expect(handle.proxyReissues()).toBe(2);
  });
});

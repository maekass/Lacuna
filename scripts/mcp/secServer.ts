/**
 * Stdio MCP server for the three SEC candidate tools.
 * None of them write src/data/dataset.verified.json.
 *
 *   npm run mcp:sec
 */
import readline from "node:readline";
import { pathToFileURL } from "node:url";
import { callSecMcpTool, SEC_MCP_TOOLS } from "@/lib/ingestion/secMcpTools";

interface RpcRequest {
  jsonrpc?: string;
  id?: number | string;
  method?: string;
  params?: { name?: string; arguments?: unknown };
}

const SERVER_INFO = { name: "lacuna-sec", version: "1.0.0" };

export async function handleSecMcpMessage(
  message: RpcRequest,
): Promise<Record<string, unknown> | undefined> {
  if (!message.method || message.id === undefined) return undefined;
  if (message.method === "initialize") {
    return {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO,
    };
  }
  if (message.method === "tools/list") return { tools: SEC_MCP_TOOLS };
  if (message.method === "tools/call") {
    const result = await callSecMcpTool(
      message.params?.name ?? "",
      message.params?.arguments ?? {},
    );
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  }
  throw new Error(`Unsupported MCP method ${message.method}`);
}

async function main(): Promise<void> {
  const lines = readline.createInterface({ input: process.stdin });
  for await (const line of lines) {
    if (!line.trim()) continue;
    const message = JSON.parse(line) as RpcRequest;
    try {
      const result = await handleSecMcpMessage(message);
      if (result === undefined || message.id === undefined) continue;
      process.stdout.write(`${
        JSON.stringify({
          jsonrpc: "2.0",
          id: message.id,
          result,
        })
      }\n`);
    } catch (error) {
      if (message.id === undefined) continue;
      process.stdout.write(`${
        JSON.stringify({
          jsonrpc: "2.0",
          id: message.id,
          error: {
            code: -32000,
            message: error instanceof Error ? error.message : "MCP tool failed",
          },
        })
      }\n`);
    }
  }
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "MCP server failed");
    process.exit(1);
  });
}

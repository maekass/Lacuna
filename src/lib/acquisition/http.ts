/** Bounded HTTP used by the provider adapter and official-source fetcher. */

import { lookup } from "node:dns/promises";
import { AcquisitionError } from "./errors";
import { isPrivateAddress, MAX_RESPONSE_BYTES } from "./security";

export interface HttpRequest {
  url: string;
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs: number;
  maxBytes?: number;
  signal?: AbortSignal;
}

export interface HttpResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export type Transport = (request: HttpRequest) => Promise<HttpResponse>;

export type Resolver = (host: string) => Promise<string[]>;

const systemResolver: Resolver = async (host) =>
  (await lookup(host, { all: true })).map((entry) => entry.address);

async function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  try {
    return await Promise.race([work, expired]);
  } finally {
    clearTimeout(timer);
  }
}

/** Refuse hosts that resolve to private or reserved addresses. */
export async function assertPublicHost(
  host: string,
  resolve: Resolver = systemResolver,
): Promise<void> {
  let addresses: string[];
  try {
    addresses = await withTimeout(resolve(host), 10_000);
  } catch {
    throw new AcquisitionError("provider_failure", "Host lookup failed", true);
  }
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new AcquisitionError(
      "unsafe_url",
      "Host resolves to a non-public address",
    );
  }
}

async function readBody(
  request: HttpRequest,
  signal: AbortSignal,
): Promise<HttpResponse> {
  const maxBytes = request.maxBytes ?? MAX_RESPONSE_BYTES;
  const response = await fetch(request.url, {
    method: request.method ?? "GET",
    headers: request.headers,
    body: request.body,
    redirect: "manual",
    signal,
  });
  const headers: Record<string, string> = {};
  response.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });
  const declared = Number(headers["content-length"] ?? "0");
  if (declared > maxBytes) {
    await response.body?.cancel();
    throw new AcquisitionError(
      "response_too_large",
      "Response exceeds the size limit",
    );
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  if (response.body) {
    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new AcquisitionError(
          "response_too_large",
          "Response exceeds the size limit",
        );
      }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return {
    status: response.status,
    headers,
    body: new TextDecoder().decode(bytes),
  };
}

/** Enforce the request deadline and size limit on any transport. */
export function withDeadline(transport: Transport): Transport {
  return async (request) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new AcquisitionError("timeout", "Request timed out")),
        request.timeoutMs,
      );
    });
    try {
      const response = await Promise.race([transport(request), deadline]);
      if (response.body.length > (request.maxBytes ?? MAX_RESPONSE_BYTES)) {
        throw new AcquisitionError(
          "response_too_large",
          "Response exceeds the size limit",
        );
      }
      return response;
    } finally {
      clearTimeout(timer);
    }
  };
}

/** Network transport that never follows redirects and enforces timeouts. */
export const fetchTransport: Transport = async (request) => {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (request.signal?.aborted) controller.abort();
  request.signal?.addEventListener("abort", onAbort, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new AcquisitionError("timeout", "Request timed out"));
    }, request.timeoutMs);
  });
  try {
    return await Promise.race([readBody(request, controller.signal), timeout]);
  } catch (error) {
    if (error instanceof AcquisitionError) throw error;
    if (request.signal?.aborted) {
      throw new AcquisitionError("kill_switch", "Request was cancelled");
    }
    throw new AcquisitionError(
      "provider_failure",
      "Network request failed",
      true,
    );
  } finally {
    clearTimeout(timer);
    request.signal?.removeEventListener("abort", onAbort);
  }
};

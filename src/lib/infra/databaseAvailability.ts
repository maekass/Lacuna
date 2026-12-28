import { hostFromDatabaseUrl } from "@/lib/data/pgSslPolicy";

const UNREACHABLE_CODES = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "08001",
  "08006",
  "57P03",
  "53300",
]);

const UNREACHABLE_MESSAGE =
  /\b(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH)\b|timeout exceeded when trying to connect|Connection terminated/i;

/** True when an error means Postgres could not be reached. */
export function isDatabaseUnreachable(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as Error & { code?: unknown }).code;
  if (typeof code === "string" && UNREACHABLE_CODES.has(code)) return true;
  if (error instanceof AggregateError) {
    return error.errors.some((inner) => isDatabaseUnreachable(inner));
  }
  return UNREACHABLE_MESSAGE.test(error.message);
}

/**
 * True when a connection string still holds a documentation placeholder host,
 * such as `ep-....neon.tech` or `<host>`.
 */
export function isPlaceholderDatabaseUrl(connectionString: string): boolean {
  const value = connectionString.trim();
  if (!value) return false;
  if (/<[^>]+>|\[(?:host|password|user)\]/i.test(value)) return true;
  const host = hostFromDatabaseUrl(value);
  if (!host) return false;
  return host.includes("..") || /(^|[.-])x{3,}([.-]|$)/i.test(host) ||
    host === "host" || host.endsWith(".example.com");
}

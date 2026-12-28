import type { ReadinessPayload } from "@/lib/infra/healthCheck";

type ReadinessBody = Partial<Pick<ReadinessPayload, "ok" | "checks">>;

/**
 * Short reason for a failed `/api/health/ready` response, or null when ready.
 * Names the failing check without echoing its raw error text.
 */
export function readinessFailure(
  status: number,
  body: ReadinessBody | null,
): string | null {
  if (status >= 200 && status < 300 && body?.ok === true) return null;
  const failed: string[] = [];
  const checks = body?.checks;
  if (checks?.dataset && !checks.dataset.ok) failed.push("dataset");
  if (checks?.database && !checks.database.ok) failed.push("database");
  if (checks?.variantStore && !checks.variantStore.ok) {
    failed.push("variant store");
  }
  return failed.length > 0
    ? `Not ready: ${failed.join(", ")} check failed`
    : `Not ready: HTTP ${status}`;
}

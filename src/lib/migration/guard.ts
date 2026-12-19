/**
 * Shared access boundaries for Migration Advisor endpoints: connected project requirement
 * and per-user rate limit. Workspace context is NOT set here:
 * if `enterWorkspace` is called in a helper async function, the context does not return
 * to the caller; each route handler must call it in its own body.
 */
import { consume, rateLimitedResponse } from "../rate-limit";
import { isTargetConnected } from "../target";
import { guardTarget } from "../target-guard";

export const MIGRATION_ANALYSIS_LIMIT = { limit: 30, windowMs: 60_000 };
export const MIGRATION_BENCHMARK_LIMIT = { limit: 5, windowMs: 10 * 60_000 };

function limited(key: string, policy: { limit: number; windowMs: number }): Response | null {
  const budget = consume(key, policy);
  return budget.allowed ? null : rateLimitedResponse(budget.retryAfterSeconds);
}

/**
 * Scanning is expensive (synchronous child process): limited per user. If a logged-in
 * user has not connected a project, `targetRoot()` falls back to the server's own directory;
 * therefore analysis is rejected.
 */
export function guardMigrationAnalysis(userId: number | null): Response | null {
  const rate = limited(`migration:analysis:${userId ?? "local"}`, MIGRATION_ANALYSIS_LIMIT);
  if (rate) return rate;
  if (userId !== null && !isTargetConnected()) {
    return Response.json(
      { error: "Connect a project before running Migration Advisor." },
      { status: 409, headers: { "cache-control": "no-store" } },
    );
  }
  return guardTarget();
}

export function guardMigrationBenchmark(userId: number | null): Response | null {
  return limited(`migration:benchmark:${userId ?? "local"}`, MIGRATION_BENCHMARK_LIMIT);
}

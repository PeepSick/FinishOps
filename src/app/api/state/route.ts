import { guardTarget } from "@/lib/target-guard";
import { emptySnapshot } from "@/lib/snapshot";
import { NextResponse } from "next/server";
import { ensureProject, findProject } from "@/lib/ensure";
import { buildSnapshot } from "@/lib/snapshot";
import type { Snapshot } from "@/lib/types";
import { currentUserId, enterWorkspace } from "@/lib/workspace";
import { requireWorkspaceUserId } from "@/lib/workspace-context";

export const dynamic = "force-dynamic";

// Snapshot cache is kept per user. A single global cache would serve one
// user's dashboard to another (per-user workspace).
interface StateCacheEntry {
  snapshot: Snapshot;
  at: number;
  projectId: number;
  auditedAt: number;
}

// The cache is per user, but the scan worker is a separate process. An
// in-process invalidation cannot reach this map, so each hit is reconciled
// against the project row (id + auditedAt): a completed scan or a re-seeded
// project changes one of them and forces a fresh snapshot immediately.
const cache = new Map<string, StateCacheEntry>();
const CACHE_TTL_MS = 30_000; // 30 seconds (was 5s — too aggressive)

function cacheKey(userId: number | null): string {
  return userId === null ? "legacy" : `u${userId}`;
}

export async function GET() {
  const userId = await requireWorkspaceUserId();
  // Set context inside the handler: enterWorkspace in requireWorkspaceUserId does
  // not carry over to the rest of the handler (after headers() await).
  enterWorkspace(userId);
  const unavailable = guardTarget({ allowUnconnected: true });
  if (unavailable) {
    // Keep the dashboard from crashing and let the user reconnect: error + empty view.
    return NextResponse.json(
      { ...(await unavailable.json()), snapshot: emptySnapshot() },
      { status: unavailable.status, headers: { "cache-control": "no-store" } },
    );
  }
  const key = cacheKey(userId);

  const project = (await findProject()) ?? (await ensureProject());
  const auditedAt = project.auditedAt ? new Date(project.auditedAt).getTime() : 0;
  const now = Date.now();
  const hit = cache.get(key);
  if (
    hit &&
    now - hit.at < CACHE_TTL_MS &&
    hit.projectId === project.id &&
    hit.auditedAt === auditedAt
  ) {
    return NextResponse.json(hit.snapshot);
  }

  const snapshot = await buildSnapshot(project.id);
  cache.set(key, { snapshot, at: now, projectId: project.id, auditedAt });
  return NextResponse.json(snapshot);
}

/** Invalidates the calling user's cache (all caches when no argument is given). */
export function invalidateStateCache(userId: number | null | undefined = currentUserId()) {
  if (userId === undefined) {
    cache.clear();
    return;
  }
  cache.delete(cacheKey(userId));
}

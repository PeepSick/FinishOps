import { consume, JOB_CREATE_LIMIT, jobCreateKey, rateLimitedResponse } from "@/lib/rate-limit";
import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ensureProject, reconcileTasks, syncFindings } from "@/lib/ensure";
import { buildAuditLog } from "@/lib/ops";
import { scanRepository } from "@/lib/scanner";
import { buildSnapshot } from "@/lib/snapshot";
import { createJob } from "@/lib/jobs/store";
import { invalidateStateCache } from "@/app/api/state/route";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const url = new URL(req.url);
  const sync = url.searchParams.get("sync") === "true";

  // Per-user workspace: the job owner is the session making the request.
  // Context is set inside the handler (enterWith in requireWorkspaceUserId does not
  // carry over to the rest of the handler after Next's headers() await).
  const userId = await requireWorkspaceUserId();
  enterWorkspace(userId);
  const unavailable = guardTarget();
  if (unavailable) return unavailable;

  if (sync) {
    const project = await ensureProject();
    const scan = await scanRepository();
    await syncFindings(project.id, scan.findings);
    await reconcileTasks(project.id, scan.findings);
    await db.update(projects).set({ auditedAt: new Date() }).where(eq(projects.id, project.id));
    invalidateStateCache();
    const snapshot = await buildSnapshot(project.id);
    return NextResponse.json({
      log: buildAuditLog(project.repo, snapshot.items, scan.fileCount),
      snapshot,
    });
  }

  // Same budget as POST /api/jobs; otherwise the limit could be bypassed via this endpoint.
  const rate = consume(jobCreateKey(userId), JOB_CREATE_LIMIT);
  if (!rate.allowed) return rateLimitedResponse(rate.retryAfterSeconds);

  const jobId = await createJob("scan");
  return NextResponse.json(
    { jobId, status: "pending", message: "Scan job queued. Poll GET /api/jobs/:id for progress." },
    { status: 202 },
  );
}

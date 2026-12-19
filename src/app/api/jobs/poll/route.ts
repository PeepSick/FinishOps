import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { getJob } from "@/lib/jobs/store";
import { ensureProject } from "@/lib/ensure";
import { buildSnapshot } from "@/lib/snapshot";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

type QueryBody = { jobId?: number };

export async function POST(req: Request) {
  enterWorkspace(await requireWorkspaceUserId());
  let body: QueryBody = {};
  try {
    body = (await req.json()) as QueryBody;
  } catch {
    /* optional */
  }

  if (!body.jobId) {
    return NextResponse.json({ error: "jobId is required" }, { status: 400 });
  }

  const job = await getJob(body.jobId);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  if (job.status !== "completed") {
    return NextResponse.json({
      status: job.status,
      logs: job.logs,
      error: job.error,
    });
  }

  // Job completed — build fresh snapshot from current DB state
  const unavailable = guardTarget({ allowUnconnected: true });
  if (unavailable) return unavailable;
  const project = await ensureProject();
  const snapshot = await buildSnapshot(project.id);

  return NextResponse.json({
    status: "completed",
    logs: job.logs,
    output: job.output,
    snapshot,
  });
}

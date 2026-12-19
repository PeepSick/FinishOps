import { NextResponse } from "next/server";
import { createJob } from "@/lib/jobs/store";
import { readJsonBody, migrationErrorResponse } from "@/lib/migration/http";
import { guardMigrationBenchmark } from "@/lib/migration/guard";
import { redactMigrationText } from "@/lib/migration/intelligence";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";
import type { BenchmarkApprovalResponse } from "@/lib/migration/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await readJsonBody(req);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: 400 });
  if (!body.body || typeof body.body !== "object" || Array.isArray(body.body)) {
    return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }
  const input = body.body as Record<string, unknown>;
  const targetTechnology = typeof input.targetTechnology === "string" && input.targetTechnology.trim()
    ? input.targetTechnology.trim().slice(0, 120)
    : null;
  const userId = await requireWorkspaceUserId();
  enterWorkspace(userId);

  if (input.approve !== true) {
    const rejected: BenchmarkApprovalResponse & { error: string } = {
      approved: false,
      jobId: null,
      status: "rejected",
      approvalStatus: "declined",
      targetTechnology,
      message: "Explicit approval is required before any benchmark job can be queued.",
      error: "Benchmark execution requires explicit approval (approve: true)",
    };
    return NextResponse.json(rejected, { status: 400 });
  }

  const denied = guardMigrationBenchmark(userId);
  if (denied) return denied;

  try {
    // Reuses the existing safe benchmark job handler. Input is intentionally
    // ignored by that handler: only the server's fixed bench script runs; no
    // repository-supplied command/script is ever executed.
    const jobId = await createJob("benchmark", {}, userId);
    const accepted: BenchmarkApprovalResponse = {
      approved: true,
      jobId,
      status: "pending",
      approvalStatus: "approved",
      targetTechnology,
      message: "Approved benchmark job queued on the existing safe runner. That runner measures the FinishOps host application itself (fixed bench/run.ts), NOT the connected repository or target technology; its output is host baseline only, never a connected-repo measurement or migration comparison. Poll GET /api/jobs/:id for job status. Migration Advisor itself executed nothing.",
    };
    return NextResponse.json(accepted, { status: 202 });
  } catch (error) {
    console.error("[migration] benchmark approval failed:", redactMigrationText(error instanceof Error ? error.message : String(error)));
    return NextResponse.json(migrationErrorResponse(error), { status: 500 });
  }
}

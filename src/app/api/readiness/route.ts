import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { ensureProject } from "@/lib/ensure";
import { buildSnapshot } from "@/lib/snapshot";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

/** GET /readiness — Production Readiness Score (0–100). */
export async function GET() {
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget({ allowUnconnected: true });
  if (unavailable) return unavailable;
  const project = await ensureProject();
  const snapshot = await buildSnapshot(project.id);
  return NextResponse.json({
    overall: snapshot.scores.overall,
    categories: snapshot.scores.categories,
    dod: snapshot.dod,
    releaseReady: snapshot.ready,
  });
}

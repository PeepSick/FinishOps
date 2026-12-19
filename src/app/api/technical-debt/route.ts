import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { ensureProject } from "@/lib/ensure";
import { buildSnapshot } from "@/lib/snapshot";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

/** GET /technical-debt — sprint-based debt series + open debt. */
export async function GET() {
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget({ allowUnconnected: true });
  if (unavailable) return unavailable;
  const project = await ensureProject();
  const snapshot = await buildSnapshot(project.id);
  return NextResponse.json({
    series: snapshot.debt.records,
    openDebt: snapshot.debt.open,
    trend:
      snapshot.debt.records.length >= 2
        ? snapshot.debt.records[snapshot.debt.records.length - 2].value -
          snapshot.debt.open
        : 0,
  });
}

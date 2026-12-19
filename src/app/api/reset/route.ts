import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { resetAll } from "@/lib/ensure";
import { buildSnapshot } from "@/lib/snapshot";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

/** POST /reset — resets local workspace state. */
export async function POST() {
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget({ allowUnconnected: true });
  if (unavailable) return unavailable;
  const project = await resetAll();
  const snapshot = await buildSnapshot(project.id);
  return NextResponse.json({ snapshot });
}

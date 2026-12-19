import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { diagnoseShip } from "@/lib/ship-doctor";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET() {
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget();
  if (unavailable) return unavailable;
  const diagnosis = await diagnoseShip();
  return NextResponse.json(diagnosis);
}

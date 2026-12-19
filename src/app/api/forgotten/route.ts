import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { scanForgottenWork } from "@/lib/forgotten";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET() {
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget();
  if (unavailable) return unavailable;
  const forgotten = await scanForgottenWork();
  return NextResponse.json(forgotten);
}

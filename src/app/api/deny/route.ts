import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { ensureProject } from "@/lib/ensure";
import { DENIAL_QUOTES } from "@/lib/ops";
import { buildSnapshot } from "@/lib/snapshot";
import { db } from "@/db";
import { denials } from "@/db/schema";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

interface Body {
  request?: string;
}

/** POST /deny — Builder request simulator. FinishOps always denies. */
export async function POST(req: Request) {
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget({ allowUnconnected: true });
  if (unavailable) return unavailable;
  const project = await ensureProject();
  let body: Body = {};
  try {
    body = (await req.json()) as Body;
  } catch {
    /* optional */
  }

  const request = (body.request ?? "").trim() || "Let's add one more module.";

  const snapshot = await buildSnapshot(project.id);
  const quote = DENIAL_QUOTES[snapshot.denials.length % DENIAL_QUOTES.length];

  const [denial] = await db
    .insert(denials)
    .values({ projectId: project.id, request, quote })
    .returning();

  return NextResponse.json({
    denied: true,
    denial: { ...denial, createdAt: denial.createdAt.toISOString() },
    snapshot: await buildSnapshot(project.id),
  });
}

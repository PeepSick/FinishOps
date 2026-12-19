import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { securityFindings } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { enterWorkspace } from "@/lib/workspace";
import { ensureProject } from "@/lib/ensure";
import { findingRowToFinding } from "@/lib/security/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Session required" }, { status: 401 });
  enterWorkspace(session.id);

  try {
    const body = (await request.json()) as { findingId?: string; reason?: string };

    if (!body.findingId) {
      return NextResponse.json({ error: "findingId is required" }, { status: 400 });
    }

    const reason = body.reason?.trim();
    if (!reason) {
      return NextResponse.json(
        { error: "reason is required to accept risk on a finding" },
        { status: 400 },
      );
    }

    const unavailable = guardTarget({ allowUnconnected: true });
    if (unavailable) return unavailable;
    const project = await ensureProject();

    const [updated] = await db
      .update(securityFindings)
      .set({
        status: "accepted_risk",
        resolvedBy: session.username,
        resolvedAt: new Date(),
        resolutionReason: reason,
      })
      .where(
        and(
          eq(securityFindings.projectId, project.id),
          eq(securityFindings.findingId, body.findingId),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Finding not found" }, { status: 404 });
    }

    return NextResponse.json({
      finding: findingRowToFinding(updated),
      status: "accepted_risk",
      reason,
      message: "Finding accepted as risk",
    });
  } catch (error) {
    console.error("[security] /api/security/accept-risk error:", error);
    return NextResponse.json({ error: "Accept risk failed" }, { status: 500 });
  }
}

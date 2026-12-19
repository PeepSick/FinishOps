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

    const unavailable = guardTarget({ allowUnconnected: true });
    if (unavailable) return unavailable;
    const project = await ensureProject();

    const [updated] = await db
      .update(securityFindings)
      .set({
        status: "resolved",
        resolvedBy: session.username,
        resolvedAt: new Date(),
        resolutionReason: body.reason?.trim() || null,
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
      status: "resolved",
      message: "Finding marked as resolved",
    });
  } catch (error) {
    console.error("[security] /api/security/resolve error:", error);
    return NextResponse.json({ error: "Resolve failed" }, { status: 500 });
  }
}

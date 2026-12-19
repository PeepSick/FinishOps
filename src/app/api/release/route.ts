import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { debtRecords, denials, projects, releases } from "@/db/schema";
import { ensureProject } from "@/lib/ensure";
import { buildRelease, DENIAL_QUOTES } from "@/lib/ops";
import { writeReleaseArtifacts } from "@/lib/finishers";
import { buildSnapshot } from "@/lib/snapshot";
import { isReleaseBlocked, getBlockingFindings } from "@/lib/security/readiness-score";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

/** GET /release — lock status or latest release. */
export async function GET() {
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget({ allowUnconnected: true });
  if (unavailable) return unavailable;
  const project = await ensureProject();
  const snapshot = await buildSnapshot(project.id);
  return NextResponse.json({
    locked: !snapshot.ready,
    dod: snapshot.dod,
    release: snapshot.releases[0] ?? null,
  });
}

/** POST /release — rejects when Definition of Done is not complete. */
export async function POST() {
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget();
  if (unavailable) return unavailable;
  const project = await ensureProject();
  const snapshot = await buildSnapshot(project.id);

  if (!snapshot.ready) {
    const openCount = snapshot.tasks.filter((t) => t.status !== "done").length;
    const securityFindings = snapshot.security?.findings ?? [];
    const securityBlocked = isReleaseBlocked(securityFindings);
    const blockingFindings = securityBlocked ? getBlockingFindings(securityFindings) : [];

    const quote = securityBlocked
      ? "There are unresolved critical security findings. The release cannot pass the DoD gate."
      : "No new release. No new features. Definition of Done first.";

    await db.insert(denials).values({
      projectId: project.id,
      request: securityBlocked
        ? `POST /release — ${blockingFindings.filter((f) => f.severity === "critical").length} unresolved critical security findings`
        : `POST /release — early release attempt (${openCount} open tasks)`,
      quote,
    });
    return NextResponse.json(
      {
        denied: true,
        quote,
        openTasks: openCount,
        securityBlocked,
        blockingFindings: blockingFindings.map((f) => ({
          id: f.id,
          title: f.title,
          severity: f.severity,
          file: f.location.file,
        })),
        snapshot: await buildSnapshot(project.id),
      },
      { status: 403 },
    );
  }

  const doneTasks = snapshot.tasks.filter((t) => t.status === "done");
  const rel = buildRelease(project, doneTasks, snapshot.releases.length);
  const now = new Date();
  await writeReleaseArtifacts(rel);

  const [created] = await db
    .insert(releases)
    .values({
      projectId: project.id,
      version: rel.version,
      tag: rel.tag,
      headline: rel.headline,
      notes: rel.notes,
      changelog: rel.changelog,
      createdAt: now,
    })
    .returning();

  await db
    .update(projects)
    .set({ shippedAt: now })
    .where(eq(projects.id, project.id));

  const lastSprint =
    snapshot.debt.records.length > 0
      ? Math.max(...snapshot.debt.records.map((r) => r.sprint))
      : 17;

  await db.insert(debtRecords).values({
    projectId: project.id,
    sprint: lastSprint + 1,
    value: snapshot.debt.open,
  });

  const fresh = await buildSnapshot(project.id);

  return NextResponse.json({
    denied: false,
    release: { ...created, createdAt: created.createdAt.toISOString() },
    snapshot: fresh,
  });
}

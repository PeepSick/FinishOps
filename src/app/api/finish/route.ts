import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditItems, projects, tasks } from "@/db/schema";
import { ensureProject, reconcileTasks, syncFindings } from "@/lib/ensure";
import { applyFinish } from "@/lib/finishers";
import { buildSnapshot } from "@/lib/snapshot";
import { scanRepository } from "@/lib/scanner";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

type Body = { taskId?: number };

export async function POST(req: Request) {
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget();
  if (unavailable) return unavailable;
  const project = await ensureProject();
  let body: Body = {};
  try { body = await req.json() as Body; } catch { /* optional body */ }

  const queued = await db.select().from(tasks)
    .where(and(eq(tasks.projectId, project.id), eq(tasks.status, "queued")))
    .orderBy(asc(tasks.order));
  const task = body.taskId ? queued.find((item) => item.id === body.taskId) : queued[0];

  if (!task) {
    return NextResponse.json({ finished: null, message: "Finish Queue is empty. Project completed.", snapshot: await buildSnapshot(project.id) });
  }

  const changedFiles = await applyFinish(task);
  const scan = await scanRepository();
  await syncFindings(project.id, scan.findings);
  await reconcileTasks(project.id, scan.findings);

  await db.update(tasks).set({ status: "done", doneAt: new Date() }).where(eq(tasks.id, task.id));
  await db.update(projects).set({ openDebt: sql`GREATEST(${projects.openDebt} - ${task.debt}, 0)` }).where(eq(projects.id, project.id));

  const snapshot = await buildSnapshot(project.id);
  return NextResponse.json({
    finished: { ...task, status: "done", doneAt: new Date().toISOString(), changedFiles },
    snapshot,
  });
}

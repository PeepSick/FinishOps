import { targetRoot, adoptLegacyTargetFile, isTargetConnected } from "./target";
import { promises as fs } from "node:fs";
import path from "node:path";
import { db } from "@/db";
import {
  auditItems,
  debtRecords,
  denials,
  projects,
  releases,
  securityFindings,
  securityReviewerRuns,
  securityReviews,
  securityVerifications,
  tasks,
  verificationRuns,
} from "@/db/schema";
import { eq, inArray, isNull } from "drizzle-orm";
import { DENIAL_QUOTES, PRIORITY_ORDER, statusFor, TASK_SPECS } from "./ops";
import { scanRepository } from "./scanner";
import type { AuditFinding } from "./scan-types";
import { requireWorkspaceUserId } from "./workspace-context";

/** An account with no connected project has no directory to read (the server itself is not read). */
function hasReadableTarget(userId: number | null): boolean {
  return userId === null || isTargetConnected();
}

async function projectIdentity(userId: number | null) {
  // OUTSIDE try: if a missing directory were treated as "no package.json", the identity
  // would look changed and project records would be deleted.
  const root = hasReadableTarget(userId) ? targetRoot() : null;
  let packageName = "workspace";
  try {
    if (!root) throw new Error("unconnected");
    const packageJson = JSON.parse(
      await fs.readFile(path.join(root, "package.json"), "utf8"),
    ) as { name?: string };
    packageName = packageJson.name?.replace(/[^a-zA-Z0-9-_]/g, "-") || packageName;
  } catch {
    // A repository without package.json can still be audited.
  }
  const name = process.env.PROJECT_NAME || packageName;
  const repo = process.env.REPOSITORY_URL || `local/${packageName}`;
  return { slug: packageName, name, repo, tagline: "Repository completion workspace" };
}

export async function syncFindings(projectId: number, findings: AuditFinding[]) {
  const existingRows = await db
    .select()
    .from(auditItems)
    .where(eq(auditItems.projectId, projectId));
  const existingMap = new Map(existingRows.map((r) => [r.key, r]));

  const toInsert: typeof auditItems.$inferInsert[] = [];
  const toUpdate: { id: number; finding: AuditFinding }[] = [];

  for (const finding of findings) {
    const existing = existingMap.get(finding.key);
    if (existing) {
      toUpdate.push({ id: existing.id, finding });
    } else {
      toInsert.push({
        projectId,
        key: finding.key,
        label: finding.label,
        category: finding.category,
        completeness: finding.completeness,
        status: statusFor(finding.completeness),
        detail: finding.detail,
      });
    }
  }

  if (toInsert.length) {
    await db.insert(auditItems).values(toInsert);
  }
  for (const { id, finding } of toUpdate) {
    await db
      .update(auditItems)
      .set({
        label: finding.label,
        category: finding.category,
        completeness: finding.completeness,
        status: statusFor(finding.completeness),
        detail: finding.detail,
      })
      .where(eq(auditItems.id, id));
  }
}

export async function reconcileTasks(projectId: number, findings: AuditFinding[]) {
  const byKey = new Map(findings.map((finding) => [finding.key, finding.completeness]));
  const projectTasks = await db.select().from(tasks).where(eq(tasks.projectId, projectId));
  let openDebt = 0;

  for (const task of projectTasks) {
    const closes = (task.targets || task.auditKey).split(",").map((key) => key.trim()).filter(Boolean);
    const complete = closes.every((key) => (byKey.get(key) ?? 0) >= 100);
    if (complete && task.status !== "done") {
      await db.update(tasks).set({ status: "done", doneAt: new Date() }).where(eq(tasks.id, task.id));
    } else if (!complete && task.status === "done") {
      await db.update(tasks).set({ status: "queued", doneAt: null }).where(eq(tasks.id, task.id));
    }
    if (!complete) openDebt += task.debt;
  }

  await db.update(projects).set({ openDebt }).where(eq(projects.id, projectId));
}

/** Deletes all records linked to a project (FKs are not CASCADE). */
async function deleteProjectData(projectIds: number[]) {
  if (!projectIds.length) return;
  const reviewIds = (
    await db
      .select({ reviewId: securityReviews.reviewId })
      .from(securityReviews)
      .where(inArray(securityReviews.projectId, projectIds))
  ).map((row) => row.reviewId);
  if (reviewIds.length) {
    await db.delete(securityReviewerRuns).where(inArray(securityReviewerRuns.reviewId, reviewIds));
  }
  await db.delete(securityFindings).where(inArray(securityFindings.projectId, projectIds));
  await db.delete(securityReviews).where(inArray(securityReviews.projectId, projectIds));
  await db.delete(securityVerifications).where(inArray(securityVerifications.projectId, projectIds));
  await db.delete(verificationRuns).where(inArray(verificationRuns.projectId, projectIds));
  await db.delete(denials).where(inArray(denials.projectId, projectIds));
  await db.delete(releases).where(inArray(releases.projectId, projectIds));
  await db.delete(debtRecords).where(inArray(debtRecords.projectId, projectIds));
  await db.delete(tasks).where(inArray(tasks.projectId, projectIds));
  await db.delete(auditItems).where(inArray(auditItems.projectId, projectIds));
  await db.delete(projects).where(inArray(projects.id, projectIds));
}

async function seedProject(
  identity: Awaited<ReturnType<typeof projectIdentity>>,
  userId: number | null,
) {
  const scan = hasReadableTarget(userId) ? await scanRepository() : { findings: [] as AuditFinding[] };
  const byKey = new Map(scan.findings.map((finding) => [finding.key, finding]));
  const initialOpenDebt = TASK_SPECS.reduce(
    (sum, task) => sum + (task.closes.every((key) => (byKey.get(key)?.completeness ?? 0) >= 100) ? 0 : task.debt),
    0,
  );
  const [project] = await db.insert(projects).values({
    ...identity,
    userId,
    openDebt: initialOpenDebt,
    auditedAt: new Date(),
  }).returning();

  await syncFindings(project.id, scan.findings);
  const ordered = [...TASK_SPECS].sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || b.debt - a.debt,
  );

  await db.insert(tasks).values(ordered.map((task, order) => ({
    projectId: project.id,
    title: task.title,
    priority: task.priority,
    category: byKey.get(task.closes[0])?.category ?? "release",
    auditKey: task.closes[0],
    targets: task.closes.join(","),
    debt: task.debt,
    status: task.closes.every((key) => (byKey.get(key)?.completeness ?? 0) >= 100) ? "done" : "queued",
    doneAt: task.closes.every((key) => (byKey.get(key)?.completeness ?? 0) >= 100) ? new Date() : null,
    order,
  })));

  await db.insert(debtRecords).values([
    { projectId: project.id, sprint: 14, value: 18 },
    { projectId: project.id, sprint: 15, value: 14 },
    { projectId: project.id, sprint: 16, value: 11 },
    { projectId: project.id, sprint: 17, value: 6 },
  ]);

  await db.insert(denials).values([
    { projectId: project.id, request: "Let's add one more module.", quote: DENIAL_QUOTES[0] },
    { projectId: project.id, request: "We'll do the tests later.", quote: DENIAL_QUOTES[1] },
  ]);

  return project;
}

/**
 * Transfers the legacy single-tenant record (user_id NULL) to the first user.
 *
 * So that the existing workspace is not lost on migration to the hosted version,
 * it runs only when "there is a single orphaned project and no other user has
 * created a project yet". Otherwise everyone starts with their own empty workspace.
 */
async function claimLegacyWorkspace(userId: number) {
  const legacy = await db.select().from(projects).where(isNull(projects.userId));
  if (legacy.length !== 1) return null;

  const owned = await db.select({ id: projects.id }).from(projects).limit(2);
  const ownedByUsers = owned.filter((row) => !legacy.some((l) => l.id === row.id));
  if (ownedByUsers.length > 0) return null;

  const [claimed] = await db
    .update(projects)
    .set({ userId })
    .where(eq(projects.id, legacy[0].id))
    .returning();
  adoptLegacyTargetFile(userId);
  return claimed ?? null;
}

async function projectsFor(userId: number | null) {
  return db
    .select()
    .from(projects)
    .where(userId === null ? isNull(projects.userId) : eq(projects.userId, userId))
    .limit(1);
}

export async function ensureProject() {
  const userId = await requireWorkspaceUserId();

  let existing = await projectsFor(userId);
  if (!existing[0] && userId !== null) {
    // Adopt the legacy single-tenant record if present; the target file is moved along with it.
    const adopted = await claimLegacyWorkspace(userId);
    if (adopted) return adopted;
  }

  // Identity is read after the target is connected (env/file may have changed).
  const identity = await projectIdentity(userId);
  if (!existing[0]) return seedProject(identity, userId);

  // Migrate any previous seed identity so only the current workspace remains.
  if (existing[0].slug !== identity.slug || existing[0].repo !== identity.repo) {
    await deleteProjectData([existing[0].id]);
    return seedProject(identity, userId);
  }

  return existing[0];
}

export async function resetAll() {
  const userId = await requireWorkspaceUserId();
  const rows = await db
    .select({ id: projects.id })
    .from(projects)
    .where(userId === null ? isNull(projects.userId) : eq(projects.userId, userId));
  await deleteProjectData(rows.map((row) => row.id));
  return ensureProject();
}

/**
 * The session owner's project (without creating it). Used only where reading is
 * enough; `ensureProject` performs seed/migrate.
 */
export async function findProject() {
  const userId = await requireWorkspaceUserId();
  const rows = userId === null
    ? await db.select().from(projects).where(isNull(projects.userId)).limit(1)
    : await db.select().from(projects).where(eq(projects.userId, userId)).limit(1);
  return rows[0] ?? null;
}

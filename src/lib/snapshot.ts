import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditItems, debtRecords, denials, projects, releases, tasks } from "@/db/schema";
import { computeDod, computeScores } from "./ops";
import { scanRepository } from "./scanner";
import { isTargetConnected } from "./target";
import { loadLatestSecurityState, loadProjectReviews } from "./security/store";
import { computeSecurityReadiness } from "./security/readiness-score";
import { listReviewerStatus } from "./reviewers/registry";
import { loadLatestVerificationRun } from "./verification-store";
import { isVerificationEngineConfigured } from "./verification-client";
import type { Snapshot } from "./types";

/**
 * Returned before any project is connected: all metrics zero, no scan performed.
 * The dashboard uses `connected: false` to show a "connect a project" prompt.
 */
export function emptySnapshot(): Snapshot {
  const scores = computeScores([]);
  const dod = computeDod([]);
  return {
    connected: false,
    scan: { root: "", fileCount: 0, files: [] },
    project: {
      id: 0,
      name: "",
      repo: "",
      tagline: null,
      openDebt: 0,
      auditedAt: null,
      shippedAt: null,
    },
    items: [],
    tasks: [],
    scores,
    dod,
    ready: false,
    debt: { records: [], open: 0 },
    releases: [],
    denials: [],
    security: {
      reviews: [],
      latestReview: null,
      findings: [],
      unresolvedFindings: [],
      readiness: {
        score: 0,
        breakdown: {
          unresolvedCritical: 0,
          unresolvedHigh: 0,
          confirmedVulns: 0,
          staticAnalysis: 0,
          dependencyVulns: 0,
          exposedSecrets: 0,
          reviewerCoverage: 0,
          verificationCoverage: 0,
        },
        blocked: false,
        blockReasons: [],
      },
      reviewers: [],
    },
    verification: {
      configured: isVerificationEngineConfigured(),
      latestRun: null,
    },
  };
}

export async function buildSnapshot(projectId: number): Promise<Snapshot> {
  if (!isTargetConnected()) return emptySnapshot();

  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  const [items, taskRows, debtRows, releaseRows, denialRows, scan, securityState, securityReviews, reviewers, latestVerificationRun] = await Promise.all([
    db.select().from(auditItems).where(eq(auditItems.projectId, projectId)),
    db.select().from(tasks).where(eq(tasks.projectId, projectId)).orderBy(asc(tasks.order)),
    db.select().from(debtRecords).where(eq(debtRecords.projectId, projectId)).orderBy(asc(debtRecords.sprint)),
    db.select().from(releases).where(eq(releases.projectId, projectId)).orderBy(desc(releases.createdAt)),
    db.select().from(denials).where(eq(denials.projectId, projectId)).orderBy(desc(denials.createdAt)).limit(6),
    scanRepository(),
    loadLatestSecurityState(projectId),
    loadProjectReviews(projectId),
    Promise.resolve(listReviewerStatus()),
    loadLatestVerificationRun(projectId),
  ]);

  const verificationConfigured = isVerificationEngineConfigured();
  const scores = computeScores(items);
  const dod = computeDod(
    items,
    {
      reviewRan: securityState.reviewRan,
      findings: securityState.findings,
      error: securityState.error,
    },
    {
      configured: verificationConfigured,
      ran: latestVerificationRun !== null,
      status: latestVerificationRun?.status,
      error: latestVerificationRun?.error,
    },
  );
  const unresolvedFindings = securityState.findings.filter(
    (f) => f.status !== "resolved" && f.status !== "false_positive" && f.status !== "accepted_risk",
  );

  return {
    connected: true,
    scan: { root: scan.root, fileCount: scan.fileCount, files: scan.files },
    project: {
      id: project.id,
      name: project.name,
      repo: project.repo,
      tagline: project.tagline,
      openDebt: project.openDebt,
      auditedAt: project.auditedAt?.toISOString() ?? null,
      shippedAt: project.shippedAt?.toISOString() ?? null,
    },
    items,
    tasks: taskRows.map((task) => ({ ...task, doneAt: task.doneAt?.toISOString() ?? null })),
    scores,
    dod,
    ready: dod.every((item) => item.done),
    debt: {
      records: debtRows.map((record) => ({ sprint: record.sprint, value: record.value })),
      open: project.openDebt,
    },
    releases: releaseRows.map((release) => ({ ...release, createdAt: release.createdAt.toISOString() })),
    denials: denialRows.map((denial) => ({ ...denial, createdAt: denial.createdAt.toISOString() })),
    security: {
      reviews: securityReviews,
      latestReview: securityState.latestReview,
      findings: securityState.findings,
      unresolvedFindings,
      readiness: computeSecurityReadiness(securityState.findings),
      reviewers: reviewers.map((r) => ({ name: r.name, label: r.label, status: r.status })),
    },
    verification: {
      configured: verificationConfigured,
      latestRun: latestVerificationRun
        ? {
            id: latestVerificationRun.id,
            status: latestVerificationRun.status,
            repoPath: latestVerificationRun.repoPath,
            scannedFileCount: latestVerificationRun.scannedFileCount,
            evidenceCount: latestVerificationRun.evidence.length,
            error: latestVerificationRun.error,
            createdAt: latestVerificationRun.createdAt,
          }
        : null,
    },
  };
}

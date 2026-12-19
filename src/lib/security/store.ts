import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { securityFindings, securityReviews, securityReviewerRuns } from "@/db/schema";
import type { SecurityFinding, SecurityReviewResult, SecurityReviewRun } from "./types";

function splitCsv(value: string): string[] {
  return value.split(",").map((s) => s.trim()).filter(Boolean);
}

export function findingRowToFinding(
  row: typeof securityFindings.$inferSelect,
): SecurityFinding {
  return {
    id: row.findingId,
    title: row.title,
    category: row.category,
    severity: row.severity as SecurityFinding["severity"],
    status: row.status as SecurityFinding["status"],
    confidence: row.confidence,
    location: {
      file: row.file,
      lineStart: row.lineStart ?? undefined,
      lineEnd: row.lineEnd ?? undefined,
    },
    description: row.description,
    impact: row.impact,
    evidence: row.evidence ?? undefined,
    reportedBy: splitCsv(row.reportedBy),
    verifiedBy: splitCsv(row.verifiedBy),
    relatedFindings: splitCsv(row.relatedFindings),
    createdAt: row.createdAt.toISOString(),
    resolvedBy: row.resolvedBy ?? undefined,
    resolvedAt: row.resolvedAt?.toISOString(),
    resolutionReason: row.resolutionReason ?? undefined,
  };
}

export function reviewRowToRun(
  row: typeof securityReviews.$inferSelect,
): SecurityReviewRun {
  return {
    id: row.reviewId,
    projectId: row.projectId,
    mode: row.mode as SecurityReviewRun["mode"],
    reviewers: splitCsv(row.reviewers),
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt?.toISOString(),
    overallScore: row.overallScore,
    findingCount: row.findingCount,
    criticalCount: row.criticalCount,
    highCount: row.highCount,
    mediumCount: row.mediumCount,
    lowCount: row.lowCount,
  };
}

/**
 * All findings ever persisted for a project, across every review run.
 * This is what the /api/security/findings list endpoint reflects.
 */
export async function loadProjectFindings(projectId: number): Promise<SecurityFinding[]> {
  const rows = await db
    .select()
    .from(securityFindings)
    .where(eq(securityFindings.projectId, projectId));
  return rows.map(findingRowToFinding);
}

export async function loadProjectReviews(projectId: number): Promise<SecurityReviewRun[]> {
  const rows = await db
    .select()
    .from(securityReviews)
    .where(eq(securityReviews.projectId, projectId))
    .orderBy(desc(securityReviews.startedAt));
  return rows.map(reviewRowToRun);
}

/**
 * State the DoD "security-review" gate reasons about: has a security_review
 * job actually completed and persisted a review row for this project, and if
 * so, what did its findings look like. `reviewRan: false` means no review has
 * ever run — the gate must not silently pass in that case.
 */
export async function loadLatestSecurityState(projectId: number): Promise<{
  reviewRan: boolean;
  latestReview: SecurityReviewRun | null;
  findings: SecurityFinding[];
  error: string | null;
}> {
  const reviewRows = await db
    .select()
    .from(securityReviews)
    .where(eq(securityReviews.projectId, projectId))
    .orderBy(desc(securityReviews.startedAt))
    .limit(1);

  const latest = reviewRows[0];
  if (!latest) {
    return { reviewRan: false, latestReview: null, findings: [], error: null };
  }

  const [findingRows, reviewerRuns] = await Promise.all([
    db.select().from(securityFindings).where(eq(securityFindings.reviewId, latest.reviewId)),
    db
      .select({
        reviewer: securityReviewerRuns.reviewer,
        status: securityReviewerRuns.status,
        error: securityReviewerRuns.error,
      })
      .from(securityReviewerRuns)
      .where(eq(securityReviewerRuns.reviewId, latest.reviewId)),
  ]);

  const failedAiRuns = reviewerRuns.filter(
    (run) => run.reviewer !== "usb-plus" && run.status === "failed",
  );
  const error = failedAiRuns.length
    ? failedAiRuns.map((run) => `${run.reviewer}: ${run.error ?? "unknown error"}`).join("; ")
    : null;

  return {
    reviewRan: true,
    latestReview: reviewRowToRun(latest),
    findings: findingRows.map(findingRowToFinding),
    error,
  };
}

/**
 * Persists a completed security review (run, findings, reviewer runs) so the
 * DoD "security-review" gate and /api/security/findings can reason about it.
 * Shared by the security_review job and POST /api/security/review — the API
 * path used to return findings without ever writing them, which kept the gate
 * permanently "never ran".
 */
export async function persistSecurityReview(
  projectId: number,
  result: {
    review: SecurityReviewRun;
    findings: SecurityFinding[];
    reviewerResults: SecurityReviewResult[];
  },
): Promise<void> {
  const { review, findings, reviewerResults } = result;

  await db.insert(securityReviews).values({
    projectId,
    reviewId: review.id,
    mode: review.mode,
    reviewers: review.reviewers.join(","),
    startedAt: new Date(review.startedAt),
    completedAt: new Date(review.completedAt ?? review.startedAt),
    overallScore: review.overallScore,
    findingCount: review.findingCount,
    criticalCount: review.criticalCount,
    highCount: review.highCount,
    mediumCount: review.mediumCount,
    lowCount: review.lowCount,
  });

  if (findings.length) {
    await db.insert(securityFindings).values(
      findings.map((finding) => ({
        projectId,
        reviewId: review.id,
        findingId: finding.id,
        title: finding.title,
        category: finding.category,
        severity: finding.severity,
        status: finding.status,
        confidence: finding.confidence,
        file: finding.location.file,
        lineStart: finding.location.lineStart ?? null,
        lineEnd: finding.location.lineEnd ?? null,
        description: finding.description,
        impact: finding.impact,
        evidence: finding.evidence ?? null,
        reportedBy: finding.reportedBy.join(","),
        verifiedBy: finding.verifiedBy.join(","),
        relatedFindings: finding.relatedFindings.join(","),
      })),
    );
  }

  if (reviewerResults.length) {
    await db.insert(securityReviewerRuns).values(
      reviewerResults.map((rr) => ({
        reviewId: review.id,
        reviewer: rr.reviewer,
        category: "full",
        status: rr.error ? "failed" : "completed",
        findingCount: rr.findings.length,
        startedAt: new Date(),
        completedAt: new Date(),
        error: rr.error ?? null,
        adapter: rr.provenance?.adapter ?? "unknown",
        adapterVersion: rr.provenance?.adapterVersion ?? null,
        model: rr.provenance?.model ?? null,
        modelProvider: rr.provenance?.modelProvider ?? null,
        sessionId: rr.provenance?.sessionId ?? null,
        provenance: rr.provenance?.raw ?? null,
      })),
    );
  }
}

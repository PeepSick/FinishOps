import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { verificationRuns } from "@/db/schema";
import type { Evidence, VerificationResult } from "./contract";

export interface VerificationRunRecord {
  id: number;
  projectId: number;
  verificationResultId: string;
  missionId: string;
  requirementId: string;
  status: string;
  repoPath: string;
  scannedFileCount: number;
  contractVersion: string | null;
  evidence: Evidence[];
  findings: unknown[];
  error: string | null;
  createdAt: string;
}

function rowToRecord(row: typeof verificationRuns.$inferSelect): VerificationRunRecord {
  return {
    id: row.id,
    projectId: row.projectId,
    verificationResultId: row.verificationResultId,
    missionId: row.missionId,
    requirementId: row.requirementId,
    status: row.status,
    repoPath: row.repoPath,
    scannedFileCount: row.scannedFileCount,
    contractVersion: row.contractVersion,
    evidence: (row.evidence as Evidence[]) ?? [],
    findings: (row.findings as unknown[]) ?? [],
    error: row.error,
    createdAt: row.createdAt.toISOString(),
  };
}

/** When VE responds successfully: the real VerificationResult + Evidence[] is persisted. */
export async function recordVerificationSuccess(params: {
  projectId: number;
  repoPath: string;
  scannedFileCount: number;
  contractVersion: string;
  findings: unknown[];
  result: VerificationResult;
}): Promise<VerificationRunRecord> {
  const [row] = await db
    .insert(verificationRuns)
    .values({
      projectId: params.projectId,
      verificationResultId: params.result.id,
      missionId: params.result.missionId,
      requirementId: params.result.requirementId,
      status: params.result.status,
      repoPath: params.repoPath,
      scannedFileCount: params.scannedFileCount,
      contractVersion: params.contractVersion,
      evidence: params.result.evidence ?? [],
      findings: params.findings,
      error: null,
    })
    .returning();
  return rowToRecord(row);
}

/**
 * VE unreachable / timeout / contract mismatch: never silently ignored —
 * a row with status="failed" + error populated is persisted, and the DoD item
 * reflects this as "not done, error note".
 */
export async function recordVerificationFailure(params: {
  projectId: number;
  repoPath: string;
  missionId: string;
  requirementId: string;
  error: string;
}): Promise<VerificationRunRecord> {
  const [row] = await db
    .insert(verificationRuns)
    .values({
      projectId: params.projectId,
      verificationResultId: `ve-error-${Date.now()}`,
      missionId: params.missionId,
      requirementId: params.requirementId,
      status: "failed",
      repoPath: params.repoPath,
      scannedFileCount: 0,
      contractVersion: null,
      evidence: [],
      findings: [],
      error: params.error,
    })
    .returning();
  return rowToRecord(row);
}

export async function loadLatestVerificationRun(projectId: number): Promise<VerificationRunRecord | null> {
  const rows = await db
    .select()
    .from(verificationRuns)
    .where(eq(verificationRuns.projectId, projectId))
    .orderBy(desc(verificationRuns.createdAt))
    .limit(1);
  const row = rows[0];
  return row ? rowToRecord(row) : null;
}

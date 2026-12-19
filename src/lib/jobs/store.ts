import { db } from "@/db";
import { jobs } from "@/db/schema";
import { eq, and, isNull, sql } from "drizzle-orm";
import type { JobLog } from "./types";
import { currentUserId } from "@/lib/workspace";

const WORKER_ID = `worker-${process.pid}-${Date.now()}`;

export async function createJob(
  type: string,
  input: Record<string, unknown> = {},
  userId: number | null = currentUserId(),
): Promise<number> {
  const rows = await db
    .insert(jobs)
    .values({ type, input, userId, status: "pending" })
    .returning({ id: jobs.id });
  return rows[0].id;
}

export async function claimJob(): Promise<{
  id: number;
  type: string;
  input: Record<string, unknown>;
  retryCount: number;
  userId: number | null;
} | null> {
  const result = await db.execute(sql`
    UPDATE jobs
    SET status = 'processing',
        worker_id = ${WORKER_ID},
        started_at = NOW()
    WHERE id = (
      SELECT id FROM jobs
      WHERE status = 'pending'
        AND retry_count < max_retries
      ORDER BY id
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id, type, input, retry_count, user_id
  `);
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id as number,
    type: row.type as string,
    input: (row.input as Record<string, unknown>) ?? {},
    retryCount: row.retry_count as number,
    userId: (row.user_id as number | null) ?? null,
  };
}

export async function appendLogs(
  jobId: number,
  logs: JobLog[],
): Promise<void> {
  await db.execute(sql`
    UPDATE jobs
    SET logs = logs || ${JSON.stringify(logs)}::jsonb
    WHERE id = ${jobId}
  `);
}

export async function completeJob(
  jobId: number,
  output: Record<string, unknown>,
): Promise<void> {
  await db
    .update(jobs)
    .set({
      status: "completed",
      output,
      completedAt: new Date(),
    })
    .where(eq(jobs.id, jobId));
}

export async function failJob(jobId: number, error: string): Promise<void> {
  await db.execute(sql`
    UPDATE jobs
    SET status = CASE
      WHEN retry_count < max_retries THEN 'pending'
      ELSE 'failed'
    END,
    error = ${error},
    worker_id = NULL,
    started_at = NULL,
    retry_count = retry_count + 1
    WHERE id = ${jobId}
  `);
}

export async function getJob(jobId: number, userId: number | null = currentUserId()) {
  const rows = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, jobId), ownerFilter(userId)));
  return rows[0] ?? null;
}

export async function listJobs(limit = 50, userId: number | null = currentUserId()) {
  return db
    .select()
    .from(jobs)
    .where(ownerFilter(userId))
    .orderBy(sql`${jobs.id} DESC`)
    .limit(limit);
}

/** Per-user isolation: a hosted user sees only their own jobs. */
function ownerFilter(userId: number | null) {
  return userId === null ? isNull(jobs.userId) : eq(jobs.userId, userId);
}

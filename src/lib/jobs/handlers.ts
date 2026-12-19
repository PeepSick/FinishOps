import type { JobLog, ScanJobOutput } from "./types";
import { appendLogs, completeJob, failJob } from "./store";
import { redactSecrets } from "@/lib/git-safety";

export interface JobHandler {
  run(
    jobId: number,
    input: Record<string, unknown>,
    log: (entry: JobLog) => Promise<void>,
  ): Promise<Record<string, unknown>>;
}

const now = () => new Date().toISOString();

const handlers: Record<string, JobHandler> = {};

export function registerHandler(type: string, handler: JobHandler) {
  handlers[type] = handler;
}

export function getHandler(type: string): JobHandler | undefined {
  return handlers[type];
}

export async function executeJob(
  jobId: number,
  type: string,
  input: Record<string, unknown>,
): Promise<void> {
  const handler = getHandler(type);
  if (!handler) {
    await failJob(jobId, `No handler for job type: ${type}`);
    return;
  }

  const log = async (entry: JobLog) => {
    await appendLogs(jobId, [entry]);
  };

  try {
    await log({ ts: now(), level: "cmd", msg: `Starting ${type} job #${jobId}` });
    const output = await handler.run(jobId, input, log);
    await log({ ts: now(), level: "done", msg: `${type} job #${jobId} completed` });
    await completeJob(jobId, output);
  } catch (err) {
    // Job log/error is returned to the user via the API: stack trace and token/
    // Authorization contents must not leak; only the masked message should remain.
    const raw = err instanceof Error ? err.message : String(err);
    const msg = redactSecrets(raw);
    console.error(`[jobs] ${type} job #${jobId} failed:`, msg);
    await log({ ts: now(), level: "fail", msg: `${type} job #${jobId} failed: ${msg}` });
    await failJob(jobId, msg);
  }
}

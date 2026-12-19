import "dotenv/config";
import { executeJob } from "./lib/jobs/handlers";
import { claimJob } from "./lib/jobs/store";
import { runInWorkspace } from "./lib/workspace";

// Register all handlers
import "./lib/jobs/handlers-scan";
import "./lib/jobs/handlers-security";
import "./lib/jobs/handlers-benchmark";

const POLL_INTERVAL_MS = 5_000;
const WORKER_ID = `worker-${process.pid}`;

let running = true;

function shutdown() {
  running = false;
  console.log(`[worker] shutting down (pid=${process.pid})…`);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

async function poll() {
  while (running) {
    const job = await claimJob();
    if (!job) {
      await sleep(POLL_INTERVAL_MS);
      continue;
    }

    console.log(`[worker] claimed job #${job.id} type=${job.type} user=${job.userId ?? "self-host"}`);
    // The job runs in its owner's workspace: target folder and project row
    // are resolved for that user.
    await runInWorkspace(job.userId, () => executeJob(job.id, job.type, job.input));
    console.log(`[worker] finished job #${job.id}`);
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

console.log(`[worker] starting (pid=${process.pid})`);
poll().catch((err) => {
  console.error("[worker] fatal:", err);
  process.exit(1);
});

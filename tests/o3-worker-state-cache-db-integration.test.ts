/**
 * O3 (N2): the scan worker runs in a SEPARATE process (`npm run worker`,
 * `src/worker.ts`). `invalidateStateCache()` inside handlers-scan.ts only
 * clears the worker's own in-memory map; the web server keeps its 30-second
 * `/api/state` cache. After a scan job completes, a dashboard that called
 * `/api/state` before the job must see the fresh snapshot immediately, without
 * waiting for the TTL.
 *
 * This test is deliberately two-process:
 *   - "web"   = this vitest process: GET /api/state (warms the module-level cache),
 *               then a scan job is claimed and executed through the real
 *               worker poll path in a child process (`npx tsx src/worker.ts`).
 *   - "worker" = real `src/worker.ts` child process, same TEST_DATABASE_URL and
 *               the same per-user target file (FINISHOPS_TARGET_FILE.u<id>).
 * After the worker finishes the job, the web process calls GET /api/state again:
 * the snapshot must reflect the scanned repository right away (not the cached
 * pre-scan view).
 *
 * Requires TEST_DATABASE_URL (name must end in `_test`); skipped otherwise.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { existsSync, promises as fs } from "node:fs";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { Client } from "pg";
import { vi } from "vitest";
import { sql } from "drizzle-orm";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

function assertSafeTestDbName(url: string) {
  const dbName = new URL(url).pathname.replace(/^\//, "");
  if (!dbName.endsWith("_test")) {
    throw new Error(`Unsafe TEST_DATABASE_URL: database name "${dbName}" does not end with "_test".`);
  }
}
if (TEST_DATABASE_URL) assertSafeTestDbName(TEST_DATABASE_URL);

const migrationSqlPaths = [
  path.resolve(__dirname, "../drizzle/0000_initial/migration.sql"),
  path.resolve(__dirname, "../drizzle/0001_stripe_billing.sql"),
  path.resolve(__dirname, "../drizzle/0002_session_version.sql"),
  path.resolve(__dirname, "../drizzle/0003_per_user_workspace.sql"),
];
async function applyMigrations(client: Client): Promise<void> {
  for (const file of migrationSqlPaths) {
    if (!existsSync(file)) continue;
    await client.query(await fs.readFile(file, "utf8"));
  }
}
async function resetSchema(databaseUrl: string) {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await applyMigrations(client);
    // schema.ts is ahead of the hand-maintained migration files: users.email /
    // plan / plan_expires_at are read by the app but never created by 0000-0003.
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMP;
    `);
    await client.query(`
      TRUNCATE TABLE
        security_verifications, security_reviewer_runs, security_findings,
        security_reviews, denials, releases, debt_records, tasks, audit_items,
        jobs, users, projects
      RESTART IDENTITY CASCADE;
    `);
  } finally {
    await client.end();
  }
}

const REPO_ROOT = path.resolve(__dirname, "..");
const USER_ID = 7;

function startWorker(env: Record<string, string>, logs: string[]): ChildProcess {
  const tsx = path.join(REPO_ROOT, "node_modules", ".bin", process.platform === "win32" ? "tsx.cmd" : "tsx");
  const child = spawn(tsx, ["src/worker.ts"], {
    cwd: REPO_ROOT,
    env: { ...process.env, ...env, FINISHOPS_WORKER_POLL_MS: "500" },
    shell: process.platform === "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const push = (chunk: Buffer) => {
    for (const line of chunk.toString("utf8").split(/\r?\n/)) {
      if (line.trim()) logs.push(line.trim());
    }
  };
  child.stdout!.on("data", push);
  child.stderr!.on("data", push);
  return child;
}

/**
 * Stop the worker AND its children. On Windows the worker is started through a
 * shell wrapper (`.cmd`), so `child.kill()` only stops the wrapper: the real
 * tsx/node worker keeps polling the test database and steals the next job,
 * which makes this test flaky. Kill the whole process tree instead.
 */
function stopWorkerTree(child: ChildProcess): void {
  if (!child.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    try {
      child.kill("SIGKILL");
    } catch {
      /* already gone */
    }
  }
}

async function waitFor(cond: () => Promise<boolean>, timeoutMs: number): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await cond()) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

describe.skipIf(!TEST_DATABASE_URL)("O3 · a scan finished by the separate worker process is visible to /api/state immediately", () => {
  let tmp = "";
  let repo = "";
  let stateRoute: typeof import("../src/app/api/state/route");
  let jobsStore: typeof import("../src/lib/jobs/store");
  let workspace: typeof import("../src/lib/workspace");
  let dbMod: typeof import("../src/db");
  let schema: typeof import("../src/db/schema");
  let pool: { end: () => Promise<void> };

  beforeAll(async () => {
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), "fo-o3-"));
    repo = path.join(tmp, "repo");
    await fs.mkdir(path.join(repo, "src"), { recursive: true });
    await fs.writeFile(path.join(repo, "package.json"), JSON.stringify({ name: "o3-fixture-repo", version: "1.0.0" }, null, 2), "utf8");
    await fs.writeFile(path.join(repo, "src", "index.js"), "export const o3 = 1;\n", "utf8");
    await fs.writeFile(path.join(repo, "README.md"), "# O3 fixture repo\n", "utf8");

    await resetSchema(TEST_DATABASE_URL!);
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.FINISHOPS_TARGET_FILE = path.join(tmp, "targets", "target.json");
    vi.resetModules();

    stateRoute = await import("../src/app/api/state/route");
    jobsStore = await import("../src/lib/jobs/store");
    workspace = await import("../src/lib/workspace");
    dbMod = await import("../src/db");
    schema = await import("../src/db/schema");
    pool = (await import("../src/db/index")).pool as unknown as { end: () => Promise<void> };

    // Seed the user row so the job carries a real user id and workspace.
    await dbMod.db.execute(sql`INSERT INTO users (id, username, password_hash) VALUES (${USER_ID}, 'o3-qa', 'x') ON CONFLICT (id) DO NOTHING`);
  }, 60_000);

  afterAll(async () => {
    delete process.env.FINISHOPS_TARGET_FILE;
    if (tmp) await fs.rm(tmp, { recursive: true, force: true });
    if (pool) await pool.end().catch(() => {});
  });

  it("pre-scan /api/state is cached (connected, no scan data); after the worker job it is fresh without TTL wait", async () => {
    expect(stateRoute).toBeTruthy();
    // 1) Connect the workspace to the fixture repo (per-user target file).
    const targetFile = workspace.targetFileFor(USER_ID);
    await fs.mkdir(path.dirname(targetFile), { recursive: true });
    await fs.writeFile(targetFile, JSON.stringify({ root: repo, connected: true, updatedAt: new Date().toISOString() }, null, 2), "utf8");

    // 2) Web process: first /api/state call seeds the project and the module-level cache.
    const first = await workspace.runInWorkspace(USER_ID, async () => {
      const res = await stateRoute.GET();
      expect(res.status).toBe(200);
      return (await res.json()) as {
        connected?: boolean;
        scan?: { root?: string; fileCount?: number };
        project?: { id?: number; auditedAt?: string | null };
      };
    });
    const projectIdBefore = first.project?.id ?? null;
    expect(first.connected).toBe(true);
    expect(first.scan?.fileCount ?? 0).toBeGreaterThan(0);
    const auditedAtBefore = first.project?.auditedAt ?? null;
    const snapshotBefore = JSON.stringify(first);

    // Give the DB clock a distinct instant for the worker's audit timestamp.
    await new Promise((r) => setTimeout(r, 1100));
    // 3) Enqueue a scan job for USER_ID (what POST /api/audit does).
    const jobId = await workspace.runInWorkspace(USER_ID, () => jobsStore.createJob("scan", {}, USER_ID));
    expect(typeof jobId).toBe("number");

    // 4) Start the REAL worker in a SEPARATE process pointing at the same DB + target file.
    const logs: string[] = [];
    const child = startWorker(
      {
        DATABASE_URL: TEST_DATABASE_URL!,
        FINISHOPS_TARGET_FILE: process.env.FINISHOPS_TARGET_FILE!,
        FINISHOPS_LOCAL_ROOTS: path.dirname(tmp),
        FINISHOPS_WORKER_POLL_MS: "500",
      },
      logs,
    );
    try {
      // Wait until the worker claimed and finished the job (row status in DB).
      const done = await waitFor(async () => {
        const job = await jobsStore.getJob(jobId, USER_ID);
        return job?.status === "completed" || job?.status === "failed";
      }, 75_000);
      expect(done, `worker job bitmedi (75s). Worker log:\n${logs.join("\n")}`).toBe(true);
      const job = await jobsStore.getJob(jobId, USER_ID);
      expect(job?.status, `worker job failed: ${job?.error ?? ""}\n${logs.join("\n")}`).toBe("completed");
    } finally {
      stopWorkerTree(child);
    }
    // The scan really ran in the child process, not in this one.
    expect(logs.join("\n"), `worker output:\n${logs.join("\n")}`).toMatch(/\[worker\] finished job #/);
    expect(child.pid, "worker child pid yok").toBeGreaterThan(0);
    expect(child.pid).not.toBe(process.pid);

    // Sanity: the worker (separate process) really wrote a newer auditedAt to the shared DB.
    const rows = await dbMod.db.select({ id: schema.projects.id, auditedAt: schema.projects.auditedAt, userId: schema.projects.userId }).from(schema.projects);
    const row = rows.find((r) => r.id === projectIdBefore && r.userId === USER_ID);
    expect(row, "project row not found").toBeTruthy();
    const auditedAtAfter = row!.auditedAt ? new Date(row!.auditedAt).getTime() : 0;
    expect(auditedAtAfter, "worker did not update the project").toBeGreaterThan(0);

    // 5) Web process asks /api/state again immediately, well inside the 30s TTL.
    //    The cached entry is keyed by the project row's auditedAt: after the worker
    //    commits, the web cache must notice and rebuild, not serve the stale snapshot.
    const second = await workspace.runInWorkspace(USER_ID, async () => {
      const res = await stateRoute.GET();
      expect(res.status).toBe(200);
      return (await res.json()) as {
        connected?: boolean;
        scan?: { root?: string; fileCount?: number };
        project?: { id?: number; auditedAt?: string | null };
      };
    });
    const snapshotAfter = JSON.stringify(second);
    const auditedAtSecond = second.project?.auditedAt ?? null;
    // The fresh snapshot must reflect the worker's new auditedAt ...
    expect(
      auditedAtSecond && auditedAtBefore && new Date(auditedAtSecond).getTime() > new Date(auditedAtBefore).getTime(),
      `second /api/state still returned the stale cache: first auditedAt=${auditedAtBefore}, second=${auditedAtSecond}, DB auditedAt after worker=${row!.auditedAt}`,
    ).toBe(true);
    // ... and the snapshot body must differ from the pre-scan cached one.
    expect(snapshotAfter === snapshotBefore, "second /api/state returned the exact same cached response").toBe(false);
  }, 120_000);
});

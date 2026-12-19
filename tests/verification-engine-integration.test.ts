import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from "vitest";
import { existsSync, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawn, type ChildProcess } from "node:child_process";
import { Client } from "pg";

/**
 * Verification Engine ↔ FinishOps integration — end-to-end evidence.
 *
 * This is the only test that truly connects two INDEPENDENT systems in separate repos
 * (verification-engine, finishops) over HTTP:
 * NO mock VE. A real verification-engine server (`node src/server.ts`)
 * is started as a separate process (child_process.spawn, real TCP
 * port), and the real job path (POST /api/audit -> "scan" job -> src/lib/jobs/handlers-scan.ts
 * -> src/lib/verification-client.ts -> VE HTTP server) runs against a real test Postgres
 * (TEST_DATABASE_URL).
 *
 * If TEST_DATABASE_URL is not set (same pattern as release-db-integration.test.ts),
 * the suite is skipped with `describe.skip` — not silently, but with an explicit
 * `[SKIP]` test.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

function assertSafeTestDbName(url: string) {
  const dbName = new URL(url).pathname.replace(/^\//, "");
  if (!dbName.endsWith("_test")) {
    throw new Error(
      `Unsafe TEST_DATABASE_URL: database name "${dbName}" does not end with "_test". ` +
        `This test is rejected to avoid accidentally writing to a real database.`,
    );
  }
}

if (TEST_DATABASE_URL) {
  assertSafeTestDbName(TEST_DATABASE_URL);
}


// Apply every migration in order: 0000 creates the base schema, the later
// numbered files add columns the application queries (e.g. 0003 adds
// projects.user_id / jobs.user_id). Applying only 0000 leaves the test DB
// without those columns. Files are idempotent, so re-applying is safe.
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
const VE_ROOT = path.resolve(__dirname, "../../verification-engine");
const VE_SERVER_ENTRY = path.join(VE_ROOT, "src", "server.ts");
const VE_FIXTURES = path.join(VE_ROOT, "fixtures");
const VE_TOKEN = "e2e-test-token-do-not-use-in-prod";

async function resetSchema(databaseUrl: string) {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await applyMigrations(client);
    await client.query(`
      TRUNCATE TABLE
        verification_runs, security_verifications, security_reviewer_runs, security_findings,
        security_reviews, denials, releases, debt_records, tasks, audit_items,
        jobs, users, projects
      RESTART IDENTITY CASCADE;
    `);
  } finally {
    await client.end();
  }
}

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      if (address && typeof address === "object") {
        const port = address.port;
        srv.close(() => resolve(port));
      } else {
        srv.close(() => reject(new Error("no free port found")));
      }
    });
    srv.on("error", reject);
  });
}

async function waitForHealth(baseUrl: string, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastErr: unknown;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/v1/health`);
      if (res.ok) return;
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`VE server did not start within ${timeoutMs}ms: ${baseUrl} (${(lastErr as Error)?.message})`);
}

function startVeServer(port: number, allowedRoots: string): ChildProcess {
  const child = spawn(process.execPath, [VE_SERVER_ENTRY], {
    cwd: VE_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      VE_API_TOKEN: VE_TOKEN,
      VE_ALLOWED_ROOTS: allowedRoots,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  return child;
}

function killVeServer(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.killed) {
      resolve();
      return;
    }
    child.once("exit", () => resolve());
    child.kill();
    // On Windows, SIGTERM is sometimes not enough; force-kill after a short delay.
    setTimeout(() => {
      if (child.exitCode === null) child.kill("SIGKILL");
    }, 1500);
  });
}

describe.skipIf(!TEST_DATABASE_URL)(
  "Verification Engine ↔ FinishOps: end-to-end HTTP integration (real VE process + real Postgres)",
  () => {
    let veChild: ChildProcess;
    let vePort: number;
    let veBaseUrl: string;
    let fixtureRoot: string;
    let targetFile: string;

    beforeAll(async () => {
      await resetSchema(TEST_DATABASE_URL!);
      vePort = await getFreePort();
      veBaseUrl = `http://127.0.0.1:${vePort}`;
      // Allowed root os.tmpdir() — VE fixtures are never targeted directly
      // (see copyFixtureRepo): finishops's own release step writes real
      // files (writeReleaseArtifacts), so it must write to the test's own tmp copy,
      // not inside the verification-engine repo.
      veChild = startVeServer(vePort, os.tmpdir());
      await waitForHealth(veBaseUrl);
    }, 30_000);

    afterAll(async () => {
      await killVeServer(veChild);
    });

    beforeEach(async () => {
      vi.resetModules();
      process.env.DATABASE_URL = TEST_DATABASE_URL;
      process.env.VERIFICATION_ENGINE_URL = veBaseUrl;
      process.env.VERIFICATION_ENGINE_TOKEN = VE_TOKEN;
      delete process.env.VERIFICATION_ENGINE_TIMEOUT_MS;

      fixtureRoot = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-ve-it-"));
      targetFile = path.join(fixtureRoot, "data", "target.json");
      process.env.FINISHOPS_TARGET_FILE = targetFile;

      await resetSchema(TEST_DATABASE_URL!);
    });

    afterEach(() => {
      delete process.env.FINISHOPS_TARGET_FILE;
      delete process.env.FINISHOPS_TARGET_ROOT;
      delete process.env.VERIFICATION_ENGINE_URL;
      delete process.env.VERIFICATION_ENGINE_TOKEN;
    });

    /** COPIES a VE fixture (verification-engine repo's own test repository)
     * under fixtureRoot and returns the copy's path.
     * The copy is used instead of targeting the fixture inside the VE repo directly —
     * because the release step writes real files (writeReleaseArtifacts), which
     * would mean writing into another repo (verification-engine). */
    async function copyFixtureRepo(name: string): Promise<string> {
      const dest = path.join(fixtureRoot, "repo", name);
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.cp(path.join(VE_FIXTURES, name), dest, { recursive: true });
      return dest;
    }

    /** Runs a "scan" job through the real production path: POST /api/audit
     * route (creates jobId) + claimJob + executeJob from worker.ts
     * (src/lib/jobs/handlers-scan.ts — the handler containing the VE call). */
    async function runRealAuditJob(): Promise<number> {
      const auditRoute = await import("../src/app/api/audit/route");
      const { claimJob } = await import("../src/lib/jobs/store");
      const { executeJob } = await import("../src/lib/jobs/handlers");
      await import("../src/lib/jobs/handlers-scan"); // registerHandler("scan", ...)

      const req = new Request("http://localhost/api/audit", { method: "POST" });
      const res = await auditRoute.POST(req);
      expect(res.status).toBe(202);
      const body = await res.json();
      const jobId = body.jobId as number;

      const claimed = await claimJob();
      expect(claimed?.id).toBe(jobId);
      await executeJob(claimed!.id, claimed!.type, claimed!.input);
      return jobId;
    }

    /** Manually marks FinishOps's own DoD items (independent of VE) as "done"
     * — isolates the test to a single gate (verification), same pattern as release-db-integration.test.ts
     * (the security-review item was isolated the same way there). */
    async function forceNonVerificationDodDone(projectId: number) {
      const { db } = await import("../src/db");
      const schema = await import("../src/db/schema");
      const { eq } = await import("drizzle-orm");
      await db.update(schema.auditItems).set({ completeness: 100, status: "done" });
      await db.update(schema.tasks).set({ status: "done", doneAt: new Date() });
      await db.update(schema.projects).set({ openDebt: 0 }).where(eq(schema.projects.id, projectId));
      // The security-review item is also independent of "verification" — this test
      // isolates only the verification gate, so we unblock that item too with a clean
      // review record (same pattern as release-db-integration.test.ts).
      await db.insert(schema.securityReviews).values({
        projectId,
        reviewId: `review-clean-${projectId}-${Date.now()}`,
        mode: "standard",
        reviewers: "claude",
        startedAt: new Date(),
        completedAt: new Date(),
        overallScore: 100,
        findingCount: 0,
        criticalCount: 0,
        highCount: 0,
        mediumCount: 0,
        lowCount: 0,
      });
    }

    it(
      "fixture with unwired module -> audit -> VE failed -> verification_runs row + evidence -> DoD verification done=false -> release 403",
      async () => {
        process.env.FINISHOPS_TARGET_ROOT = await copyFixtureRepo("case2-client-orphan");
        const { setTargetRoot } = await import("../src/lib/target");
        setTargetRoot(process.env.FINISHOPS_TARGET_ROOT);

        const { ensureProject } = await import("../src/lib/ensure");
        const project = await ensureProject();
        await runRealAuditJob();

        await forceNonVerificationDodDone(project.id);

        const { db } = await import("../src/db");
        const schema = await import("../src/db/schema");
        const { eq } = await import("drizzle-orm");
        const rows = await db
          .select()
          .from(schema.verificationRuns)
          .where(eq(schema.verificationRuns.projectId, project.id));
        expect(rows).toHaveLength(1);
        expect(rows[0].status).toBe("failed");
        expect(rows[0].error).toBeNull();
        const evidence = rows[0].evidence as unknown[];
        expect(Array.isArray(evidence)).toBe(true);
        expect(evidence.length).toBeGreaterThan(0);

        const { buildSnapshot } = await import("../src/lib/snapshot");
        const snapshot = await buildSnapshot(project.id);
        const gate = snapshot.dod.find((d) => d.key === "verification");
        expect(gate?.done).toBe(false);
        expect(snapshot.ready).toBe(false);

        const releaseRoute = await import("../src/app/api/release/route");
        const releaseRes = await releaseRoute.POST();
        expect(releaseRes.status).toBe(403);
        const releaseBody = await releaseRes.json();
        expect(releaseBody.denied).toBe(true);
      },
      30_000,
    );

    it(
      "temiz fixture -> audit -> VE passed -> DoD verification done=true -> release 200",
      async () => {
        process.env.FINISHOPS_TARGET_ROOT = await copyFixtureRepo("case1-test-only-not-caught");
        const { setTargetRoot } = await import("../src/lib/target");
        setTargetRoot(process.env.FINISHOPS_TARGET_ROOT);

        const { ensureProject } = await import("../src/lib/ensure");
        const project = await ensureProject();
        await runRealAuditJob();

        await forceNonVerificationDodDone(project.id);

        const { db } = await import("../src/db");
        const schema = await import("../src/db/schema");
        const { eq } = await import("drizzle-orm");
        const rows = await db
          .select()
          .from(schema.verificationRuns)
          .where(eq(schema.verificationRuns.projectId, project.id));
        expect(rows).toHaveLength(1);
        expect(rows[0].status).toBe("passed");
        expect((rows[0].evidence as unknown[]).length).toBeGreaterThan(0);

        const { buildSnapshot } = await import("../src/lib/snapshot");
        const snapshot = await buildSnapshot(project.id);
        expect(snapshot.dod.find((d) => d.key === "verification")?.done).toBe(true);
        expect(snapshot.ready).toBe(true);

        const releaseRoute = await import("../src/app/api/release/route");
        const releaseRes = await releaseRoute.POST();
        expect(releaseRes.status).toBe(200);
        const releaseBody = await releaseRes.json();
        expect(releaseBody.denied).toBe(false);
        expect(releaseBody.release).toBeTruthy();

        const releasesAfter = await db.select().from(schema.releases).where(eq(schema.releases.projectId, project.id));
        expect(releasesAfter).toHaveLength(1);
      },
      30_000,
    );

    it(
      "VE down (configured but process stopped) -> audit -> verification_runs error row -> DoD verification done=false + error note, locks the release",
      async () => {
        process.env.FINISHOPS_TARGET_ROOT = await copyFixtureRepo("case1-test-only-not-caught");
        const { setTargetRoot } = await import("../src/lib/target");
        setTargetRoot(process.env.FINISHOPS_TARGET_ROOT);
        // Short timeout — so the test does not wait for the 30s connection
        // timeout when VE is really down.
        process.env.VERIFICATION_ENGINE_TIMEOUT_MS = "2000";
        // Point to a non-existent port — "VE down" (unreachable), not a mock.
        process.env.VERIFICATION_ENGINE_URL = "http://127.0.0.1:1";

        const { ensureProject } = await import("../src/lib/ensure");
        const project = await ensureProject();
        await runRealAuditJob();

        await forceNonVerificationDodDone(project.id);

        const { db } = await import("../src/db");
        const schema = await import("../src/db/schema");
        const { eq } = await import("drizzle-orm");
        const rows = await db
          .select()
          .from(schema.verificationRuns)
          .where(eq(schema.verificationRuns.projectId, project.id));
        expect(rows).toHaveLength(1);
        expect(rows[0].status).toBe("failed");
        expect(rows[0].error).toBeTruthy();

        const { buildSnapshot } = await import("../src/lib/snapshot");
        const snapshot = await buildSnapshot(project.id);
        const gate = snapshot.dod.find((d) => d.key === "verification");
        expect(gate?.done).toBe(false);
        expect(gate?.note).toMatch(/error|could not reach|timed out/i);
        expect(snapshot.ready).toBe(false);

        const releaseRoute = await import("../src/app/api/release/route");
        const releaseRes = await releaseRoute.POST();
        expect(releaseRes.status).toBe(403);
      },
      30_000,
    );

    it(
      "VE never configured (no env) -> DoD verification done=true, 'not configured' note, does not lock the release",
      async () => {
        delete process.env.VERIFICATION_ENGINE_URL;
        delete process.env.VERIFICATION_ENGINE_TOKEN;
        process.env.FINISHOPS_TARGET_ROOT = await copyFixtureRepo("case1-test-only-not-caught");
        const { setTargetRoot } = await import("../src/lib/target");
        setTargetRoot(process.env.FINISHOPS_TARGET_ROOT);

        const { ensureProject } = await import("../src/lib/ensure");
        const project = await ensureProject();

        // The job must still run with VE never called (not configured).
        await runRealAuditJob();
        await forceNonVerificationDodDone(project.id);

        const { db } = await import("../src/db");
        const schema = await import("../src/db/schema");
        const { eq } = await import("drizzle-orm");
        const rows = await db
          .select()
          .from(schema.verificationRuns)
          .where(eq(schema.verificationRuns.projectId, project.id));
        expect(rows).toHaveLength(0); // never called

        const { buildSnapshot } = await import("../src/lib/snapshot");
        const snapshot = await buildSnapshot(project.id);
        const gate = snapshot.dod.find((d) => d.key === "verification");
        expect(gate?.done).toBe(true);
        expect(gate?.note).toMatch(/not configured/);
        expect(snapshot.ready).toBe(true);

        const releaseRoute = await import("../src/app/api/release/route");
        const releaseRes = await releaseRoute.POST();
        expect(releaseRes.status).toBe(200);
      },
      30_000,
    );
  },
);

if (!TEST_DATABASE_URL) {
  describe("Verification Engine ↔ FinishOps: end-to-end HTTP integration", () => {
    it.skip(
      "[SKIP — no TEST_DATABASE_URL] not run against a real database in this environment; " +
        "run with TEST_DATABASE_URL=postgres://…/finishops_test",
      () => {},
    );
  });
}

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { existsSync, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "pg";

/**
 * FO-3 (Task B): end-to-end integration test against a real Postgres.
 *
 * This machine has no live PostgreSQL configured for DATABASE_URL — this
 * file is therefore skipped with `describe.skip` unless TEST_DATABASE_URL is set
 * (see below: the "no Postgres" behavior is reported with an explicit `[SKIP]` message
 * instead of silently passing — visible in `npx vitest run` output).
 *
 * TEST_DATABASE_URL verilirse: ensureProject() → buildSnapshot() →
 * POST /api/release route handlers run against a real Postgres connection
 * (NO mock/in-memory DB). Flow:
 *   1. A real record is written to security_reviews/security_findings
 *      (in the shape persisted by handlers-security.ts — triggering a live AI
 *      reviewer (claude/codex/gemini API) is not possible in this environment,
 *      but the DB row shape is identical to what is written through the production
 *      code path (src/lib/jobs/handlers-security.ts)).
 *   2. buildSnapshot() bu bulguyu okur → DoD "security-review" kilitli.
 *   3. POST /api/release → 403, securityBlocked: true.
 *   4. "Fixed" fixture: a new (more recent) review record — no critical
 *      findings — is added (the scenario where the code is fixed and the review
 *      runs again). buildSnapshot() now sees the latest review → DoD unlocks.
 *   5. POST /api/release → 200, a real releases row is written to the DB.
 *
 * Safety: the name in TEST_DATABASE_URL MUST end with `_test`, otherwise the test
 * fails (to avoid accidentally writing to the real DATABASE_URL) — checked before
 * entering the `describe` below.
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
  // Fail loudly (not skip) if someone points this at a non-test database —
  // this is the one guard standing between this suite and a real DB.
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

async function resetSchema(databaseUrl: string) {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await applyMigrations(client);
    // Isolation between runs of this suite: truncate everything (child → parent order).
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

describe.skipIf(!TEST_DATABASE_URL)(
  "FO-3 (B): POST /api/release against a real Postgres (TEST_DATABASE_URL)",
  () => {
    let fixtureDir: string;
    let targetFile: string;

    beforeAll(async () => {
      await resetSchema(TEST_DATABASE_URL!);
    });

    beforeEach(async () => {
      vi.resetModules();
      process.env.DATABASE_URL = TEST_DATABASE_URL;

      fixtureDir = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-release-it-"));
      targetFile = path.join(fixtureDir, "data", "target.json");
      process.env.FINISHOPS_TARGET_FILE = targetFile;
      process.env.FINISHOPS_TARGET_ROOT = fixtureDir;

      // A minimal real repo for scanRepository()/ensureProject() to seed from.
      await fs.writeFile(
        path.join(fixtureDir, "package.json"),
        JSON.stringify({ name: "finishops-release-it-fixture" }, null, 2),
      );

      await resetSchema(TEST_DATABASE_URL!);
    });

    afterAll(async () => {
      delete process.env.FINISHOPS_TARGET_FILE;
      delete process.env.FINISHOPS_TARGET_ROOT;
    });

    it(
      "blocks release on an unresolved critical finding (real DB), then allows it once the latest review is clean",
      async () => {
        const { setTargetRoot } = await import("../src/lib/target");
        setTargetRoot(fixtureDir);

        const { ensureProject } = await import("../src/lib/ensure");
        const { db } = await import("../src/db");
        const schema = await import("../src/db/schema");
        const releaseRoute = await import("../src/app/api/release/route");
        const { eq } = await import("drizzle-orm");

        // 1) Real project row via the real ensureProject() path (seeds
        //    audit_items/tasks from a real scanRepository() pass).
        const project = await ensureProject();
        expect(project.id).toBeGreaterThan(0);

        // Every non-security DoD item is completed directly so the test
        // isolates the one gate FO-3 is about: the security-review gate.
        // This is a real UPDATE against the real project row, not a stub.
        await db.update(schema.auditItems).set({ completeness: 100, status: "done" });
        await db.update(schema.tasks).set({ status: "done", doneAt: new Date() });
        await db.update(schema.projects).set({ openDebt: 0 }).where(eq(schema.projects.id, project.id));

        // 2) "Audit finds a vulnerability": persist a review + a critical
        //    finding exactly as src/lib/jobs/handlers-security.ts does.
        await db.insert(schema.securityReviews).values({
          projectId: project.id,
          reviewId: "review-1-vulnerable",
          mode: "standard",
          reviewers: "claude",
          startedAt: new Date("2026-09-23T10:00:00Z"),
          completedAt: new Date("2026-09-23T10:01:00Z"),
          overallScore: 60,
          findingCount: 1,
          criticalCount: 1,
          highCount: 0,
          mediumCount: 0,
          lowCount: 0,
        });
        await db.insert(schema.securityFindings).values({
          projectId: project.id,
          reviewId: "review-1-vulnerable",
          findingId: "finding-sqli-1",
          title: "SQL injection in query builder",
          category: "injection",
          severity: "critical",
          status: "confirmed",
          confidence: 90,
          file: "src/lib/db-query.ts",
          lineStart: 12,
          lineEnd: 12,
          description: "User input concatenated directly into SQL string",
          impact: "Full database read/write for an unauthenticated attacker",
          reportedBy: "claude",
        });

        // 3) Finish Queue / DoD kilitli — buildSnapshot reads the real DB.
        const { buildSnapshot } = await import("../src/lib/snapshot");
        const lockedSnapshot = await buildSnapshot(project.id);
        expect(lockedSnapshot.ready).toBe(false);
        const gate = lockedSnapshot.dod.find((d) => d.key === "security-review");
        expect(gate?.done).toBe(false);

        // 4) POST /api/release → 4xx, explicitly attributed to security.
        const deniedResponse = await releaseRoute.POST();
        expect(deniedResponse.status).toBe(403);
        const deniedBody = await deniedResponse.json();
        expect(deniedBody.denied).toBe(true);
        expect(deniedBody.securityBlocked).toBe(true);
        expect(deniedBody.blockingFindings).toHaveLength(1);
        expect(deniedBody.blockingFindings[0].id).toBe("finding-sqli-1");

        // No release row should have been written to the real DB.
        const releasesAfterDenial = await db.select().from(schema.releases);
        expect(releasesAfterDenial).toHaveLength(0);

        // 5) "Fixed fixture": a newer review ran, found no critical/high
        //    findings — this is what a clean rerun after the fix looks like.
        await db.insert(schema.securityReviews).values({
          projectId: project.id,
          reviewId: "review-2-fixed",
          mode: "standard",
          reviewers: "claude",
          startedAt: new Date("2026-09-23T11:00:00Z"),
          completedAt: new Date("2026-09-23T11:01:00Z"),
          overallScore: 100,
          findingCount: 0,
          criticalCount: 0,
          highCount: 0,
          mediumCount: 0,
          lowCount: 0,
        });

        const unlockedSnapshot = await buildSnapshot(project.id);
        expect(unlockedSnapshot.dod.find((d) => d.key === "security-review")?.done).toBe(true);
        expect(unlockedSnapshot.ready).toBe(true);

        const allowedResponse = await releaseRoute.POST();
        expect(allowedResponse.status).toBe(200);
        const allowedBody = await allowedResponse.json();
        expect(allowedBody.denied).toBe(false);
        expect(allowedBody.release).toBeTruthy();

        // The release really landed in Postgres.
        const releasesAfterSuccess = await db
          .select()
          .from(schema.releases)
          .where(eq(schema.releases.projectId, project.id));
        expect(releasesAfterSuccess).toHaveLength(1);
      },
      30_000,
    );
  },
);

if (!TEST_DATABASE_URL) {
  describe("FO-3 (B): real-Postgres release integration test", () => {
    it.skip(
      "[SKIP — no TEST_DATABASE_URL] not run against a real database in this environment; " +
        "set TEST_DATABASE_URL=postgres://…/finishops_test to exercise it",
      () => {},
    );
  });
}

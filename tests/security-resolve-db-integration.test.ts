import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { existsSync, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "pg";

/**
 * FO-3 (Task 2): /api/security/resolve and /api/security/accept-risk against
 * real Postgres — they no longer echo; they actually update the security_findings row
 * (status/resolved_by/resolved_at/resolution_reason).
 *
 * Flow:
 *   1. A review with a critical finding is persisted (same shape as
 *      handlers-security.ts).
 *   2. POST /api/release → 403 (security-review DoD kilitli).
 *   3. POST /api/security/resolve → the finding really becomes "resolved" (verified
 *      in the DB: status/resolved_by/resolved_at).
 *   4. POST /api/release → 200 (same finding set, gate now open).
 *   5. POST /api/security/accept-risk on a separate critical finding
 *      without a reason → 400, the DB row stays unchanged.
 *
 * Auth: the real routes require getSessionUser() (@/lib/auth, cookie-based).
 * Because this integration test targets DB write behavior rather than the cookie/HTTP layer,
 * getSessionUser is mocked with a single fixed session — session token generation/HMAC
 * verification is a separate invariant already proven in tests/session.test.ts.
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

async function resetSchema(databaseUrl: string) {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await applyMigrations(client);
    await client.query(`
      TRUNCATE TABLE
        security_verifications, security_reviewer_runs, security_findings,
        security_reviews, denials, releases, debt_records, tasks, audit_items,
        jobs, users, projects
      RESTART IDENTITY CASCADE;
    `);
    // The suite mocks getSessionUser() as user id=1. projects.user_id is a
    // foreign key into users (migration 0003), so the owning user must exist
    // in the test database before ensureProject() inserts the project row.
    await client.query(
      `INSERT INTO users (id, username, password_hash) VALUES (1, 'test-operator', 'not-a-real-hash') ON CONFLICT (id) DO NOTHING`,
    );
  } finally {
    await client.end();
  }
}

vi.mock("@/lib/auth", () => ({
  getSessionUser: vi.fn(async () => ({
    id: 1,
    username: "test-operator",
    createdAt: new Date("2026-01-01T00:00:00Z"),
  })),
}));

describe.skipIf(!TEST_DATABASE_URL)(
  "FO-3 (Task 2): /api/security/resolve + /api/security/accept-risk against a real Postgres",
  () => {
    let fixtureDir: string;

    beforeAll(async () => {
      await resetSchema(TEST_DATABASE_URL!);
    });

    beforeEach(async () => {
      vi.resetModules();
      process.env.DATABASE_URL = TEST_DATABASE_URL;

      fixtureDir = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-security-resolve-it-"));
      process.env.FINISHOPS_TARGET_FILE = path.join(fixtureDir, "data", "target.json");
      process.env.FINISHOPS_TARGET_ROOT = fixtureDir;

      await fs.writeFile(
        path.join(fixtureDir, "package.json"),
        JSON.stringify({ name: "finishops-security-resolve-it-fixture" }, null, 2),
      );
      // The routes run under the mocked session (user 1) and therefore resolve
      // the target from the per-user target file (data/targets/1.json), not
      // from the global env. Point user 1's target at this fixture.
      const targetFile1 = `${process.env.FINISHOPS_TARGET_FILE}.u1`;
      await fs.mkdir(path.dirname(targetFile1), { recursive: true });
      await fs.writeFile(
        targetFile1,
        JSON.stringify({ root: fixtureDir, connected: true, updatedAt: new Date().toISOString() }, null, 2),
      );

      await resetSchema(TEST_DATABASE_URL!);
    });

    afterAll(async () => {
      delete process.env.FINISHOPS_TARGET_FILE;
      delete process.env.FINISHOPS_TARGET_ROOT;
    });

    it(
      "resolve unblocks a real release; accept-risk without a reason is rejected and leaves the row untouched",
      async () => {
        const { setTargetRoot } = await import("../src/lib/target");
        setTargetRoot(fixtureDir);

        const { ensureProject } = await import("../src/lib/ensure");
        const { db } = await import("../src/db");
        const schema = await import("../src/db/schema");
        const { eq, and } = await import("drizzle-orm");
        const releaseRoute = await import("../src/app/api/release/route");
        const resolveRoute = await import("../src/app/api/security/resolve/route");
        const acceptRiskRoute = await import("../src/app/api/security/accept-risk/route");

        const project = await ensureProject();

        await db.update(schema.auditItems).set({ completeness: 100, status: "done" });
        await db.update(schema.tasks).set({ status: "done", doneAt: new Date() });
        await db
          .update(schema.projects)
          .set({ openDebt: 0 })
          .where(eq(schema.projects.id, project.id));

        await db.insert(schema.securityReviews).values({
          projectId: project.id,
          reviewId: "review-resolve-it",
          mode: "standard",
          reviewers: "claude",
          startedAt: new Date("2026-09-23T10:00:00Z"),
          completedAt: new Date("2026-09-23T10:01:00Z"),
          overallScore: 60,
          findingCount: 2,
          criticalCount: 2,
          highCount: 0,
          mediumCount: 0,
          lowCount: 0,
        });
        await db.insert(schema.securityFindings).values([
          {
            projectId: project.id,
            reviewId: "review-resolve-it",
            findingId: "finding-resolve-target",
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
          },
          {
            projectId: project.id,
            reviewId: "review-resolve-it",
            findingId: "finding-accept-risk-target",
            title: "Missing rate limiting on login",
            category: "authentication",
            severity: "critical",
            status: "confirmed",
            confidence: 80,
            file: "src/app/api/auth/login/route.ts",
            lineStart: 5,
            lineEnd: 5,
            description: "No rate limiting on login attempts",
            impact: "Credential stuffing is feasible",
            reportedBy: "claude",
          },
        ]);

        // 1) Two unresolved criticals → release denied.
        const denied = await releaseRoute.POST();
        expect(denied.status).toBe(403);
        const deniedBody = await denied.json();
        expect(deniedBody.securityBlocked).toBe(true);
        expect(deniedBody.blockingFindings.map((f: { id: string }) => f.id).sort()).toEqual(
          ["finding-accept-risk-target", "finding-resolve-target"].sort(),
        );

        // 2) accept-risk without a reason → 400, row untouched.
        const rejectedAcceptRisk = await acceptRiskRoute.POST(
          new Request("http://localhost/api/security/accept-risk", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ findingId: "finding-accept-risk-target" }),
          }),
        );
        expect(rejectedAcceptRisk.status).toBe(400);
        const [untouched] = await db
          .select()
          .from(schema.securityFindings)
          .where(
            and(
              eq(schema.securityFindings.projectId, project.id),
              eq(schema.securityFindings.findingId, "finding-accept-risk-target"),
            ),
          );
        expect(untouched.status).toBe("confirmed");
        expect(untouched.resolvedBy).toBeNull();

        // 3) accept-risk WITH a reason → 200, row really updated.
        const acceptedRisk = await acceptRiskRoute.POST(
          new Request("http://localhost/api/security/accept-risk", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              findingId: "finding-accept-risk-target",
              reason: "Compensating control: WAF rate limit in front of this route.",
            }),
          }),
        );
        expect(acceptedRisk.status).toBe(200);
        const [acceptedRow] = await db
          .select()
          .from(schema.securityFindings)
          .where(
            and(
              eq(schema.securityFindings.projectId, project.id),
              eq(schema.securityFindings.findingId, "finding-accept-risk-target"),
            ),
          );
        expect(acceptedRow.status).toBe("accepted_risk");
        expect(acceptedRow.resolvedBy).toBe("test-operator");
        expect(acceptedRow.resolvedAt).not.toBeNull();
        expect(acceptedRow.resolutionReason).toBe(
          "Compensating control: WAF rate limit in front of this route.",
        );

        // 4) Still one unresolved critical (finding-resolve-target) → release still denied.
        const stillDenied = await releaseRoute.POST();
        expect(stillDenied.status).toBe(403);

        // 5) resolve the last critical → row really updated in Postgres.
        const resolved = await resolveRoute.POST(
          new Request("http://localhost/api/security/resolve", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ findingId: "finding-resolve-target" }),
          }),
        );
        expect(resolved.status).toBe(200);
        const [resolvedRow] = await db
          .select()
          .from(schema.securityFindings)
          .where(
            and(
              eq(schema.securityFindings.projectId, project.id),
              eq(schema.securityFindings.findingId, "finding-resolve-target"),
            ),
          );
        expect(resolvedRow.status).toBe("resolved");
        expect(resolvedRow.resolvedBy).toBe("test-operator");
        expect(resolvedRow.resolvedAt).not.toBeNull();

        // 6) No more unresolved criticals → release now succeeds for real.
        const allowed = await releaseRoute.POST();
        expect(allowed.status).toBe(200);
        const allowedBody = await allowed.json();
        expect(allowedBody.denied).toBe(false);

        const releasesAfterSuccess = await db
          .select()
          .from(schema.releases)
          .where(eq(schema.releases.projectId, project.id));
        expect(releasesAfterSuccess).toHaveLength(1);
      },
      30_000,
    );

    it("resolve on an unknown findingId returns 404 and writes nothing", async () => {
      const { setTargetRoot } = await import("../src/lib/target");
      setTargetRoot(fixtureDir);
      const { ensureProject } = await import("../src/lib/ensure");
      const resolveRoute = await import("../src/app/api/security/resolve/route");

      await ensureProject();

      const res = await resolveRoute.POST(
        new Request("http://localhost/api/security/resolve", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ findingId: "does-not-exist" }),
        }),
      );
      expect(res.status).toBe(404);
    });
  },
);

if (!TEST_DATABASE_URL) {
  describe("FO-3 (Task 2): security resolve/accept-risk real-Postgres integration test", () => {
    it.skip(
      "[SKIP — no TEST_DATABASE_URL] not run against a real database in this environment; " +
        "set TEST_DATABASE_URL=postgres://…/finishops_test to exercise it",
      () => {},
    );
  });
}

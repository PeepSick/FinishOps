import { describe, it, expect, beforeAll, vi } from "vitest";
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { eq } from "drizzle-orm";

/**
 * FO: the security review the DoD "security-review" gate reads must be written
 * by BOTH entry points. The security_review job always persisted its result;
 * POST /api/security/review used to return findings as JSON and never insert a
 * row, so the gate reported "never ran" no matter how many reviews a user ran
 * from the Security page. `persistSecurityReview` is the single writer both
 * paths now share — this test proves what it writes is exactly what
 * `loadLatestSecurityState` (and therefore computeDod) reads back.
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

if (TEST_DATABASE_URL) assertSafeTestDbName(TEST_DATABASE_URL);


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
  } finally {
    await client.end();
  }
}

function reviewFixture(projectId: number, overrides: Record<string, unknown> = {}) {
  return {
    id: `rev-${Math.random().toString(36).slice(2, 8)}`,
    projectId,
    mode: "standard" as const,
    reviewers: ["ollama"],
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    overallScore: 42,
    findingCount: 1,
    criticalCount: 1,
    highCount: 0,
    mediumCount: 0,
    lowCount: 0,
    ...overrides,
  };
}

function findingFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "f-1",
    title: "Command injection via exec()",
    category: "injection",
    severity: "critical" as const,
    status: "new" as const,
    confidence: 90,
    location: { file: "src/lib/exec.ts", lineStart: 12, lineEnd: 12 },
    description: "user input reaches a shell",
    impact: "arbitrary command execution",
    evidence: "req.query.cmd -> exec()",
    reportedBy: ["ollama"],
    verifiedBy: [],
    relatedFindings: [],
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe.skipIf(!TEST_DATABASE_URL)("persistSecurityReview -> DoD security state", () => {
  beforeAll(async () => {
    await resetSchema(TEST_DATABASE_URL!);
  });

  it("makes a review visible to loadLatestSecurityState and flips the DoD gate", async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    vi.resetModules();

    const { persistSecurityReview, loadLatestSecurityState } = await import("../src/lib/security/store");
    const { computeDod } = await import("../src/lib/ops");
    const { db } = await import("@/db");
    const { projects, securityFindings } = await import("@/db/schema");

    const [project] = await db
      .insert(projects)
      .values({ slug: "demo", name: "Demo", repo: "local/demo", tagline: "integration" })
      .returning();

    // Nothing persisted yet: the gate must not silently pass.
    const before = await loadLatestSecurityState(project.id);
    expect(before.reviewRan).toBe(false);
    expect(computeDod([], before).find((i) => i.key === "security-review")!.done).toBe(false);

    const finding = findingFixture();
    await persistSecurityReview(project.id, {
      review: reviewFixture(project.id),
      findings: [finding],
      reviewerResults: [
        {
          reviewer: "ollama",
          findings: [finding],
          reviewTime: 1234,
          provenance: { adapter: "ollama", model: "llama3.1:8b", modelProvider: "Ollama" },
        },
      ],
    });

    const after = await loadLatestSecurityState(project.id);
    expect(after.reviewRan).toBe(true);
    expect(after.latestReview?.overallScore).toBe(42);
    expect(after.findings).toHaveLength(1);
    expect(after.findings[0]).toMatchObject({
      id: "f-1",
      severity: "critical",
      status: "new",
      location: { file: "src/lib/exec.ts", lineStart: 12, lineEnd: 12 },
      reportedBy: ["ollama"],
    });

    // An unresolved critical finding keeps the release locked.
    expect(computeDod([], after).find((i) => i.key === "security-review")!.done).toBe(false);

    // Once resolved the same review unlocks the gate.
    await db
      .update(securityFindings)
      .set({ status: "resolved", resolvedBy: "test-operator", resolvedAt: new Date() })
      .where(eq(securityFindings.findingId, "f-1"));

    const resolved = await loadLatestSecurityState(project.id);
    expect(computeDod([], resolved).find((i) => i.key === "security-review")!.done).toBe(true);
  });
});

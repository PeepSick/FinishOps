import { describe, it, expect } from "vitest";
import { findingRowToFinding, reviewRowToRun } from "../src/lib/security/store";

// Pure row → domain-object mappers used by the /api/security/findings route
// and buildSnapshot() to turn persisted `security_findings` / `security_reviews`
// rows (src/db/schema.ts) back into the SecurityFinding / SecurityReviewRun
// shapes the rest of the app (readiness-score.ts, verification-engine.ts)
// already expects. These replace the hardcoded `mockFindings: [] ` that used
// to make /api/security/findings always report zero findings regardless of
// what security_review jobs actually persisted.

describe("security/store.ts row mappers", () => {
  describe("findingRowToFinding", () => {
    it("splits comma-separated reportedBy/verifiedBy/relatedFindings back into arrays", () => {
      const row = {
        id: 1,
        projectId: 1,
        reviewId: "rev-1",
        findingId: "f-abc123",
        title: "Command injection via exec()",
        category: "injection",
        severity: "critical",
        status: "confirmed",
        confidence: 92,
        file: "src/lib/github.ts",
        lineStart: 44,
        lineEnd: 44,
        description: "exec(`git ${args}`) allows shell injection",
        impact: "Arbitrary command execution",
        evidence: "commit/tag messages flow into a shell string",
        reportedBy: "claude,codex",
        verifiedBy: "gemini",
        relatedFindings: "f-def456,f-ghi789",
        createdAt: new Date("2026-09-23T00:00:00Z"),
      } as unknown as Parameters<typeof findingRowToFinding>[0];

      const finding = findingRowToFinding(row);

      expect(finding.id).toBe("f-abc123");
      expect(finding.reportedBy).toEqual(["claude", "codex"]);
      expect(finding.verifiedBy).toEqual(["gemini"]);
      expect(finding.relatedFindings).toEqual(["f-def456", "f-ghi789"]);
      expect(finding.location).toEqual({ file: "src/lib/github.ts", lineStart: 44, lineEnd: 44 });
      expect(finding.severity).toBe("critical");
      expect(finding.status).toBe("confirmed");
    });

    it("produces empty arrays (not ['']) for empty comma-separated columns", () => {
      const row = {
        id: 2,
        projectId: 1,
        reviewId: "rev-1",
        findingId: "f-new",
        title: "t",
        category: "c",
        severity: "low",
        status: "new",
        confidence: 10,
        file: "a.ts",
        lineStart: null,
        lineEnd: null,
        description: "d",
        impact: "i",
        evidence: null,
        reportedBy: "claude",
        verifiedBy: "",
        relatedFindings: "",
        createdAt: new Date(),
      } as unknown as Parameters<typeof findingRowToFinding>[0];

      const finding = findingRowToFinding(row);
      expect(finding.verifiedBy).toEqual([]);
      expect(finding.relatedFindings).toEqual([]);
      expect(finding.evidence).toBeUndefined();
    });
  });

  describe("reviewRowToRun", () => {
    it("maps a security_reviews row into a SecurityReviewRun", () => {
      const row = {
        id: 1,
        projectId: 7,
        reviewId: "rev-xyz",
        mode: "standard",
        reviewers: "claude,codex",
        startedAt: new Date("2026-09-23T10:00:00Z"),
        completedAt: new Date("2026-09-23T10:05:00Z"),
        overallScore: 60,
        findingCount: 3,
        criticalCount: 1,
        highCount: 1,
        mediumCount: 1,
        lowCount: 0,
      } as unknown as Parameters<typeof reviewRowToRun>[0];

      const run = reviewRowToRun(row);
      expect(run.id).toBe("rev-xyz");
      expect(run.projectId).toBe(7);
      expect(run.reviewers).toEqual(["claude", "codex"]);
      expect(run.criticalCount).toBe(1);
      expect(run.completedAt).toBe("2026-09-23T10:05:00.000Z");
    });
  });
});

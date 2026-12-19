import { describe, it, expect } from "vitest";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  PRIORITY_ORDER,
  TASK_SPECS,
  statusFor,
  computeScores,
  computeDod,
  buildRelease,
  DENIAL_QUOTES,
  MCP_TOOLS,
  API_ENDPOINTS,
} from "../src/lib/ops";
import type { AuditItemRow, TaskRow } from "../src/lib/types";

describe("ops.ts", () => {
  describe("CATEGORIES", () => {
    it("has 6 categories", () => {
      expect(CATEGORIES).toHaveLength(6);
    });

    it("categories sum to 100 weight", () => {
      const totalWeight = CATEGORIES.reduce((sum, c) => sum + c.weight, 0);
      expect(totalWeight).toBe(100);
    });

    it("has all required keys", () => {
      const keys = CATEGORIES.map((c) => c.key);
      expect(keys).toContain("architecture");
      expect(keys).toContain("tests");
      expect(keys).toContain("documentation");
      expect(keys).toContain("security");
      expect(keys).toContain("release");
      expect(keys).toContain("unwired");
    });
  });

  describe("CATEGORY_LABEL", () => {
    it("maps keys to labels", () => {
      expect(CATEGORY_LABEL.architecture).toBe("Architecture");
      expect(CATEGORY_LABEL.tests).toBe("Tests");
    });
  });

  describe("PRIORITY_ORDER", () => {
    it("critical is highest priority (0)", () => {
      expect(PRIORITY_ORDER.critical).toBe(0);
    });

    it("low is lowest priority (3)", () => {
      expect(PRIORITY_ORDER.low).toBe(3);
    });
  });

  describe("TASK_SPECS", () => {
    it("has multiple task specs", () => {
      expect(TASK_SPECS.length).toBeGreaterThan(0);
    });

    it("each spec has required fields", () => {
      for (const spec of TASK_SPECS) {
        expect(spec.title).toBeDefined();
        expect(spec.priority).toBeDefined();
        expect(spec.closes).toBeDefined();
        expect(spec.debt).toBeGreaterThan(0);
      }
    });

    it("critical tasks exist", () => {
      const critical = TASK_SPECS.filter((s) => s.priority === "critical");
      expect(critical.length).toBeGreaterThan(0);
    });
  });

  describe("statusFor", () => {
    it("returns done for 100", () => {
      expect(statusFor(100)).toBe("done");
    });

    it("returns present for 90", () => {
      expect(statusFor(90)).toBe("present");
    });

    it("returns partial for 50", () => {
      expect(statusFor(50)).toBe("partial");
    });

    it("returns missing for 0", () => {
      expect(statusFor(0)).toBe("missing");
    });
  });

  describe("computeScores", () => {
    it("returns 0 for empty items", () => {
      const scores = computeScores([]);
      expect(scores.overall).toBe(0);
    });

    it("calculates weighted average", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "test", label: "Test", category: "tests", status: "done", completeness: 100, detail: null },
      ];
      const scores = computeScores(items);
      expect(scores.categories.tests).toBe(100);
    });

    it("handles multiple items in same category", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "test1", label: "Test 1", category: "tests", status: "done", completeness: 80, detail: null },
        { id: 2, key: "test2", label: "Test 2", category: "tests", status: "done", completeness: 100, detail: null },
      ];
      const scores = computeScores(items);
      expect(scores.categories.tests).toBe(90);
    });
  });

  describe("computeDod", () => {
    it("returns 10 DoD items (verification + USB+ skill-trust)", () => {
      const dod = computeDod([]);
      expect(dod).toHaveLength(10);
      expect(dod.map((d) => d.key)).toContain("skill-trust");
    });

    it("unwired-code is not done when unwired findings are unresolved", () => {
      const dod = computeDod([]);
      const unwired = dod.find((d) => d.key === "unwired-code");
      expect(unwired?.done).toBe(false);
    });

    it("unwired-code is done when unwired-modules, orphan-routes and mock-high are 100", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "unwired-modules", label: "Unwired Modules", category: "unwired", status: "done", completeness: 100, detail: null },
        { id: 2, key: "orphan-routes", label: "Orphan API Routes", category: "unwired", status: "done", completeness: 100, detail: null },
        { id: 3, key: "mock-high", label: "Unwired Work (mock-detector)", category: "unwired", status: "done", completeness: 100, detail: null },
      ];
      const dod = computeDod(items);
      const unwired = dod.find((d) => d.key === "unwired-code");
      expect(unwired?.done).toBe(true);
    });

    it("unwired-code is not done when mock-detector high findings are unresolved", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "unwired-modules", label: "Unwired Modules", category: "unwired", status: "done", completeness: 100, detail: null },
        { id: 2, key: "orphan-routes", label: "Orphan API Routes", category: "unwired", status: "done", completeness: 100, detail: null },
        { id: 3, key: "mock-high", label: "Unwired Work (mock-detector)", category: "unwired", status: "partial", completeness: 76, detail: null },
      ];
      const dod = computeDod(items);
      expect(dod.find((d) => d.key === "unwired-code")?.done).toBe(false);
    });

    describe("skill-trust gate (USB+ Trust Layer)", () => {
      it("is done/out-of-scope when the skill-trust item is absent", () => {
        const gate = computeDod([]).find((d) => d.key === "skill-trust");
        expect(gate?.done).toBe(true);
        expect(gate?.note).toMatch(/not scanned yet/);
      });

      it("is done when the item is 100 (clean or out of scope)", () => {
        const items: AuditItemRow[] = [
          { id: 1, key: "skill-trust", label: "Skill/MCP Trust (USB+)", category: "security", status: "done", completeness: 100, detail: null },
        ];
        expect(computeDod(items).find((d) => d.key === "skill-trust")?.done).toBe(true);
      });

      it("blocks when USB+ found a contract violation (score < 80)", () => {
        const items: AuditItemRow[] = [
          { id: 1, key: "skill-trust", label: "Skill/MCP Trust (USB+)", category: "security", status: "partial", completeness: 75, detail: null },
        ];
        const gate = computeDod(items).find((d) => d.key === "skill-trust");
        expect(gate?.done).toBe(false);
        expect(gate?.note).toMatch(/release locked/);
      });

      it("does not block for advisory-only medium/low warnings (score >= 80)", () => {
        const items: AuditItemRow[] = [
          { id: 1, key: "skill-trust", label: "Skill/MCP Trust (USB+)", category: "security", status: "partial", completeness: 98, detail: null },
        ];
        const gate = computeDod(items).find((d) => d.key === "skill-trust");
        expect(gate?.done).toBe(true);
        expect(gate?.note).toMatch(/advisory/);
      });
    });

    it("empty category is NOT vacuously done (length > 0 required)", () => {
      const dod = computeDod([]);
      expect(dod.find((d) => d.key === "tests")?.done).toBe(false);
      expect(dod.find((d) => d.key === "docs")?.done).toBe(false);
      expect(dod.find((d) => d.key === "security")?.done).toBe(false);
    });

    it("feature is always done", () => {
      const dod = computeDod([]);
      const feature = dod.find((d) => d.key === "feature");
      expect(feature?.done).toBe(true);
    });

    it("tests are done when all test items >= 80%", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "unit-tests", label: "Unit Tests", category: "tests", status: "done", completeness: 100, detail: null },
      ];
      const dod = computeDod(items);
      const tests = dod.find((d) => d.key === "tests");
      expect(tests?.done).toBe(true);
    });

    it("tests are not done when items < 80%", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "unit-tests", label: "Unit Tests", category: "tests", status: "partial", completeness: 50, detail: null },
      ];
      const dod = computeDod(items);
      const tests = dod.find((d) => d.key === "tests");
      expect(tests?.done).toBe(false);
    });

    describe("security-review gate (FO-3: real persisted findings, not a mock)", () => {
      const finding = (overrides: Partial<import("../src/lib/security/types").SecurityFinding> = {}) => ({
        id: "f1",
        title: "SQL injection",
        category: "injection",
        severity: "critical" as const,
        status: "confirmed" as const,
        confidence: 90,
        location: { file: "src/x.ts" },
        description: "…",
        impact: "…",
        reportedBy: ["claude"],
        verifiedBy: [],
        relatedFindings: [],
        createdAt: new Date().toISOString(),
        ...overrides,
      });

      it("is not done when no security review has ever run (default state) — does not silently pass", () => {
        const dod = computeDod([]);
        const gate = dod.find((d) => d.key === "security-review");
        expect(gate?.done).toBe(false);
        expect(gate?.note).toMatch(/never run/);
      });

      it("is not done when the latest review has an unresolved critical finding", () => {
        const dod = computeDod([], { reviewRan: true, findings: [finding()] });
        const gate = dod.find((d) => d.key === "security-review");
        expect(gate?.done).toBe(false);
        expect(gate?.note).toMatch(/critical/);
      });

      it("is done when a review ran and found no unresolved critical findings", () => {
        const dod = computeDod([], {
          reviewRan: true,
          findings: [finding({ severity: "high" })],
        });
        const gate = dod.find((d) => d.key === "security-review");
        expect(gate?.done).toBe(true);
      });

      it("is done when the only critical finding has been resolved", () => {
        const dod = computeDod([], {
          reviewRan: true,
          findings: [finding({ status: "resolved" })],
        });
        const gate = dod.find((d) => d.key === "security-review");
        expect(gate?.done).toBe(true);
      });
    });
  });

  describe("buildRelease", () => {
    it("creates v1.0.0 for first release", () => {
      const project = { name: "Test Project" };
      const doneTasks: TaskRow[] = [];
      const release = buildRelease(project, doneTasks, 0);
      expect(release.version).toBe("v1.0.0");
      expect(release.tag).toBe("v1.0.0");
    });

    it("increments version for subsequent releases", () => {
      const project = { name: "Test Project" };
      const doneTasks: TaskRow[] = [];
      const release = buildRelease(project, doneTasks, 2);
      expect(release.version).toBe("v1.2.0");
    });

    it("includes project name in notes", () => {
      const project = { name: "My Project" };
      const doneTasks: TaskRow[] = [];
      const release = buildRelease(project, doneTasks, 0);
      expect(release.notes).toContain("My Project");
    });
  });

  describe("DENIAL_QUOTES", () => {
    it("has multiple quotes", () => {
      expect(DENIAL_QUOTES.length).toBeGreaterThan(0);
    });

    it("all quotes are strings", () => {
      for (const quote of DENIAL_QUOTES) {
        expect(typeof quote).toBe("string");
      }
    });
  });

  describe("MCP_TOOLS", () => {
    it("has multiple tools", () => {
      expect(MCP_TOOLS.length).toBeGreaterThan(0);
    });

    it("each tool has name and desc", () => {
      for (const tool of MCP_TOOLS) {
        expect(tool.name).toBeDefined();
        expect(tool.desc).toBeDefined();
      }
    });
  });

  describe("API_ENDPOINTS", () => {
    it("has multiple endpoints", () => {
      expect(API_ENDPOINTS.length).toBeGreaterThan(0);
    });

    it("each endpoint has method, path, and desc", () => {
      for (const endpoint of API_ENDPOINTS) {
        expect(endpoint.method).toBeDefined();
        expect(endpoint.path).toBeDefined();
        expect(endpoint.desc).toBeDefined();
      }
    });

    it("has both GET and POST methods", () => {
      const methods = API_ENDPOINTS.map((e) => e.method);
      expect(methods).toContain("GET");
      expect(methods).toContain("POST");
    });
  });
});

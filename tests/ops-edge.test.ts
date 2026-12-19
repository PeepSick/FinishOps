import { describe, it, expect } from "vitest";
import {
  statusFor,
  computeScores,
  computeDod,
  softCompleteness,
  DOD_CATEGORY_MIN,
  buildRelease,
  buildAuditLog,
  CATEGORIES,
  TASK_SPECS,
  DENIAL_QUOTES,
} from "../src/lib/ops";
import type { AuditItemRow, TaskRow } from "../src/lib/types";

describe("ops.ts edge cases", () => {
  describe("softCompleteness (saturation-preventing penalty)", () => {
    it("returns 100 for zero points and always stays above 0 for positive points", () => {
      expect(softCompleteness(0, 10)).toBe(100);
      expect(softCompleteness(1, 10)).toBe(93);
      expect(softCompleteness(1000, 10)).toBe(5);
    });

    it("keeps large counts distinguishable instead of clamping both to 0", () => {
      const nine = softCompleteness(9, 10);
      const fiftyFive = softCompleteness(55, 10);
      expect(nine).toBeGreaterThan(fiftyFive);
      expect(fiftyFive).toBeGreaterThan(0);
    });
  });

  describe("DoD policy constants", () => {
    it("category gate is 80 while statusFor labels >=90 as present", () => {
      expect(DOD_CATEGORY_MIN).toBe(80);
      expect(statusFor(80)).toBe("partial");
      expect(statusFor(90)).toBe("present");
    });
  });

  describe("statusFor", () => {
    it("returns done for values > 100", () => {
      expect(statusFor(150)).toBe("done");
    });

    it("returns present for 91", () => {
      expect(statusFor(91)).toBe("present");
    });

    it("returns missing for 0", () => {
      expect(statusFor(0)).toBe("missing");
    });

    it("returns partial for 1", () => {
      expect(statusFor(1)).toBe("partial");
    });

    it("returns partial for 89", () => {
      expect(statusFor(89)).toBe("partial");
    });

    it("returns present exactly at 90", () => {
      expect(statusFor(90)).toBe("present");
    });
  });

  describe("computeScores", () => {
    it("returns 0 overall for items with 0 completeness", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "a", label: "A", category: "tests", status: "missing", completeness: 0, detail: null },
      ];
      expect(computeScores(items).overall).toBe(0);
    });

    it("returns 100 overall for all items at 100", () => {
      const items: AuditItemRow[] = CATEGORIES.map((c, i) => ({
        id: i + 1,
        key: c.key,
        label: c.label,
        category: c.key as AuditItemRow["category"],
        status: "done" as const,
        completeness: 100,
        detail: null,
      }));
      expect(computeScores(items).overall).toBe(100);
    });

    it("handles mixed categories with different scores", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "a", label: "A", category: "architecture", status: "done", completeness: 100, detail: null },
        { id: 2, key: "b", label: "B", category: "tests", status: "partial", completeness: 50, detail: null },
        { id: 3, key: "c", label: "C", category: "documentation", status: "done", completeness: 100, detail: null },
        { id: 4, key: "d", label: "D", category: "security", status: "missing", completeness: 0, detail: null },
        { id: 5, key: "e", label: "E", category: "release", status: "done", completeness: 100, detail: null },
      ];
      const scores = computeScores(items);
      expect(scores.categories.architecture).toBe(100);
      expect(scores.categories.tests).toBe(50);
      expect(scores.categories.documentation).toBe(100);
      expect(scores.categories.security).toBe(0);
      expect(scores.categories.release).toBe(100);
      expect(scores.overall).toBeGreaterThan(0);
    });

    it("returns 0 for categories with no items", () => {
      const items: AuditItemRow[] = [];
      const scores = computeScores(items);
      for (const cat of CATEGORIES) {
        expect(scores.categories[cat.key]).toBe(0);
      }
    });
  });

  describe("computeDod", () => {
    it("feature is always done regardless of items", () => {
      const dod = computeDod([]);
      expect(dod.find((d) => d.key === "feature")?.done).toBe(true);
    });

    it("tests done when all test items at 100", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "unit-tests", label: "Unit", category: "tests", status: "done", completeness: 100, detail: null },
        { id: 2, key: "integration-tests", label: "Int", category: "tests", status: "done", completeness: 100, detail: null },
      ];
      expect(computeDod(items).find((d) => d.key === "tests")?.done).toBe(true);
    });

    it("tests not done when one test item below 80", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "unit-tests", label: "Unit", category: "tests", status: "done", completeness: 100, detail: null },
        { id: 2, key: "integration-tests", label: "Int", category: "tests", status: "partial", completeness: 60, detail: null },
      ];
      expect(computeDod(items).find((d) => d.key === "tests")?.done).toBe(false);
    });

    it("benchmark done when benchmark-report at 100", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "benchmark-report", label: "Bench", category: "release", status: "done", completeness: 100, detail: null },
      ];
      expect(computeDod(items).find((d) => d.key === "benchmark")?.done).toBe(true);
    });

    it("benchmark not done when benchmark-report below 100", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "benchmark-report", label: "Bench", category: "release", status: "partial", completeness: 50, detail: null },
      ];
      expect(computeDod(items).find((d) => d.key === "benchmark")?.done).toBe(false);
    });

    it("release-notes done when release-notes key at 100", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "release-notes", label: "RN", category: "release", status: "done", completeness: 100, detail: null },
      ];
      expect(computeDod(items).find((d) => d.key === "release-notes")?.done).toBe(true);
    });

    it("all 10 items returned (verification + USB+ skill-trust added)", () => {
      expect(computeDod([])).toHaveLength(10);
    });

    it("verification: not configured -> done=true (does not lock release), note says so", () => {
      const dod = computeDod([], undefined, { configured: false, ran: false });
      const item = dod.find((d) => d.key === "verification");
      expect(item?.done).toBe(true);
      expect(item?.note).toMatch(/not configured/);
    });

    it("verification: configured but never ran -> done=false", () => {
      const dod = computeDod([], undefined, { configured: true, ran: false });
      expect(dod.find((d) => d.key === "verification")?.done).toBe(false);
    });

    it("verification: configured, ran, status=passed -> done=true", () => {
      const dod = computeDod([], undefined, { configured: true, ran: true, status: "passed" });
      expect(dod.find((d) => d.key === "verification")?.done).toBe(true);
    });

    it("verification: configured, ran, status=failed -> done=false", () => {
      const dod = computeDod([], undefined, { configured: true, ran: true, status: "failed" });
      expect(dod.find((d) => d.key === "verification")?.done).toBe(false);
    });

    it("verification: configured, unreachable (error set) -> done=false, error surfaced in note", () => {
      const dod = computeDod([], undefined, {
        configured: true,
        ran: true,
        status: "failed",
        error: "Could not reach Verification Engine: ECONNREFUSED",
      });
      const item = dod.find((d) => d.key === "verification");
      expect(item?.done).toBe(false);
      expect(item?.note).toMatch(/ECONNREFUSED/);
    });
  });

  describe("buildRelease", () => {
    it("first release is v1.0.0", () => {
      expect(buildRelease({ name: "P" }, [], 0).version).toBe("v1.0.0");
    });

    it("second release is v1.1.0", () => {
      expect(buildRelease({ name: "P" }, [], 1).version).toBe("v1.1.0");
    });

    it("release notes include task titles", () => {
      const tasks: TaskRow[] = [
        { id: 1, title: "Fix bug", priority: "high", category: "tests", auditKey: "k", targets: "", debt: 2, status: "done", order: 0, doneAt: null },
      ];
      const release = buildRelease({ name: "P" }, tasks, 0);
      expect(release.notes).toContain("Fix bug");
    });

    it("changelog includes version", () => {
      const release = buildRelease({ name: "P" }, [], 0);
      expect(release.changelog).toContain("[1.0.0]");
    });

    it("headline differs for first vs subsequent releases", () => {
      const first = buildRelease({ name: "P" }, [], 0);
      const second = buildRelease({ name: "P" }, [], 1);
      expect(first.headline).not.toBe(second.headline);
    });

    it("totalDebt sums task debts", () => {
      const tasks: TaskRow[] = [
        { id: 1, title: "A", priority: "high", category: "tests", auditKey: "k", targets: "", debt: 3, status: "done", order: 0, doneAt: null },
        { id: 2, title: "B", priority: "low", category: "docs", auditKey: "k2", targets: "", debt: 1, status: "done", order: 0, doneAt: null },
      ];
      const release = buildRelease({ name: "P" }, tasks, 0);
      expect(release.notes).toContain("4 technical debt");
    });
  });

  describe("buildAuditLog", () => {
    it("returns array of LogLines", () => {
      const items: AuditItemRow[] = [];
      const log = buildAuditLog("test-repo", items, 10);
      expect(Array.isArray(log)).toBe(true);
      expect(log.length).toBeGreaterThan(0);
    });

    it("each line has ts, level, msg", () => {
      const log = buildAuditLog("repo", [], 0);
      for (const line of log) {
        expect(line.ts).toBeDefined();
        expect(line.level).toBeDefined();
        expect(line.msg).toBeDefined();
      }
    });

    it("includes repo name in first line", () => {
      const log = buildAuditLog("my-project", [], 5);
      expect(log[0].msg).toContain("my-project");
    });

    it("includes file count", () => {
      const log = buildAuditLog("repo", [], 42);
      expect(log.some((l) => l.msg.includes("42"))).toBe(true);
    });

    it("marks done items as ok level", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "readme", label: "README", category: "documentation", status: "done", completeness: 100, detail: null },
      ];
      const log = buildAuditLog("repo", items, 1);
      const readmeLine = log.find((l) => l.msg.includes("README"));
      expect(readmeLine?.level).toBe("ok");
    });

    it("marks missing items as fail level", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "docker", label: "Docker", category: "release", status: "missing", completeness: 0, detail: null },
      ];
      const log = buildAuditLog("repo", items, 1);
      const dockerLine = log.find((l) => l.msg.includes("Docker"));
      expect(dockerLine?.level).toBe("fail");
    });

    it("marks partial items as warn level", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "tests", label: "Tests", category: "tests", status: "partial", completeness: 50, detail: "eksik" },
      ];
      const log = buildAuditLog("repo", items, 1);
      const testLine = log.find((l) => l.msg.includes("Tests"));
      expect(testLine?.level).toBe("warn");
    });

    it("last line is summary", () => {
      const items: AuditItemRow[] = [
        { id: 1, key: "a", label: "A", category: "tests", status: "done", completeness: 100, detail: null },
        { id: 2, key: "b", label: "B", category: "tests", status: "missing", completeness: 0, detail: null },
      ];
      const log = buildAuditLog("repo", items, 2);
      const last = log[log.length - 1];
      expect(last.level).toBe("done");
      expect(last.msg).toContain("audit complete");
    });
  });

  describe("TASK_SPECS", () => {
    it("has 16 task specs (mock-detector + USB+ trust tasks added)", () => {
      expect(TASK_SPECS).toHaveLength(16);
    });

    it("each closes array is non-empty", () => {
      for (const spec of TASK_SPECS) {
        expect(spec.closes.length).toBeGreaterThan(0);
      }
    });

    it("has specs for all priorities", () => {
      const priorities = new Set(TASK_SPECS.map((s) => s.priority));
      expect(priorities.has("critical")).toBe(true);
      expect(priorities.has("high")).toBe(true);
      expect(priorities.has("medium")).toBe(true);
      expect(priorities.has("low")).toBe(true);
    });
  });

  describe("DENIAL_QUOTES", () => {
    it("has 7 quotes", () => {
      expect(DENIAL_QUOTES).toHaveLength(7);
    });

    it("contains English quotes without Turkish characters", () => {
      const hasTurkish = DENIAL_QUOTES.some((q) => /[çğıöşüÇĞİÖŞÜ]/.test(q));
      const hasEnglish = DENIAL_QUOTES.some((q) => /^[A-Z]/.test(q));
      expect(hasTurkish).toBe(false);
      expect(hasEnglish).toBe(true);
    });
  });
});

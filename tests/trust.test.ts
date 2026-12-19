import { describe, it, expect } from "vitest";
import {
  RELEASE_TRUST_SIGNALS,
  buildDoneKeys,
  computeReleaseTrust,
  computeReleaseTrustFromState,
  impactedSignalsForTargets,
  type TrustInputItem,
  type TrustInputTask,
} from "../src/lib/trust";

describe("trust.ts", () => {
  describe("RELEASE_TRUST_SIGNALS", () => {
    it("has 9 signals", () => {
      expect(RELEASE_TRUST_SIGNALS).toHaveLength(9);
    });

    it("each signal has required fields", () => {
      for (const signal of RELEASE_TRUST_SIGNALS) {
        expect(signal.id).toBeDefined();
        expect(signal.label).toBeDefined();
        expect(signal.weight).toBeGreaterThan(0);
        expect(signal.doneKeys.length).toBeGreaterThan(0);
        expect(signal.impactNote).toBeDefined();
        expect(signal.doneNote).toBeDefined();
        expect(signal.reasons.length).toBeGreaterThan(0);
      }
    });

    it("weights sum to reasonable total", () => {
      const total = RELEASE_TRUST_SIGNALS.reduce((sum, s) => sum + s.weight, 0);
      expect(total).toBe(100);
    });

    it("all signal ids are unique", () => {
      const ids = RELEASE_TRUST_SIGNALS.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe("buildDoneKeys", () => {
    it("returns empty set for empty inputs", () => {
      const result = buildDoneKeys([], []);
      expect(result.size).toBe(0);
    });

    it("collects keys from done tasks via targets", () => {
      const tasks: TrustInputTask[] = [
        { auditKey: "readme", targets: "readme", status: "done" },
      ];
      const result = buildDoneKeys([], tasks);
      expect(result.has("readme")).toBe(true);
    });

    it("collects keys from done tasks via auditKey when targets empty", () => {
      const tasks: TrustInputTask[] = [
        { auditKey: "docker", targets: "", status: "done" },
      ];
      const result = buildDoneKeys([], tasks);
      expect(result.has("docker")).toBe(true);
    });

    it("collects comma-separated targets", () => {
      const tasks: TrustInputTask[] = [
        { auditKey: "k1", targets: "api-docs,docs-api", status: "done" },
      ];
      const result = buildDoneKeys([], tasks);
      expect(result.has("api-docs")).toBe(true);
      expect(result.has("docs-api")).toBe(true);
    });

    it("ignores queued tasks", () => {
      const tasks: TrustInputTask[] = [
        { auditKey: "readme", targets: "readme", status: "queued" },
      ];
      const result = buildDoneKeys([], tasks);
      expect(result.has("readme")).toBe(false);
    });

    it("adds keys from items with completeness >= 100", () => {
      const items: TrustInputItem[] = [
        { key: "security-md", completeness: 100 },
      ];
      const result = buildDoneKeys(items, []);
      expect(result.has("security-md")).toBe(true);
    });

    it("ignores items with completeness < 100", () => {
      const items: TrustInputItem[] = [
        { key: "security-md", completeness: 80 },
      ];
      const result = buildDoneKeys(items, []);
      expect(result.has("security-md")).toBe(false);
    });

    it("merges task and item keys", () => {
      const tasks: TrustInputTask[] = [
        { auditKey: "readme", targets: "readme", status: "done" },
      ];
      const items: TrustInputItem[] = [
        { key: "docker", completeness: 100 },
      ];
      const result = buildDoneKeys(items, tasks);
      expect(result.has("readme")).toBe(true);
      expect(result.has("docker")).toBe(true);
    });

    it("deduplicates keys from multiple sources", () => {
      const tasks: TrustInputTask[] = [
        { auditKey: "readme", targets: "readme", status: "done" },
      ];
      const items: TrustInputItem[] = [
        { key: "readme", completeness: 100 },
      ];
      const result = buildDoneKeys(items, tasks);
      expect(result.size).toBe(1);
    });
  });

  describe("computeReleaseTrust", () => {
    it("returns 100 when shipped", () => {
      expect(computeReleaseTrust(new Set(), true)).toBe(100);
    });

    it("returns 0 for empty done keys", () => {
      expect(computeReleaseTrust(new Set())).toBe(0);
    });

    it("returns 18 for readme signal only", () => {
      const keys = new Set(["readme"]);
      expect(computeReleaseTrust(keys)).toBe(18);
    });

    it("returns 15 for docker signal only", () => {
      const keys = new Set(["docker"]);
      expect(computeReleaseTrust(keys)).toBe(15);
    });

    it("sums weights of multiple completed signals", () => {
      const keys = new Set(["readme", "docker", "benchmark-report"]);
      expect(computeReleaseTrust(keys)).toBe(18 + 15 + 8);
    });

    it("caps at 100", () => {
      const allKeys = new Set(
        RELEASE_TRUST_SIGNALS.flatMap((s) => s.doneKeys),
      );
      expect(computeReleaseTrust(allKeys)).toBe(100);
    });

    it("requires all doneKeys of a signal to be present", () => {
      const keys = new Set(["api-docs"]);
      const trust = computeReleaseTrust(keys);
      expect(trust).toBe(0);
    });

    it("api-docs signal requires both api-docs and docs-api keys", () => {
      const bothKeys = new Set(["api-docs", "docs-api"]);
      expect(computeReleaseTrust(bothKeys)).toBe(12);
    });

    it("tests signal requires all three test keys", () => {
      const keys = new Set(["unit-tests", "integration-tests", "edge-cases"]);
      expect(computeReleaseTrust(keys)).toBe(5);
    });

    it("tests signal not complete with only one key", () => {
      const keys = new Set(["unit-tests"]);
      expect(computeReleaseTrust(keys)).toBe(0);
    });
  });

  describe("computeReleaseTrustFromState", () => {
    it("returns score, doneKeys, completedSignals, openSignals", () => {
      const result = computeReleaseTrustFromState({ items: [], tasks: [] });
      expect(result.score).toBeDefined();
      expect(result.doneKeys).toBeDefined();
      expect(result.completedSignals).toBeDefined();
      expect(result.openSignals).toBeDefined();
    });

    it("all signals are open when nothing is done", () => {
      const result = computeReleaseTrustFromState({ items: [], tasks: [] });
      expect(result.completedSignals).toHaveLength(0);
      expect(result.openSignals).toHaveLength(RELEASE_TRUST_SIGNALS.length);
    });

    it("returns score 100 when shipped", () => {
      const result = computeReleaseTrustFromState({ items: [], tasks: [], shipped: true });
      expect(result.score).toBe(100);
    });

    it("moves signals from open to completed as tasks are done", () => {
      const tasks: TrustInputTask[] = [
        { auditKey: "readme", targets: "readme", status: "done" },
        { auditKey: "docker", targets: "docker", status: "done" },
      ];
      const result = computeReleaseTrustFromState({ items: [], tasks });
      expect(result.completedSignals.length).toBe(2);
      const ids = result.completedSignals.map((s) => s.id);
      expect(ids).toContain("readme");
      expect(ids).toContain("docker");
    });

    it("doneKeys match completed signals", () => {
      const tasks: TrustInputTask[] = [
        { auditKey: "readme", targets: "readme", status: "done" },
      ];
      const result = computeReleaseTrustFromState({ items: [], tasks });
      expect(result.doneKeys.has("readme")).toBe(true);
    });
  });

  describe("impactedSignalsForTargets", () => {
    it("returns empty when no new signals complete", () => {
      const previous = new Set(["readme", "docker"]);
      const result = impactedSignalsForTargets(["readme"], previous);
      expect(result).toHaveLength(0);
    });

    it("returns signal when targets complete it", () => {
      const previous = new Set<string>();
      const result = impactedSignalsForTargets(["readme"], previous);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("readme");
    });

    it("returns signal when partial doneKeys completed by targets", () => {
      const previous = new Set(["api-docs"]);
      const result = impactedSignalsForTargets(["docs-api"], previous);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("api-docs");
    });

    it("does not return already completed signals", () => {
      const previous = new Set(["readme", "docker"]);
      const result = impactedSignalsForTargets(["readme"], previous);
      expect(result).toHaveLength(0);
    });

    it("handles multiple targets completing multiple signals", () => {
      const previous = new Set<string>();
      const result = impactedSignalsForTargets(["readme", "docker", "benchmark-report"], previous);
      expect(result.length).toBeGreaterThanOrEqual(3);
    });

    it("does not mutate the previous set", () => {
      const previous = new Set(["readme"]);
      impactedSignalsForTargets(["docker"], previous);
      expect(previous.has("docker")).toBe(false);
    });
  });
});

import { describe, it, expect } from "vitest";
import { scanForgottenWork } from "../src/lib/forgotten";

describe("forgotten.ts", () => {
  describe("scanForgottenWork", () => {
    it("returns a forgotten work object", async () => {
      const work = await scanForgottenWork();
      expect(work).toBeDefined();
      expect(work.score).toBeDefined();
      expect(work.forgotten).toBeDefined();
      expect(work.completed).toBeDefined();
    });

    it("score is between 0 and 100", async () => {
      const work = await scanForgottenWork();
      expect(work.score).toBeGreaterThanOrEqual(0);
      expect(work.score).toBeLessThanOrEqual(100);
    });

    it("total equals forgotten + completed", async () => {
      const work = await scanForgottenWork();
      expect(work.total).toBe(work.forgotten.length + work.completed.length);
    });

    it("forgotten is array", async () => {
      const work = await scanForgottenWork();
      expect(Array.isArray(work.forgotten)).toBe(true);
    });

    it("completed is array", async () => {
      const work = await scanForgottenWork();
      expect(Array.isArray(work.completed)).toBe(true);
    });

    it("each forgotten item has required fields", async () => {
      const work = await scanForgottenWork();
      for (const item of work.forgotten) {
        expect(item.name).toBeDefined();
        expect(item.category).toBeDefined();
        expect(typeof item.critical).toBe("boolean");
        expect(item.description).toBeDefined();
      }
    });

    it("categories are valid", async () => {
      const work = await scanForgottenWork();
      const validCategories = ["docs", "release", "publish", "announce", "quality"];
      for (const item of work.forgotten) {
        expect(validCategories).toContain(item.category);
      }
    });

    it("has log array", async () => {
      const work = await scanForgottenWork();
      expect(Array.isArray(work.log)).toBe(true);
    });

    it("log entries have timestamp and message", async () => {
      const work = await scanForgottenWork();
      for (const entry of work.log) {
        expect(entry.ts).toBeDefined();
        expect(entry.level).toBeDefined();
        expect(entry.msg).toBeDefined();
      }
    });

    it("checks for README.md", async () => {
      const work = await scanForgottenWork();
      const allItems = [...work.forgotten, ...work.completed.map((name) => ({ name }))];
      const hasReadme = allItems.some((item) => item.name === "README.md" || item.name === "README");
      expect(hasReadme).toBe(true);
    });

    it("checks for CHANGELOG.md", async () => {
      const work = await scanForgottenWork();
      const allItems = [...work.forgotten, ...work.completed.map((name) => ({ name }))];
      const hasChangelog = allItems.some((item) => item.name === "CHANGELOG.md" || item.name === "CHANGELOG");
      expect(hasChangelog).toBe(true);
    });
  });
});

import { describe, it, expect } from "vitest";
import { diagnoseShip } from "../src/lib/ship-doctor";

describe("ship-doctor.ts", () => {
  describe("diagnoseShip", () => {
    it("returns a diagnosis object", async () => {
      const diagnosis = await diagnoseShip();
      expect(diagnosis).toBeDefined();
      expect(diagnosis.score).toBeDefined();
      expect(diagnosis.checks).toBeDefined();
      expect(Array.isArray(diagnosis.checks)).toBe(true);
    });

    it("score is between 0 and 100", async () => {
      const diagnosis = await diagnoseShip();
      expect(diagnosis.score).toBeGreaterThanOrEqual(0);
      expect(diagnosis.score).toBeLessThanOrEqual(100);
    });

    it("has checks array", async () => {
      const diagnosis = await diagnoseShip();
      expect(diagnosis.checks.length).toBeGreaterThan(0);
    });

    it("each check has required fields", async () => {
      const diagnosis = await diagnoseShip();
      for (const check of diagnosis.checks) {
        expect(check.name).toBeDefined();
        expect(check.status).toBeDefined();
        expect(check.message).toBeDefined();
        expect(["pass", "warn", "fail", "missing"]).toContain(check.status);
      }
    });

    it("has log array", async () => {
      const diagnosis = await diagnoseShip();
      expect(Array.isArray(diagnosis.log)).toBe(true);
    });

    it("log entries have timestamp and message", async () => {
      const diagnosis = await diagnoseShip();
      for (const entry of diagnosis.log) {
        expect(entry.ts).toBeDefined();
        expect(entry.level).toBeDefined();
        expect(entry.msg).toBeDefined();
      }
    });

    it("checks for README.md", async () => {
      const diagnosis = await diagnoseShip();
      const readmeCheck = diagnosis.checks.find((c) => c.name === "README.md");
      expect(readmeCheck).toBeDefined();
    });

    it("checks for CHANGELOG.md", async () => {
      const diagnosis = await diagnoseShip();
      const changelogCheck = diagnosis.checks.find((c) => c.name === "CHANGELOG.md");
      expect(changelogCheck).toBeDefined();
    });

    it("checks for LICENSE", async () => {
      const diagnosis = await diagnoseShip();
      const licenseCheck = diagnosis.checks.find((c) => c.name === "LICENSE");
      expect(licenseCheck).toBeDefined();
    });

    it("healthy is boolean", async () => {
      const diagnosis = await diagnoseShip();
      expect(typeof diagnosis.healthy).toBe("boolean");
    });
  });
});

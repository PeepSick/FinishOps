/**
 * Migration Advisor — scenario 13: existing FinishOps functionality keeps
 * working (regression smoke tests). These call the real, pre-existing modules
 * on the fixtures; they do not touch the database.
 */
import { describe, expect, it } from "vitest";
import { scanRepository } from "@/lib/scanner";
import { runMockDetector } from "@/lib/mock-detector";
import { runUnwiredDetector } from "@/lib/unwired-detector";
import { scanUsbTrust } from "@/lib/security/usbplus";
import { analyzeMigration } from "@/lib/migration/engine";
import { fixtureDir, snapshotTree, diffSnapshots } from "./migration-fixtures";

describe("Migration Advisor — existing FinishOps functions do not regress", () => {
  it("scanner still scans the Migration Advisor fixture repos", async () => {
    for (const name of ["healthy-cpp", "electron-native-notes", "small-monolith"] as const) {
      const before = await snapshotTree(fixtureDir(name));
      const scan = await scanRepository(fixtureDir(name));
      expect(scan.fileCount).toBeGreaterThan(0);
      expect(scan.root).toContain(name);
      expect(Array.isArray(scan.findings)).toBe(true);
      const after = await snapshotTree(fixtureDir(name));
      expect(diffSnapshots(before, after)).toEqual([]);
    }
  });

  it("mock detector, unwired detector and usb trust scan still return results", async () => {
    const dir = fixtureDir("risky-c-buffer");
    const mock = runMockDetector(dir);
    expect(typeof mock.ran).toBe("boolean");
    expect(mock).toHaveProperty("report");
    const unwired = runUnwiredDetector(dir);
    expect(Array.isArray(unwired.all)).toBe(true);
    expect(Array.isArray(unwired.orphanRoutes)).toBe(true);
    const trust = await scanUsbTrust(dir);
    expect(trust).toBeTruthy();
    expect(typeof trust).toBe("object");
  });

  it("analyzing the FinishOps repository itself is read-only and does not crash", async () => {
    // Dogfooding: the engine must be able to look at its own host repository.
    // Only the analysis-owned source tree and the fixtures are hashed: other
    // teammates are editing docs/locales/tsbuildinfo in the same working tree
    // while this test runs, and those files are not touched by the engine.
    const repoRoot = process.cwd();
    const tracked = async () => {
      const src = await snapshotTree(repoRoot + "/src");
      const fixtures = await snapshotTree(fixtureDir("healthy-cpp"));
      return { ...src, ...Object.fromEntries(Object.entries(fixtures).map(([k, v]) => [`fixture:${k}`, v])) };
    };
    const before = await tracked();
    const result = await analyzeMigration({ targetTechnology: "Go" }, { root: repoRoot });
    const after = await tracked();
    expect(diffSnapshots(before, after)).toEqual([]);
    expect(result.safety.readOnly).toBe(true);
    expect(result.safety.filesModified).toBe(false);
    expect(result.repository.fileCount).toBeGreaterThan(50);
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
  }, 60_000);
});

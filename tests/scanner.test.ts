import { describe, it, expect } from "vitest";
import { scanRepository } from "../src/lib/scanner";

describe("scanner.ts", () => {
  describe("scanRepository", () => {
    it("returns a scan result", async () => {
      const result = await scanRepository();
      expect(result).toBeDefined();
      expect(result.root).toBeDefined();
      expect(result.files).toBeDefined();
      expect(result.findings).toBeDefined();
      expect(result.fileCount).toBeDefined();
    });

    it("has files array", async () => {
      const result = await scanRepository();
      expect(Array.isArray(result.files)).toBe(true);
    });

    it("has findings array", async () => {
      const result = await scanRepository();
      expect(Array.isArray(result.findings)).toBe(true);
    });

    it("fileCount is a number", async () => {
      const result = await scanRepository();
      expect(typeof result.fileCount).toBe("number");
    });

    it("root is a string", async () => {
      const result = await scanRepository();
      expect(typeof result.root).toBe("string");
    });

    it("findings have required fields", async () => {
      const result = await scanRepository();
      for (const finding of result.findings) {
        expect(finding.key).toBeDefined();
        expect(finding.label).toBeDefined();
        expect(finding.category).toBeDefined();
        expect(finding.completeness).toBeDefined();
        expect(finding.detail).toBeDefined();
      }
    });

    it("files have required fields", async () => {
      const result = await scanRepository();
      for (const file of result.files) {
        expect(file.path).toBeDefined();
        expect(typeof file.present).toBe("boolean");
        expect(typeof file.completeness).toBe("number");
        expect(Array.isArray(file.issues)).toBe(true);
      }
    });

    it("findings include architecture category", async () => {
      const result = await scanRepository();
      const archFindings = result.findings.filter((f) => f.category === "architecture");
      expect(archFindings.length).toBeGreaterThan(0);
    });

    it("findings include tests category", async () => {
      const result = await scanRepository();
      const testFindings = result.findings.filter((f) => f.category === "tests");
      expect(testFindings.length).toBeGreaterThan(0);
    });

    it("findings include documentation category", async () => {
      const result = await scanRepository();
      const docFindings = result.findings.filter((f) => f.category === "documentation");
      expect(docFindings.length).toBeGreaterThan(0);
    });

    it("findings include security category", async () => {
      const result = await scanRepository();
      const secFindings = result.findings.filter((f) => f.category === "security");
      expect(secFindings.length).toBeGreaterThan(0);
    });

    it("findings include release category", async () => {
      const result = await scanRepository();
      const relFindings = result.findings.filter((f) => f.category === "release");
      expect(relFindings.length).toBeGreaterThan(0);
    });

    it("findings include unwired category", async () => {
      const result = await scanRepository();
      const unwiredFindings = result.findings.filter((f) => f.category === "unwired");
      expect(unwiredFindings.length).toBeGreaterThan(0);
    });
  });
});

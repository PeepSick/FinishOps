import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  runMockDetector,
  mockAuditFindings,
  parseMockReport,
} from "../src/lib/mock-detector";

/**
 * mock-detector runner — runs tools/mock-detector.mjs as a real child process.
 * Fixtures are in a fresh os.tmpdir() directory; no real project is ever written.
 */
let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "mock-runner-test-"));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

async function write(rel: string, content: string) {
  const full = path.join(tmpDir, rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, content, "utf8");
}

describe("mock-detector runner — real execution", () => {
  it("runs, parses the report and returns the summary", async () => {
    await write("package.json", JSON.stringify({ name: "fx", main: "src/index.tsx", dependencies: { react: "*" } }));
    await write("src/index.tsx", 'export const A = () => <button>Kaydet</button>;\n');
    const result = runMockDetector(tmpDir);
    expect(result.ran).toBe(true);
    expect(result.report).not.toBeNull();
    expect(result.report!.summary.yuksek).toBeGreaterThanOrEqual(1);
  });

  it("no high findings in a clean project", async () => {
    await write("package.json", JSON.stringify({ name: "fx", main: "src/index.ts" }));
    await write("src/index.ts", "export function topla(a: number, b: number) { return a + b }\nconsole.log(topla(1, 2));\n");
    const result = runMockDetector(tmpDir);
    expect(result.ran).toBe(true);
    expect(result.report!.findings.filter((f) => f.severity === "yuksek")).toEqual([]);
  });

  it("returns an error for a missing directory (not counted as clean)", () => {
    const result = runMockDetector(path.join(tmpDir, "no-such-place"));
    expect(result.ran).toBe(false);
    expect(result.error).toContain("no directory to scan");
    expect(result.report).toBeNull();
  });

  it("returns an error if the engine is not found; does not say 'clean' when it crashed", () => {
    const prev = process.env.FINISHOPS_MOCK_DETECTOR;
    process.env.FINISHOPS_MOCK_DETECTOR = path.join(tmpDir, "olmayan-motor.mjs");
    // A previous override is ignored; the default script is found again. So create and
    // verify with a file that produces invalid JSON.
    const broken = path.join(tmpDir, "broken.mjs");
    return (async () => {
      await fs.writeFile(broken, "console.log('not json at all');\n", "utf8");
      process.env.FINISHOPS_MOCK_DETECTOR = broken;
      try {
        const result = runMockDetector(tmpDir);
        expect(result.ran).toBe(false);
        expect(result.error).toContain("could not be parsed");
      } finally {
        if (prev === undefined) delete process.env.FINISHOPS_MOCK_DETECTOR;
        else process.env.FINISHOPS_MOCK_DETECTOR = prev;
      }
    })();
  });

  it("returns an error if the engine exits with a non-zero code", async () => {
    const prev = process.env.FINISHOPS_MOCK_DETECTOR;
    const failing = path.join(tmpDir, "fail.mjs");
    await fs.writeFile(failing, "console.error('crashed'); process.exit(2);\n", "utf8");
    process.env.FINISHOPS_MOCK_DETECTOR = failing;
    try {
      const result = runMockDetector(tmpDir);
      expect(result.ran).toBe(false);
      expect(result.error).toContain("exit code 2");
    } finally {
      if (prev === undefined) delete process.env.FINISHOPS_MOCK_DETECTOR;
      else process.env.FINISHOPS_MOCK_DETECTOR = prev;
    }
  });

  it("returns null in the parser for invalid output", () => {
    expect(parseMockReport("{")).toBeNull();
    expect(parseMockReport("null")).toBeNull();
    expect(parseMockReport(JSON.stringify({ findings: [], summary: { yuksek: 0, orta: 0, dusuk: 0 } }))).not.toBeNull();
  });

  it("skips a corrupt finding record in the parser and keeps the valid one", () => {
    const rep = parseMockReport(
      JSON.stringify({
        root: "/x",
        scanned: 1,
        checked: 1,
        entries: 1,
        summary: { yuksek: 1, orta: 0, dusuk: 0 },
        notes: [],
        findings: [
          { severity: "yuksek", kind: "islevsiz-dugme", file: "src/a.tsx", line: 1, detail: "ok" },
          { severity: "bilinmeyen", kind: "x", file: "src/b.tsx", line: 2, detail: "skip" },
        ],
      }),
    );
    expect(rep?.findings).toHaveLength(1);
    expect(rep?.findings[0].kind).toBe("islevsiz-dugme");
  });
});

describe("mock-detector → audit bulgusu", () => {
  it("if the engine fails, items are 0 and have no evidence", () => {
    const findings = mockAuditFindings({ ran: false, error: "crashed", report: null, durationMs: 1 });
    expect(findings).toHaveLength(2);
    expect(findings.every((f) => f.completeness === 0)).toBe(true);
    expect(findings[0].detail).toContain("no evidence");
    expect(findings[0].category).toBe("unwired");
  });

  it("temiz raporda kalemler 100", () => {
    const findings = mockAuditFindings({
      ran: true,
      report: {
        root: "/x", scanned: 3, checked: 3, entries: 1,
        summary: { yuksek: 0, orta: 0, dusuk: 0 }, notes: [], findings: [],
      },
      durationMs: 1,
    });
    expect(findings.map((f) => f.completeness)).toEqual([100, 100]);
    expect(findings[0].detail).toContain("No high-severity mock-detector findings");
  });

  it("a high finding lowers the score and lists the sample file", () => {
    const findings = mockAuditFindings({
      ran: true,
      report: {
        root: "/x", scanned: 3, checked: 3, entries: 1,
        summary: { yuksek: 2, orta: 1, dusuk: 0 },
        notes: [],
        findings: [
          { severity: "yuksek", kind: "islevsiz-dugme", file: "src/a.tsx", line: 4, detail: "x" },
          { severity: "yuksek", kind: "olu-form", file: "src/b.tsx", line: 9, detail: "y" },
          { severity: "orta", kind: "yutulan-hata", file: "src/c.ts", line: 2, detail: "z" },
        ],
      },
      durationMs: 1,
    });
    const high = findings.find((f) => f.key === "mock-high")!;
    expect(high.completeness).toBe(87); // softCompleteness(2, 10)
    expect(high.paths).toEqual(["src/a.tsx", "src/b.tsx"]);
    expect(high.detail).toContain("src/a.tsx:4");
    expect(high.detail).toContain("dead button");
    const medium = findings.find((f) => f.key === "mock-medium")!;
    expect(medium.completeness).toBe(98); // softCompleteness(1, 30)
  });

  it("soft penalty: 55 high findings is clearly below 9 but does not stick at 0", () => {
    const makeReport = (highCount: number) => ({
      ran: true,
      report: {
        root: "/x", scanned: 1, checked: 1, entries: 1,
        summary: { yuksek: highCount, orta: 0, dusuk: 0 },
        notes: [],
        findings: Array.from({ length: highCount }, (_, i) => ({
          severity: "yuksek" as const, kind: "bos-govde", file: `src/f${i}.ts`, line: i + 1, detail: "x",
        })),
      },
      durationMs: 1,
    });
    const nine = mockAuditFindings(makeReport(9)).find((f) => f.key === "mock-high")!;
    const fiftyFive = mockAuditFindings(makeReport(55)).find((f) => f.key === "mock-high")!;
    expect(nine.completeness).toBeGreaterThan(fiftyFive.completeness);
    // Floor 5: 0 only means "no evidence / engine did not run".
    expect(fiftyFive.completeness).toBe(5);
    expect(nine.completeness).toBeLessThan(100);
  });

  it("197 high findings and heavy medium findings drop to the meaningful floor 5, not 1", () => {
    const findings = mockAuditFindings({
      ran: true,
      report: {
        root: "/x", scanned: 1, checked: 1, entries: 1,
        summary: { yuksek: 197, orta: 245, dusuk: 32 },
        notes: [],
        findings: [
          ...Array.from({ length: 197 }, (_, i) => ({ severity: "yuksek" as const, kind: "bos-govde", file: `src/h${i}.ts`, line: i + 1, detail: "x" })),
          ...Array.from({ length: 245 }, (_, i) => ({ severity: "orta" as const, kind: "eksik-env", file: `src/m${i}.ts`, line: i + 1, detail: "x" })),
        ],
      },
      durationMs: 1,
    });
    expect(findings.find((f) => f.key === "mock-high")?.completeness).toBe(5);
    expect(findings.find((f) => f.key === "mock-medium")?.completeness).toBe(5);
    expect(findings.find((f) => f.key === "mock-high")?.detail).toContain("197");
  });

  it("mock-medium does not drop to 0 at high volume; floor 5 remains", () => {
    const findings = mockAuditFindings({
      ran: true,
      report: {
        root: "/x", scanned: 1, checked: 1, entries: 1,
        summary: { yuksek: 0, orta: 500, dusuk: 500 },
        notes: [],
        findings: [{ severity: "orta", kind: "eksik-env", file: "src/a.ts", line: 1, detail: "x" }],
      },
      durationMs: 1,
    });
    const medium = findings.find((f) => f.key === "mock-medium")!;
    expect(medium.completeness).toBeGreaterThanOrEqual(5);
    expect(medium.completeness).toBeLessThan(100);
    expect(medium.completeness).toBe(5);
  });
});

import { describe, it, expect, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import { escapeHtml } from "../src/lib/report";
import { softCompleteness } from "../src/lib/ops";
import { parseMockReport } from "../src/lib/mock-detector";
import { callVerificationEngine } from "../src/lib/verification-client";
import { scanRepository } from "../src/lib/scanner";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe("edge cases: empty input, timeout and concurrent scans", () => {
  it("handles empty input without throwing across report, scoring and report parser", () => {
    expect(escapeHtml("")).toBe("");
    expect(softCompleteness(0, 10)).toBe(100);
    expect(softCompleteness(-5, 10)).toBe(100);
    expect(parseMockReport("")).toBeNull();
    expect(parseMockReport("{}")).toBeNull();
  });

  it("reports an explicit timeout error when the verification engine does not respond", async () => {
    const server = http.createServer(() => {
      // Intentionally never respond so the client timeout path is exercised.
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;

    try {
      await expect(
        callVerificationEngine(
          { url: `http://127.0.0.1:${port}`, token: "test", timeoutMs: 40 },
          { repoPath: "/tmp/repo" },
        ),
      ).rejects.toThrow(/timed out/);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("keeps concurrent scans independent and consistent", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "edge-concurrent-"));
    tempDirs.push(tmp);
    await fs.writeFile(
      path.join(tmp, "README.md"),
      "# Project\n\n## Installation\n\n## Usage\n\n## Architecture\n",
      "utf8",
    );

    const [first, second] = await Promise.all([scanRepository(tmp), scanRepository(tmp)]);
    expect(first.fileCount).toBe(second.fileCount);
    expect(first.findings.map((f) => [f.key, f.completeness])).toEqual(
      second.findings.map((f) => [f.key, f.completeness]),
    );
    expect(first.findings.find((f) => f.key === "readme")?.completeness).toBe(100);
  });
});

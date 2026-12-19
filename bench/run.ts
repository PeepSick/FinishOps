import { performance } from "node:perf_hooks";
import path from "node:path";
import { scanRepository } from "../src/lib/scanner";

/**
 * Repository benchmark: measures the same scanner path used by the audit
 * endpoint. Run from the repository root with `npx tsx bench/run.ts`.
 */
async function main() {
  const root = path.resolve(process.cwd());
  const started = performance.now();
  const scan = await scanRepository(root);
  const scanMs = Number((performance.now() - started).toFixed(2));

  const highMock = scan.findings.find((f) => f.key === "mock-high");
  const result = {
    root,
    scanMs,
    fileCount: scan.fileCount,
    findings: scan.findings.length,
    mockHigh: highMock?.completeness ?? null,
    node: process.version,
  };

  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error("Benchmark failed:", error);
  process.exitCode = 1;
});

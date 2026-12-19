import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  isTestFile,
  findTestOnlyModules,
  findClientRouteMismatches,
  runUnwiredDetector,
} from "../src/lib/unwired-detector";

/**
 * Fixtures are written into a fresh os.tmpdir() mkdtemp() directory per test
 * (never into tests/fixtures/ or any real project directory) and removed in
 * afterEach — same isolation pattern as tests/scanner-unit.test.ts.
 */
let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "unwired-detector-test-"));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

async function write(rel: string, content: string) {
  const full = path.join(tmpDir, rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, content, "utf8");
}

describe("unwired-detector — isTestFile", () => {
  it("recognizes *.test.ts / *.spec.ts", () => {
    expect(isTestFile("src/lib/foo.test.ts")).toBe(true);
    expect(isTestFile("src/lib/foo.spec.tsx")).toBe(true);
  });

  it("recognizes __tests__/ and test(s)/ directories", () => {
    expect(isTestFile("src/__tests__/foo.ts")).toBe(true);
    expect(isTestFile("tests/foo.ts")).toBe(true);
    expect(isTestFile("test/foo.ts")).toBe(true);
  });

  it("does not flag ordinary production files", () => {
    expect(isTestFile("src/lib/foo.ts")).toBe(false);
    expect(isTestFile("src/app/api/audit/route.ts")).toBe(false);
  });
});

describe("unwired-detector — findTestOnlyModules (blind spot a)", () => {
  it("flags an export called only from a *.test.ts file — the AJANOS subagents case", async () => {
    await write("src/subagents/controller.ts", "export function runSubagentWave() {\n  return 1;\n}\n");
    await write("src/subagents/controller.test.ts", "import { runSubagentWave } from './controller';\nrunSubagentWave();\n");

    const findings = findTestOnlyModules(tmpDir);
    const hit = findings.find((f) => f.detail.includes("runSubagentWave"));
    expect(hit).toBeDefined();
    expect(hit?.severity).toBe("high");
    expect(hit?.why).toContain("called from");
  });

  it("does NOT flag an export with a real production caller", async () => {
    await write("src/lib/a.ts", "export function usedEverywhere() {\n  return 1;\n}\n");
    await write("src/lib/b.ts", "import { usedEverywhere } from './a';\nusedEverywhere();\n");

    const findings = findTestOnlyModules(tmpDir);
    expect(findings.find((f) => f.detail.includes("usedEverywhere"))).toBeUndefined();
  });

  it("does NOT count a pure re-export index.ts as a real caller", async () => {
    await write("src/lib/impl.ts", "export function onlyReexported() {\n  return 1;\n}\n");
    await write("src/lib/index.ts", "export * from './impl';\n");

    const findings = findTestOnlyModules(tmpDir);
    // impl.ts's export is only referenced by the pure re-export file — still unwired.
    expect(findings.find((f) => f.detail.includes("onlyReexported"))).toBeDefined();
  });
});

describe("unwired-detector — findClientRouteMismatches (blind spot b)", () => {
  it("flags a client fetch('/api/...') with no matching server route", async () => {
    await write("src/components/Panel.tsx", 'fetch("/api/crm/custom-fields");\n');

    const { orphanFindings } = findClientRouteMismatches(tmpDir);
    expect(orphanFindings.some((f) => f.detail.includes("/api/crm/custom-fields"))).toBe(true);
  });

  it("does NOT flag a client fetch matched by a Next app/**/route.ts", async () => {
    await write("src/components/Panel.tsx", 'fetch("/api/audit");\n');
    await write("src/app/api/audit/route.ts", "export async function POST() { return new Response('ok'); }\n");

    const { orphanFindings } = findClientRouteMismatches(tmpDir);
    expect(orphanFindings.some((f) => f.detail.includes("/api/audit"))).toBe(false);
  });

  it("does NOT flag a client fetch matched by openapi.yaml", async () => {
    await write("src/components/Panel.tsx", 'fetch("/api/custom-router-endpoint");\n');
    await write(
      "openapi.yaml",
      "openapi: 3.0.0\npaths:\n  /api/custom-router-endpoint:\n    get:\n      responses: {}\n",
    );

    const { orphanFindings } = findClientRouteMismatches(tmpDir);
    expect(orphanFindings.some((f) => f.detail.includes("/api/custom-router-endpoint"))).toBe(false);
  });

  it("does NOT flag a third-party ${baseUrl}/api/... call as an orphan of this repo", async () => {
    await write(
      "src/lib/OllamaClient.ts",
      "export async function ping(baseUrl: string) {\n  return fetch(`${baseUrl}/api/tags`);\n}\n",
    );

    const { orphanFindings } = findClientRouteMismatches(tmpDir);
    expect(orphanFindings.length).toBe(0);
  });

  it("flags a coded route missing from openapi.yaml when an openapi file exists", async () => {
    await write("src/app/api/audit/route.ts", "export async function POST() { return new Response('ok'); }\n");
    await write("src/app/api/other/route.ts", "export async function GET() { return new Response('ok'); }\n");
    await write("openapi.yaml", "openapi: 3.0.0\npaths:\n  /api/audit:\n    post:\n      responses: {}\n");

    const { missingFromOpenApiFindings } = findClientRouteMismatches(tmpDir);
    expect(missingFromOpenApiFindings.some((f) => f.detail === "/api/other")).toBe(true);
    expect(missingFromOpenApiFindings.some((f) => f.detail === "/api/audit")).toBe(false);
  });
});

describe("unwired-detector — skip list", () => {
  it("ignores node_modules, dist, .next, diger/, .git, .workspaces", async () => {
    await write("node_modules/pkg/index.js", "export function shouldNotAppear() { return 1; }\n");
    await write("dist/bundle.js", "export function shouldNotAppear2() { return 1; }\n");
    await write(".next/x.js", "export function shouldNotAppear3() { return 1; }\n");
    await write("diger/old.ts", "export function shouldNotAppear4() { return 1; }\n");
    await write(".git/hooks/x.js", "export function shouldNotAppear5() { return 1; }\n");
    await write(".workspaces/w.ts", "export function shouldNotAppear6() { return 1; }\n");

    const findings = findTestOnlyModules(tmpDir);
    for (const name of ["shouldNotAppear", "shouldNotAppear2", "shouldNotAppear3", "shouldNotAppear4", "shouldNotAppear5", "shouldNotAppear6"]) {
      expect(findings.some((f) => f.detail.includes(name))).toBe(false);
    }
  });
});

describe("unwired-detector — runUnwiredDetector (Audit Engine entry point)", () => {
  it("returns a combined, empty result for a clean repo", async () => {
    await write("src/lib/a.ts", "export function used() { return 1; }\n");
    await write("src/lib/b.ts", "import { used } from './a';\nused();\n");

    const result = runUnwiredDetector(tmpDir);
    expect(result.all).toEqual([...result.testOnlyModules, ...result.orphanRoutes, ...result.missingFromOpenApi]);
    expect(result.testOnlyModules.length).toBe(0);
    expect(result.orphanRoutes.length).toBe(0);
  });
});

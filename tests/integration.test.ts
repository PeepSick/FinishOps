import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { scanRepository } from "../src/lib/scanner";
import { computeDod, computeScores } from "../src/lib/ops";
import { renderReportHtml } from "../src/lib/report";
import type { AuditFinding, ScanResult } from "../src/lib/scan-types";
import type { AuditItemRow, Snapshot } from "../src/lib/types";

let repoDir: string;

function toItems(scan: ScanResult): AuditItemRow[] {
  return scan.findings.map((f: AuditFinding, index) => ({
    id: index + 1,
    key: f.key,
    label: f.label,
    category: f.category,
    status: f.completeness >= 100 ? "done" : f.completeness > 0 ? "partial" : "missing",
    completeness: f.completeness,
    detail: f.detail,
  }));
}

async function write(rel: string, content: string) {
  const full = path.join(repoDir, rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, content, "utf8");
}

beforeAll(async () => {
  repoDir = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-integration-"));
  await write("README.md", "# Fixture\n\n## Installation\n\nnpm ci\n\n## Usage\n\nnpm run dev\n\n## Architecture\n\nNext.js API and scanner modules.\n");
  await write("CONTRIBUTING.md", "# Contributing\n\n## Development setup\n\n## Pull request guidelines\n");
  await write("SECURITY.md", "# Security Policy\n\n## Reporting a vulnerability\n\n## Disclosure policy\n");
  await write("CHANGELOG.md", "# Changelog\n\n## [1.0.0]\n\n### Added\n\n- Initial fixture.\n");
  await write("RELEASE_NOTES.md", "# Release Notes\n\n## v0.1.0\n\n### Highlights\n\n- Fixed and improved fixture.\n");
  await write("VERSION", "0.1.0\n");
  await write("package.json", JSON.stringify({ name: "fixture", version: "0.1.0", scripts: { test: "vitest" } }, null, 2));
  await write("package-lock.json", "{}\n");
  await write(".env.example", "DATABASE_URL=\n");
  await write("Dockerfile", "FROM node:22-alpine\nHEALTHCHECK CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1\n");
  await write(".github/workflows/ci.yml", "name: ci\non: push\njobs:\n  verify:\n    runs-on: ubuntu-latest\n  deploy:\n    needs: verify\n    runs-on: ubuntu-latest\n");
  await write("docs/api/README.md", "# API Reference\n\n## Endpoints\n\n## Authentication\n\n## Errors\n");
  await write("docs/adr/ADR-0012.md", "# ADR-0012\n\n## Context\n\n## Decision\n");
  await write("docs/adr/ADR-0013.md", "# ADR-0013\n\n## Context\n\n## Decision\n");
  await write("coverage/lcov.info", "TN:\nSF:src/index.ts\nend_of_record\n");
  await write("src/api/health.ts", "export const health = { ok: true };\n");
  await write("bench/run.ts", "export const benchmark = true;\n");
  await write("bench/report.md", "# Benchmark\n\n## Result\n\nMeasured locally.\n");
  for (const id of ["0001", "0002", "0003", "0004", "0005"]) {
    await write(`docs/rfc/RFC-${id}.md`, `# RFC-${id}\n\n## Summary\n\n## Design\n`);
  }
  for (const id of ["001", "002", "003"]) {
    await write(`docs/spec/SPEC-${id}.md`, `# SPEC-${id}\n\n## Purpose\n\n## Contract\n`);
  }
  await write("docs/guides/README.md", "# Guides\n\n## Setup\n\n## Usage\n");
  await write("docs/guides/self-hosting.md", "# Self-hosting\n\n## Database\n\n## Docker\n");
  await write("docs/guides/troubleshooting.md", "# Troubleshooting\n\n## Release\n\n## Security\n");
  await write("docs/examples/README.md", "# Examples\n\n## API\n\n## CLI\n");
  await write("docs/examples/create-job.json", '{"type":"scan","input":{}}\n');
  await write("docs/examples/callback.json", '{"job":{"id":1,"status":"completed"}}\n');
  await write("tests/unit.test.ts", "import { describe, it, expect } from 'vitest';\ndescribe('unit', () => { it('works', () => expect(true).toBe(true)); it('checks another path', () => expect(1 + 1).toBe(2)); it('keeps a third case', () => expect('ok').toBe('ok')); it('covers a fourth branch', () => expect([]).toHaveLength(0)); });\n");
  await write("tests/integration.test.ts", "import { describe, it, expect } from 'vitest';\ndescribe('integration', () => { it('a', () => expect(true).toBe(true)); it('b', () => expect(true).toBe(true)); it('c', () => expect(true).toBe(true)); it('d', () => expect(true).toBe(true)); });\n");
  await write("tests/edge-cases.test.ts", "// empty timeout concurrent\nimport { describe, it, expect } from 'vitest';\ndescribe('edge', () => { it('empty input', () => expect('').toBe('')); it('timeout path', () => expect(true).toBe(true)); it('concurrent run', () => expect(true).toBe(true)); });\n");
});

afterAll(async () => {
  if (repoDir) await fs.rm(repoDir, { recursive: true, force: true });
});

describe("scanner -> ops -> report integration", () => {
  it("scans a multi-module repository fixture end to end", async () => {
    const scan = await scanRepository(repoDir);
    const byKey = new Map(scan.findings.map((f) => [f.key, f]));
    expect(scan.fileCount).toBeGreaterThan(10);
    expect(byKey.get("readme")?.completeness).toBe(100);
    expect(byKey.get("api-docs")?.completeness).toBe(100);
    expect(byKey.get("dep-audit")?.completeness).toBe(100);
    expect(byKey.get("versioning")?.completeness).toBe(100);
    expect(byKey.get("coverage-report")?.completeness).toBe(100);
    expect(byKey.get("ci-pipeline")?.completeness).toBe(100);
  });

  it("maps scan findings into scores and Definition of Done", async () => {
    const scan = await scanRepository(repoDir);
    const items = toItems(scan);
    const scores = computeScores(items);
    const dod = computeDod(items);

    expect(scores.categories.documentation).toBeGreaterThanOrEqual(80);
    expect(scores.categories.architecture).toBeGreaterThanOrEqual(80);
    expect(dod.find((d) => d.key === "tests")?.done).toBe(true);
    expect(dod.find((d) => d.key === "docs")?.done).toBe(true);
  });

  it("renders an HTML report from the integrated scan result", async () => {
    const scan = await scanRepository(repoDir);
    const items = toItems(scan);
    const scores = computeScores(items);
    const dod = computeDod(items);
    const snapshot: Snapshot = {
      connected: true,
      scan: { root: scan.root, fileCount: scan.fileCount, files: scan.files },
      project: {
        id: 1,
        name: "Integration Fixture",
        repo: "local/fixture",
        tagline: null,
        openDebt: 0,
        auditedAt: null,
        shippedAt: null,
      },
      items,
      tasks: [],
      scores,
      dod,
      ready: false,
      debt: { records: [], open: 0 },
      releases: [],
      denials: [],
    };

    const html = renderReportHtml(snapshot, { generatedAt: "2026-12-15T10:00:00.000Z", version: "0.1.0" }, false);
    expect(html).toContain("FinishOps Report — Integration Fixture");
    expect(html).toContain("README complete");
    expect(html).not.toContain("window.print");
  });

  it("keeps scan findings deterministic across repeated runs", async () => {
    const first = await scanRepository(repoDir);
    const second = await scanRepository(repoDir);
    expect(first.findings.map((f) => [f.key, f.completeness])).toEqual(
      second.findings.map((f) => [f.key, f.completeness]),
    );
  });
});

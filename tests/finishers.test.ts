import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { applyFinish, writeReleaseArtifacts, type FinishTarget } from "../src/lib/finishers";

let tmpDir: string;
let originalCwd: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-test-"));
  originalCwd = process.cwd();
  process.chdir(tmpDir);
});

afterEach(async () => {
  process.chdir(originalCwd);
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe("finishers.ts", () => {
  describe("applyFinish", () => {
    it("returns empty array for no matching keys", async () => {
      const target: FinishTarget = { auditKey: "unknown", targets: "unknown" };
      const result = await applyFinish(target);
      expect(result).toEqual([]);
    });

    it("creates README.md for readme key", async () => {
      const target: FinishTarget = { auditKey: "readme", targets: "readme" };
      const result = await applyFinish(target);
      expect(result).toContain("README.md");
      const content = await fs.readFile(path.join(tmpDir, "README.md"), "utf8");
      expect(content.toLowerCase()).toContain("installation");
      expect(content.toLowerCase()).toContain("usage");
    });

    it("does not overwrite existing README with required content", async () => {
      await fs.writeFile(
        path.join(tmpDir, "README.md"),
        "# My README\n\n## Installation\n\nnpm install\n\n## Usage\n\nrun it\n\n## Architecture\n\nnext.js\n",
        "utf8",
      );
      const target: FinishTarget = { auditKey: "readme", targets: "readme" };
      const result = await applyFinish(target);
      expect(result).not.toContain("README.md");
    });

    it("creates RELEASE_NOTES.md for release-notes key", async () => {
      const target: FinishTarget = { auditKey: "release-notes", targets: "release-notes" };
      const result = await applyFinish(target);
      expect(result).toContain("RELEASE_NOTES.md");
      const content = await fs.readFile(path.join(tmpDir, "RELEASE_NOTES.md"), "utf8");
      expect(content.toLowerCase()).toContain("release notes");
    });

    it("creates CHANGELOG.md for changelog key", async () => {
      const target: FinishTarget = { auditKey: "changelog", targets: "changelog" };
      const result = await applyFinish(target);
      expect(result).toContain("CHANGELOG.md");
      const content = await fs.readFile(path.join(tmpDir, "CHANGELOG.md"), "utf8");
      expect(content.toLowerCase()).toContain("changelog");
    });

    it("creates docs/api/README.md for api-docs key", async () => {
      const target: FinishTarget = { auditKey: "api-docs", targets: "api-docs" };
      const result = await applyFinish(target);
      expect(result).toContain("docs/api/README.md");
    });

    it("creates docs/api/README.md for docs-api key", async () => {
      const target: FinishTarget = { auditKey: "docs-api", targets: "docs-api" };
      const result = await applyFinish(target);
      expect(result).toContain("docs/api/README.md");
    });

    it("creates tests/edge-cases.test.ts for edge-cases key", async () => {
      const target: FinishTarget = { auditKey: "edge-cases", targets: "edge-cases" };
      const result = await applyFinish(target);
      expect(result).toContain("tests/edge-cases.test.ts");
    });

    it("creates bench files for benchmark-report key", async () => {
      const target: FinishTarget = { auditKey: "benchmark-report", targets: "benchmark-report" };
      const result = await applyFinish(target);
      expect(result).toContain("bench/run.ts");
      expect(result).toContain("bench/report.md");
    });

    it("creates SECURITY.md for security-md key", async () => {
      const target: FinishTarget = { auditKey: "security-md", targets: "security-md" };
      const result = await applyFinish(target);
      expect(result).toContain("SECURITY.md");
      const content = await fs.readFile(path.join(tmpDir, "SECURITY.md"), "utf8");
      expect(content.toLowerCase()).toContain("reporting");
    });

    it("creates integration test for integration-tests key", async () => {
      const target: FinishTarget = { auditKey: "integration-tests", targets: "integration-tests" };
      const result = await applyFinish(target);
      expect(result).toContain("tests/integration.test.ts");
    });

    it("creates docs guides for docs-guides key", async () => {
      const target: FinishTarget = { auditKey: "docs-guides", targets: "docs-guides" };
      const result = await applyFinish(target);
      expect(result).toContain("docs/guides/README.md");
      expect(result).toContain("docs/guides/self-hosting.md");
      expect(result).toContain("docs/guides/troubleshooting.md");
    });

    it("creates docs examples for docs-examples key", async () => {
      const target: FinishTarget = { auditKey: "docs-examples", targets: "docs-examples" };
      const result = await applyFinish(target);
      expect(result).toContain("docs/examples/README.md");
      expect(result).toContain("docs/examples/create-job.json");
      expect(result).toContain("docs/examples/callback.json");
    });

    it("creates unit test for unit-tests key", async () => {
      const target: FinishTarget = { auditKey: "unit-tests", targets: "unit-tests" };
      const result = await applyFinish(target);
      expect(result).toContain("tests/unit.test.ts");
    });

    it("creates CONTRIBUTING.md for contributing key", async () => {
      const target: FinishTarget = { auditKey: "contributing", targets: "contributing" };
      const result = await applyFinish(target);
      expect(result).toContain("CONTRIBUTING.md");
      const content = await fs.readFile(path.join(tmpDir, "CONTRIBUTING.md"), "utf8");
      expect(content.toLowerCase()).toContain("branch");
    });

    it("creates spec files for docs-spec key", async () => {
      const target: FinishTarget = { auditKey: "docs-spec", targets: "docs-spec" };
      const result = await applyFinish(target);
      expect(result).toContain("docs/spec/SPEC-001.md");
      expect(result).toContain("docs/spec/SPEC-002.md");
      expect(result).toContain("docs/spec/SPEC-003.md");
    });

    it("creates Dockerfile for docker key", async () => {
      const target: FinishTarget = { auditKey: "docker", targets: "docker" };
      const result = await applyFinish(target);
      expect(result).toContain("Dockerfile");
      const content = await fs.readFile(path.join(tmpDir, "Dockerfile"), "utf8");
      expect(content).toContain("HEALTHCHECK");
    });

    it("creates CI pipeline for ci-pipeline key", async () => {
      const target: FinishTarget = { auditKey: "ci-pipeline", targets: "ci-pipeline" };
      const result = await applyFinish(target);
      expect(result).toContain(".github/workflows/ci.yml");
    });

    it("creates VERSION for versioning key", async () => {
      const target: FinishTarget = { auditKey: "versioning", targets: "versioning" };
      const result = await applyFinish(target);
      expect(result).toContain("VERSION");
    });

    it("handles comma-separated targets", async () => {
      const target: FinishTarget = {
        auditKey: "multi",
        targets: "readme,docker",
      };
      const result = await applyFinish(target);
      expect(result).toContain("README.md");
      expect(result).toContain("Dockerfile");
    });

    it("does not duplicate files when run twice", async () => {
      const target: FinishTarget = { auditKey: "readme", targets: "readme" };
      await applyFinish(target);
      const content1 = await fs.readFile(path.join(tmpDir, "README.md"), "utf8");
      await applyFinish(target);
      const content2 = await fs.readFile(path.join(tmpDir, "README.md"), "utf8");
      expect(content1).toBe(content2);
    });
  });

  describe("writeReleaseArtifacts", () => {
    it("creates all release artifacts", async () => {
      await writeReleaseArtifacts({
        version: "v1.0.0",
        tag: "v1.0.0",
        notes: "# Release Notes\n\n## v1.0.0\n\nFirst release",
        changelog: "# Changelog\n\n## [1.0.0] - 2026-01-01\n\n### Added\n\n- Initial",
      });

      const notes = await fs.readFile(path.join(tmpDir, "RELEASE_NOTES.md"), "utf8");
      expect(notes).toContain("v1.0.0");

      const changelog = await fs.readFile(path.join(tmpDir, "CHANGELOG.md"), "utf8");
      expect(changelog).toContain("[1.0.0]");

      const version = await fs.readFile(path.join(tmpDir, "VERSION"), "utf8");
      expect(version.trim()).toBe("1.0.0");

      const manifest = JSON.parse(
        await fs.readFile(path.join(tmpDir, "RELEASE_MANIFEST.json"), "utf8"),
      );
      expect(manifest.version).toBe("v1.0.0");
      expect(manifest.tag).toBe("v1.0.0");
      expect(manifest.artifacts).toContain("RELEASE_NOTES.md");
    });

    it("strips v prefix from VERSION file", async () => {
      await writeReleaseArtifacts({
        version: "v2.3.1",
        tag: "v2.3.1",
        notes: "notes",
        changelog: "changelog",
      });
      const version = await fs.readFile(path.join(tmpDir, "VERSION"), "utf8");
      expect(version.trim()).toBe("2.3.1");
    });

    it("manifest includes generatedAt timestamp", async () => {
      await writeReleaseArtifacts({
        version: "v1.0.0",
        tag: "v1.0.0",
        notes: "n",
        changelog: "c",
      });
      const manifest = JSON.parse(
        await fs.readFile(path.join(tmpDir, "RELEASE_MANIFEST.json"), "utf8"),
      );
      expect(manifest.generatedAt).toBeDefined();
      expect(new Date(manifest.generatedAt).getTime()).toBeGreaterThan(0);
    });
  });
});

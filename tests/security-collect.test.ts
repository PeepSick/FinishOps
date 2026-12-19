import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { collectSourceFiles, createBatches, batchChars } from "../src/lib/security/index";

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "security-collect-"));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
  delete process.env.FINISHOPS_REVIEW_BATCH_CHARS;
});

async function write(rel: string, content: string) {
  const full = path.join(tmpDir, rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, content, "utf8");
}

describe("security/index.ts source collection", () => {
  it("reviews CI workflow config (dot-directories are not skipped wholesale)", async () => {
    await write(".github/workflows/ci.yml", "on: pull_request_target\nruns-on: ubuntu-latest\n");
    await write("src/index.ts", "export const x = 1;\n");

    const files = await collectSourceFiles(tmpDir);
    const paths = files.map((f) => f.path);

    expect(paths).toContain(".github/workflows/ci.yml");
    expect(paths).toContain("src/index.ts");
  });

  it("keeps other dot-directories and dot-files out of the prompt", async () => {
    await write(".hidden/secret.ts", "export const nope = 1;\n");
    await write(".randomrc", "{}\n");
    await write(".eslintrc.json", "{}\n");

    const paths = (await collectSourceFiles(tmpDir)).map((f) => f.path);

    expect(paths).not.toContain(".hidden/secret.ts");
    expect(paths).not.toContain(".randomrc");
    expect(paths).toContain(".eslintrc.json");
  });

  it("never sends env files, lockfiles or node_modules to a reviewer", async () => {
    await write(".env", "SECRET=1\n");
    await write(".env.production", "SECRET=2\n");
    await write("config/.env", "SECRET=3\n");
    await write("package-lock.json", "{}\n");
    await write("node_modules/pkg/index.js", "module.exports = 1;\n");

    const paths = (await collectSourceFiles(tmpDir)).map((f) => f.path);

    expect(paths).toEqual([]);
  });

  it("skips files larger than 500KB", async () => {
    await write("big.ts", "x".repeat(500_001));
    await write("small.ts", "export const ok = true;\n");

    const paths = (await collectSourceFiles(tmpDir)).map((f) => f.path);

    expect(paths).toEqual(["small.ts"]);
  });
});

describe("security/index.ts batching", () => {
  it("splits files at the configured character limit", () => {
    const files = [
      { path: "a.ts", content: "a".repeat(40) },
      { path: "b.ts", content: "b".repeat(40) },
      { path: "c.ts", content: "c".repeat(40) },
    ];

    expect(createBatches(files, 70).map((b) => b.map((f) => f.path))).toEqual([["a.ts"], ["b.ts"], ["c.ts"]]);
    expect(createBatches(files, 100)).toEqual([["a.ts", "b.ts"].map((p) => files.find((f) => f.path === p)!), [files[2]]]);
    expect(createBatches(files, 1000)).toHaveLength(1);
  });

  it("reads the batch budget from FINISHOPS_REVIEW_BATCH_CHARS", () => {
    expect(batchChars()).toBe(80_000);
    process.env.FINISHOPS_REVIEW_BATCH_CHARS = "20000";
    expect(batchChars()).toBe(20_000);
    process.env.FINISHOPS_REVIEW_BATCH_CHARS = "not-a-number";
    expect(batchChars()).toBe(80_000);
  });
});

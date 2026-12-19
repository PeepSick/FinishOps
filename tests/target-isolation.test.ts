import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { promises as fs, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_CWD = process.cwd();

async function freshImport() {
  vi.resetModules();
  return import("../src/lib/target");
}

let realExternalDir: string;

beforeEach(async () => {
  // Stand-in for the real incident: a persisted data/target.json pointing at
  // an unrelated, real, existing directory on disk (the actual bug used
  // "C:\\usbv2", which happened to exist on that machine).
  realExternalDir = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-external-real-dir-"));
});

afterEach(async () => {
  process.chdir(ORIGINAL_CWD);
  process.env = { ...ORIGINAL_ENV };
  await fs.rm(realExternalDir, { recursive: true, force: true });
});

describe("target.ts: test-isolation guard against a real persisted data/target.json", () => {
  it("under Vitest, targetRoot() ignores a persisted target.json and falls back to process.cwd(), even when FINISHOPS_TARGET_ROOT/process.chdir were not set", async () => {
    // Simulate the exact incident: a real data/target.json on disk, pointing
    // at a real, existing external directory, sitting at the path target.ts
    // would use BY DEFAULT (no FINISHOPS_TARGET_FILE override) relative to
    // whatever process.cwd() happens to be right now.
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-project-cwd-"));
    mkdirSync(path.join(projectDir, "data"), { recursive: true });
    writeFileSync(
      path.join(projectDir, "data", "target.json"),
      JSON.stringify({ root: realExternalDir, connected: true }),
    );
    process.chdir(projectDir);

    delete process.env.FINISHOPS_TARGET_ROOT;
    delete process.env.FINISHOPS_TARGET_FILE;
    expect(process.env.VITEST).toBeTruthy();

    const mod = await freshImport();
    // Must NOT resolve to the persisted external directory.
    expect(mod.targetRoot()).not.toBe(path.resolve(realExternalDir));
    // Must fall back to process.cwd() (this process's own, contained temp dir).
    expect(mod.targetRoot()).toBe(process.cwd());

    process.chdir(ORIGINAL_CWD);
    await fs.rm(projectDir, { recursive: true, force: true });
  });

  it("still honors an explicit FINISHOPS_TARGET_ROOT override (tests can opt in to a chosen dir)", async () => {
    process.env.FINISHOPS_TARGET_ROOT = realExternalDir;
    const mod = await freshImport();
    expect(mod.targetRoot()).toBe(path.resolve(realExternalDir));
  });

  it("still honors an explicit FINISHOPS_TARGET_FILE override for reading a controlled target.json", async () => {
    const controlledFile = path.join(realExternalDir, "controlled-target.json");
    const pointedRoot = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-pointed-root-"));
    writeFileSync(controlledFile, JSON.stringify({ root: pointedRoot, connected: true }));

    process.env.FINISHOPS_TARGET_FILE = controlledFile;
    delete process.env.FINISHOPS_TARGET_ROOT;
    const mod = await freshImport();
    expect(mod.targetRoot()).toBe(path.resolve(pointedRoot));

    await fs.rm(pointedRoot, { recursive: true, force: true });
  });

  it("isTargetConnected() defaults to false under Vitest instead of trusting a persisted file", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-project-cwd-"));
    mkdirSync(path.join(projectDir, "data"), { recursive: true });
    writeFileSync(
      path.join(projectDir, "data", "target.json"),
      JSON.stringify({ root: realExternalDir, connected: true }),
    );
    process.chdir(projectDir);
    delete process.env.FINISHOPS_TARGET_ROOT;
    delete process.env.FINISHOPS_TARGET_FILE;

    const mod = await freshImport();
    expect(mod.isTargetConnected()).toBe(false);

    process.chdir(ORIGINAL_CWD);
    await fs.rm(projectDir, { recursive: true, force: true });
  });
});

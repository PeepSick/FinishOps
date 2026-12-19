import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  currentUserId,
  runInWorkspace,
  targetFileFor,
  workspaceDirFor,
} from "../src/lib/workspace";
import {
  targetRoot,
  setTargetRoot,
  isTargetConnected,
  __resetTargetCacheForTests,
} from "../src/lib/target";

/**
 * Per-user workspace (hosted tenancy).
 *
 * Previous state: all users shared one `data/target.json` file and one
 * `projects` row. These tests prove target resolution is separated per user
 * and a project connected by one user is not visible to another.
 */
describe("per-user workspace target resolution", () => {
  let tmp: string;
  let previousFile: string | undefined;
  let previousRoot: string | undefined;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "finishops-ws-"));
    previousFile = process.env.FINISHOPS_TARGET_FILE;
    previousRoot = process.env.FINISHOPS_TARGET_ROOT;
    process.env.FINISHOPS_TARGET_FILE = path.join(tmp, "target.json");
    delete process.env.FINISHOPS_TARGET_ROOT;
    __resetTargetCacheForTests();
  });

  afterEach(() => {
    if (previousFile === undefined) delete process.env.FINISHOPS_TARGET_FILE;
    else process.env.FINISHOPS_TARGET_FILE = previousFile;
    if (previousRoot === undefined) delete process.env.FINISHOPS_TARGET_ROOT;
    else process.env.FINISHOPS_TARGET_ROOT = previousRoot;
    __resetTargetCacheForTests();
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  function projectDir(name: string): string {
    const dir = path.join(tmp, name);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  it("uses a separate target file per user", () => {
    expect(targetFileFor(null)).toBe(path.join(tmp, "target.json"));
    expect(targetFileFor(7)).toBe(path.join(tmp, "target.json") + ".u7");
    expect(targetFileFor(8)).not.toBe(targetFileFor(7));
  });

  it("writes the connected repo only to the owner's file", () => {
    const a = projectDir("alpha");
    runInWorkspace(1, () => setTargetRoot(a));

    // User 1 sees their own project...
    expect(runInWorkspace(1, () => targetRoot())).toBe(a);
    expect(runInWorkspace(1, () => isTargetConnected())).toBe(true);

    // ...user 2 sees nothing; user 1's file does not leak to them.
    expect(runInWorkspace(2, () => isTargetConnected())).toBe(false);
    expect(() => runInWorkspace(2, () => targetRoot())).toThrow(/No project connected/);

    // Self-host/no-session context is unaffected too.
    expect(isTargetConnected()).toBe(false);
    expect(fs.existsSync(path.join(tmp, "target.json"))).toBe(false);
  });

  it("keeps two users' repos apart", () => {
    const a = projectDir("alpha");
    const b = projectDir("beta");

    runInWorkspace(1, () => setTargetRoot(a));
    runInWorkspace(2, () => setTargetRoot(b));

    expect(runInWorkspace(1, () => targetRoot())).toBe(a);
    expect(runInWorkspace(2, () => targetRoot())).toBe(b);
    expect(runInWorkspace(1, () => isTargetConnected())).toBe(true);
    expect(runInWorkspace(2, () => isTargetConnected())).toBe(true);
  });

  it("never reads the global FINISHOPS_TARGET_ROOT env inside a user context", () => {
    const shared = projectDir("shared");
    process.env.FINISHOPS_TARGET_ROOT = shared;

    // User context ignores env: otherwise all users would scan the same
    // folder (old single-tenant behavior).
    expect(runInWorkspace(3, () => isTargetConnected())).toBe(false);
    expect(() => runInWorkspace(3, () => targetRoot())).toThrow(/No project connected/);

    // No-session (self-host) context continues to use env.
    expect(isTargetConnected()).toBe(false);
    expect(targetRoot()).toBe(shared);
  });

  it("keeps clone/upload directories per user", () => {
    expect(workspaceDirFor(null)).toBe(path.join(process.cwd(), ".workspaces"));
    expect(workspaceDirFor(4)).toBe(path.join(process.cwd(), ".workspaces", "u4"));
    expect(workspaceDirFor(4)).not.toBe(workspaceDirFor(5));
  });

  it("exposes the session user inside the async context", async () => {
    await runInWorkspace(9, async () => {
      expect(currentUserId()).toBe(9);
      await Promise.resolve();
      expect(currentUserId()).toBe(9);
    });
    expect(currentUserId()).toBe(null);
  });
});

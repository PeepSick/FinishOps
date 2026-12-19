import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// src/lib/platform.server.ts imports the "server-only" package, which Next.js
// resolves via an internal webpack alias (node_modules/next/dist/compiled/server-only)
// at build/dev time. It is not installed as a real, separately-resolvable
// package, so importing platform.server.ts under plain Vitest (no Next.js
// bundler) fails with "Cannot find package 'server-only'" unless stubbed.
vi.mock("server-only", () => ({}));

/**
 * FO-1: command injection surface.
 *
 * src/lib/github.ts and src/lib/ship-doctor.ts (and the real production
 * caller, src/lib/platform.server.ts) used to build a shell command string
 * via exec(`git ${args}`) with untrusted values (commit message, tag
 * message, ...) interpolated directly. All three now use
 * execFile("git", [...argsArray], ...) instead, which invokes the `git`
 * binary directly (argv array) with no shell in between — shell
 * metacharacters in a value (";", "`...`", "$(...)") are passed to git as
 * literal bytes of one argument, never parsed by a shell.
 *
 * These tests prove that end-to-end against a real temp git repository: a
 * classic injection payload is used as a commit message, and we assert
 * (a) it lands in the commit as-is (git log shows it literally), and
 * (b) no side effect of the "injected" command actually happened (no file
 * named by the payload was created, no marker file exists).
 */

let tmpDir: string;
let markerPath: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-inject-test-"));
  markerPath = path.join(tmpDir, "PWNED");
  await execFileAsync("git", ["init", "-q"], { cwd: tmpDir });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: tmpDir });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: tmpDir });
  await fs.writeFile(path.join(tmpDir, "file.txt"), "hello\n", "utf8");
  await execFileAsync("git", ["add", "-A"], { cwd: tmpDir });
  // A real first commit, so the injection-payload commit made by the code
  // under test is never the repo's root commit (git annotates that specially
  // as "[main (root-commit) abcd123]", which is irrelevant to this test and
  // would otherwise interact with an unrelated pre-existing hash-parsing
  // regex in github.ts).
  await execFileAsync("git", ["commit", "-m", "initial"], { cwd: tmpDir });
  await fs.writeFile(path.join(tmpDir, "file.txt"), "hello again\n", "utf8");
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

const INJECTION_PAYLOADS: Array<{ label: string; message: string }> = [
  { label: "semicolon + rm -rf", message: '"; rm -rf x"' },
  { label: "command substitution", message: "commit $(touch PWNED)" },
  { label: "backticks", message: "commit `touch PWNED`" },
];

describe("FO-1: exec -> execFile command injection fix", () => {
  describe("src/lib/github.ts commit() (execFile, argv array)", () => {
    for (const { label, message } of INJECTION_PAYLOADS) {
      it(`treats a "${label}" commit message as a literal string, not shell input`, async () => {
        vi.resetModules();
        process.env.FINISHOPS_TARGET_ROOT = tmpDir;
        const { commit } = await import("../src/lib/github");

        const result = await commit(message);
        expect(result.hash).not.toBe("unknown");

        // The injected side effect must never have happened.
        await expect(fs.access(markerPath)).rejects.toThrow();

        // The message must have been stored literally as the commit subject.
        const { stdout } = await execFileAsync("git", ["log", "-1", "--format=%s"], {
          cwd: tmpDir,
        });
        expect(stdout.trim()).toBe(message);

        delete process.env.FINISHOPS_TARGET_ROOT;
      });
    }
  });

  describe("src/lib/platform.server.ts commit() (execFile + input validation)", () => {
    for (const { label, message } of INJECTION_PAYLOADS) {
      it(`fails closed (rejects) a "${label}" commit message instead of running it`, async () => {
        vi.resetModules();
        process.env.FINISHOPS_TARGET_ROOT = tmpDir;
        const { commit } = await import("../src/lib/platform.server");

        // platform.server.ts is the real production path (/api/github) and
        // layers explicit shell-metacharacter validation on top of
        // execFile: this is even stricter than "goes in literally" — it
        // never reaches git at all.
        await expect(commit(message)).rejects.toThrow(/Invalid characters/);

        // No commit was created, and definitely no injected side effect.
        await expect(fs.access(markerPath)).rejects.toThrow();

        delete process.env.FINISHOPS_TARGET_ROOT;
      });
    }

    it("still commits a normal message correctly (no regression)", async () => {
      vi.resetModules();
      process.env.FINISHOPS_TARGET_ROOT = tmpDir;
      const { commit } = await import("../src/lib/platform.server");
      const result = await commit("fix: normal commit message");
      expect(result.hash).not.toBe("unknown");
      delete process.env.FINISHOPS_TARGET_ROOT;
    });
  });
});

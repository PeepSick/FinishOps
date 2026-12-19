import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  safeName,
  shortHash,
  isInside,
  allowedLocalRoots,
  resolveAllowedLocalDir,
  safeUploadDestination,
} from "../src/lib/fs-safety";

/**
 * Regression tests for the P0 filesystem hardening (security audit).
 *
 * These are pure unit tests around src/lib/fs-safety.ts: real temporary
 * directories, no network, no database. Only the helpers are exercised here;
 * the route wiring (file/size caps, workspace reset) is covered separately.
 *
 * Original FINISHOPS_LOCAL_ROOTS is restored after every test so a stray
 * allowlist cannot leak into other test files.
 */

const ORIGINAL_LOCAL_ROOTS = process.env.FINISHOPS_LOCAL_ROOTS;
const tempDirs: string[] = [];

function mkTemp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  // Canonical form: on macOS os.tmpdir() is a symlink (/var -> /private/var),
  // and on Windows the short 8.3 name may differ from the long one.
  return fs.realpathSync(dir);
}

function setRoots(value: string | undefined) {
  if (value === undefined) delete process.env.FINISHOPS_LOCAL_ROOTS;
  else process.env.FINISHOPS_LOCAL_ROOTS = value;
}

beforeEach(() => {
  delete process.env.FINISHOPS_LOCAL_ROOTS;
});

afterEach(() => {
  // Order matters on Windows: junctions are removed with their parent tree.
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  if (ORIGINAL_LOCAL_ROOTS === undefined) delete process.env.FINISHOPS_LOCAL_ROOTS;
  else process.env.FINISHOPS_LOCAL_ROOTS = ORIGINAL_LOCAL_ROOTS;
});

describe("safeName", () => {
  const FALLBACK = "fallback-name";

  it.each([
    ["..", "parent directory"],
    [".", "current directory"],
    ["a/b", "forward slash"],
    ["a\\b", "backslash"],
    ["", "empty string"],
    ["   ", "whitespace only"],
    ["C:", "drive letter"],
    ["C:\\Windows", "absolute Windows path"],
    ["/etc/passwd", "absolute POSIX path"],
    ["a..b", "embedded double dot"],
    ["...", "triple dot"],
    [".env", "leading dot"],
    ["-rf", "leading dash"],
    ["..\\..\\x", "windows traversal"],
    ["a\0b", "NUL byte"],
    ["münchen", "non-ASCII letters"],
    ["repo name", "space inside"],
  ])("rejects %j (%s) and returns the fallback", (raw) => {
    expect(safeName(raw, FALLBACK)).toBe(FALLBACK);
  });

  it("returns the fallback for null and undefined", () => {
    expect(safeName(null, FALLBACK)).toBe(FALLBACK);
    expect(safeName(undefined, FALLBACK)).toBe(FALLBACK);
  });

  it.each(["my-repo_1", "repo.v2", "a", "A1", "x".repeat(64)])(
    "keeps a valid name unchanged: %j",
    (raw) => {
      expect(safeName(raw, FALLBACK)).toBe(raw);
    },
  );

  it("trims surrounding whitespace before validating", () => {
    expect(safeName("  my-repo_1  ", FALLBACK)).toBe("my-repo_1");
  });

  it("rejects names longer than 64 characters (boundary: 64 ok, 65 not)", () => {
    expect(safeName("a".repeat(64), FALLBACK)).toBe("a".repeat(64));
    expect(safeName("a".repeat(65), FALLBACK)).toBe(FALLBACK);
  });

  it("returns the caller's fallback verbatim", () => {
    expect(safeName("..", `repo-${shortHash("https://example.com/x.git")}`)).toMatch(
      /^repo-[0-9a-f]{8}$/,
    );
  });
});

describe("shortHash", () => {
  it("is a deterministic 8-character lowercase hex suffix", () => {
    const first = shortHash("https://example.com/repo.git");
    expect(first).toMatch(/^[0-9a-f]{8}$/);
    expect(shortHash("https://example.com/repo.git")).toBe(first);
  });

  it("differs for different inputs", () => {
    expect(shortHash("a")).not.toBe(shortHash("b"));
  });
});

describe("isInside", () => {
  it("treats an identical path as inside", () => {
    expect(isInside("/tmp/ws", "/tmp/ws")).toBe(true);
  });

  it("treats a real child as inside", () => {
    expect(isInside("/tmp/ws/src", "/tmp/ws")).toBe(true);
    expect(isInside("/tmp/ws/a/b/c", "/tmp/ws")).toBe(true);
  });

  it("does not confuse a sibling whose name starts with the parent path", () => {
    // The classic startsWith() bug: "/tmp/ws-evil".startsWith("/tmp/ws") is true.
    expect(isInside("/tmp/ws-evil", "/tmp/ws")).toBe(false);
    expect(isInside("/tmp/ws-evil/evil.txt", "/tmp/ws")).toBe(false);
  });

  it("rejects the parent of the given root and unrelated paths", () => {
    expect(isInside("/tmp", "/tmp/ws")).toBe(false);
    expect(isInside("/var/log", "/tmp/ws")).toBe(false);
  });

  it("does not let '..' escape through a relative hop", () => {
    expect(isInside("/tmp/ws/../ws-evil", "/tmp/ws")).toBe(false);
  });

  it("tolerates a trailing separator on the parent", () => {
    expect(isInside(path.join("/tmp/ws", "child"), "/tmp/ws/")).toBe(true);
  });

  it("rejects a path on another Windows drive (skipped elsewhere)", () => {
    if (process.platform !== "win32") return;
    expect(isInside("D:\\data\\ws", "C:\\data\\ws")).toBe(false);
  });
});

describe("safeUploadDestination", () => {
  let base: string;

  beforeEach(() => {
    base = mkTemp("finishops-upload-base-");
  });

  it("accepts a simple relative file and returns a path inside base", () => {
    const dest = safeUploadDestination(base, "src/index.ts");
    expect(dest).toBe(path.join(base, "src", "index.ts"));
    expect(dest).not.toBeNull();
    expect(isInside(dest as string, base)).toBe(true);
    expect(dest).not.toBe(base);
  });

  it("accepts nested paths and normalises mixed separators", () => {
    const dest = safeUploadDestination(base, "src\\deep/nested/file.ts");
    expect(dest).toBe(path.join(base, "src", "deep", "nested", "file.ts"));
    expect(isInside(dest as string, base)).toBe(true);
  });

  it("collapses duplicate separators", () => {
    expect(safeUploadDestination(base, "a//b.ts")).toBe(path.join(base, "a", "b.ts"));
  });

  it("accepts a directory entry with a trailing separator", () => {
    const dest = safeUploadDestination(base, "src/");
    expect(dest).toBe(path.join(base, "src"));
    expect(isInside(dest as string, base)).toBe(true);
  });

  it("keeps dot-prefixed names that are not '.' or '..'", () => {
    const dest = safeUploadDestination(base, "..hidden/file");
    expect(dest).toBe(path.join(base, "..hidden", "file"));
    expect(isInside(dest as string, base)).toBe(true);
  });

  it.each([
    ["../evil", "parent traversal with forward slash"],
    ["..\\evil", "parent traversal with backslash"],
    ["a/../../b", "traversal in the middle"],
    ["a\\..\\..\\b", "windows traversal in the middle"],
    ["/etc/passwd", "absolute POSIX path"],
    ["C:\\Windows\\x", "absolute Windows path"],
    ["C:/Windows/x", "absolute Windows path with forward slash"],
    ["", "empty string"],
    [".", "current directory"],
    ["..", "parent directory"],
    ["./x", "explicit current-directory segment"],
    ["a/./b", "current-directory segment in the middle"],
    ["a\0b", "NUL byte"],
    [path.join("..", "outside.txt"), "escaped via path.join"],
  ])("rejects %j (%s)", (rel) => {
    expect(safeUploadDestination(base, rel)).toBeNull();
  });

  it("never returns base itself", () => {
    expect(safeUploadDestination(base, "/")).toBeNull();
    expect(safeUploadDestination(base, "\\")).toBeNull();
    expect(safeUploadDestination(base, "///")).toBeNull();
  });

  it("still contains the destination when base ends with a separator", () => {
    const dest = safeUploadDestination(base + path.sep, "src/index.ts");
    expect(dest).not.toBeNull();
    expect(isInside(dest as string, base)).toBe(true);
  });

  it("contains every accepted destination, even for unusual but legal names", () => {
    const candidates = [
      "src/çok-güzel.txt",
      "a b/c d.ts",
      "x.js",
      "deep/deeper/deepest/.gitignore",
    ];
    for (const rel of candidates) {
      const dest = safeUploadDestination(base, rel);
      expect(dest, rel).not.toBeNull();
      expect(isInside(dest as string, base), rel).toBe(true);
    }
  });
});

describe("allowedLocalRoots", () => {
  it("returns an empty list when FINISHOPS_LOCAL_ROOTS is not set", () => {
    expect(allowedLocalRoots()).toEqual([]);
  });

  it("returns an empty list for a whitespace/separator-only value", () => {
    process.env.FINISHOPS_LOCAL_ROOTS = "  , ;  ";
    expect(allowedLocalRoots()).toEqual([]);
  });

  it("reads comma-separated roots in order", () => {
    const first = mkTemp("finishops-root-a-");
    const second = mkTemp("finishops-root-b-");
    process.env.FINISHOPS_LOCAL_ROOTS = `${first},${second}`;
    expect(allowedLocalRoots()).toEqual([first, second]);
  });

  it("reads semicolon-separated roots", () => {
    const first = mkTemp("finishops-root-a-");
    const second = mkTemp("finishops-root-b-");
    process.env.FINISHOPS_LOCAL_ROOTS = `${first};${second}`;
    expect(allowedLocalRoots()).toEqual([first, second]);
  });

  it("accepts mixed separators and surrounding spaces", () => {
    const first = mkTemp("finishops-root-a-");
    const second = mkTemp("finishops-root-b-");
    process.env.FINISHOPS_LOCAL_ROOTS = ` ${first} ; ${second} `;
    expect(allowedLocalRoots()).toEqual([first, second]);
  });

  it("silently skips entries that do not exist but keeps valid ones", () => {
    const valid = mkTemp("finishops-root-valid-");
    const missing = path.join(os.tmpdir(), `finishops-missing-${shortHash(String(Date.now()))}`);
    process.env.FINISHOPS_LOCAL_ROOTS = `${missing},${valid}`;
    expect(allowedLocalRoots()).toEqual([valid]);
    expect(fs.existsSync(missing)).toBe(false);
  });

  it("normalises a trailing separator through realpath", () => {
    const root = mkTemp("finishops-root-");
    process.env.FINISHOPS_LOCAL_ROOTS = root + path.sep;
    expect(allowedLocalRoots()).toEqual([root]);
  });
});

describe("resolveAllowedLocalDir", () => {
  it("returns null when local browsing is disabled (no allowlist)", () => {
    const dir = mkTemp("finishops-local-dir-");
    expect(resolveAllowedLocalDir(dir)).toBeNull();
  });

  it("returns null for an empty or blank allowlist", () => {
    const dir = mkTemp("finishops-local-dir-");
    process.env.FINISHOPS_LOCAL_ROOTS = " , ;; ";
    expect(resolveAllowedLocalDir(dir)).toBeNull();
  });

  it("accepts the root itself and real subdirectories", () => {
    const root = mkTemp("finishops-local-root-");
    const sub = path.join(root, "project");
    const deep = path.join(sub, "src");
    fs.mkdirSync(deep, { recursive: true });
    process.env.FINISHOPS_LOCAL_ROOTS = root;

    expect(resolveAllowedLocalDir(root)).toBe(root);
    expect(resolveAllowedLocalDir(sub)).toBe(fs.realpathSync(sub));
    expect(resolveAllowedLocalDir(deep)).toBe(fs.realpathSync(deep));
  });

  it("rejects paths outside the allowlist, including a prefix-lookalike sibling", () => {
    const root = mkTemp("finishops-local-root-");
    const outside = mkTemp("finishops-local-outside-");
    const sibling = root + "-evil";
    fs.mkdirSync(sibling, { recursive: true });
    process.env.FINISHOPS_LOCAL_ROOTS = root;

    expect(resolveAllowedLocalDir(outside)).toBeNull();
    expect(resolveAllowedLocalDir(sibling)).toBeNull();
    // A traversal that lands next to the root must not pass either.
    expect(resolveAllowedLocalDir(path.join(root, "..", path.basename(sibling)))).toBeNull();
  });

  it("returns null for a path that does not exist", () => {
    const root = mkTemp("finishops-local-root-");
    process.env.FINISHOPS_LOCAL_ROOTS = root;
    expect(resolveAllowedLocalDir(path.join(root, "nope", "missing"))).toBeNull();
  });

  it("accepts a relative path resolved against the working directory inside the root", () => {
    const root = mkTemp("finishops-local-root-");
    const sub = path.join(root, "relative-project");
    fs.mkdirSync(sub, { recursive: true });
    process.env.FINISHOPS_LOCAL_ROOTS = root;

    const originalCwd = process.cwd();
    try {
      process.chdir(root);
      expect(resolveAllowedLocalDir("relative-project")).toBe(fs.realpathSync(sub));
    } finally {
      process.chdir(originalCwd);
    }
  });

  it("rejects an escape through a symlink/junction (skipped if the OS refuses to create one)", (ctx) => {
    const root = mkTemp("finishops-local-root-");
    const outside = mkTemp("finishops-local-outside-");
    const link = path.join(root, "escape-link");
    try {
      fs.symlinkSync(outside, link, process.platform === "win32" ? "junction" : "dir");
    } catch {
      // e.g. Windows without the privilege, or a filesystem without links.
      ctx.skip();
      return;
    }

    process.env.FINISHOPS_LOCAL_ROOTS = root;
    expect(resolveAllowedLocalDir(link)).toBeNull();
    // The link target must still exist: resolving must not delete anything.
    expect(fs.existsSync(outside)).toBe(true);
  });

  it("does not leak FINISHOPS_LOCAL_ROOTS between tests", () => {
    // The previous test set the variable; afterEach must have unset/restored it.
    expect(process.env.FINISHOPS_LOCAL_ROOTS).toBe(ORIGINAL_LOCAL_ROOTS);
  });
});

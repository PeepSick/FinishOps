import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

/**
 * Filesystem safety helpers (security hardening, P0).
 *
 * Every path that comes from a request (uploaded folder name, git URL, local
 * directory picker) goes through here before it touches the disk. The rule is
 * simple: build an absolute path, then prove it is still inside the directory
 * we intended. A prefix check with `startsWith` is not enough ("/tmp/ws" also
 * matches "/tmp/ws-evil"), so containment is computed with path.relative.
 */

/** A single path segment or short folder name that is safe to join. */
const SAFE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

export function safeName(raw: string | undefined | null, fallback: string): string {
  const name = (raw ?? "").trim();
  if (
    name &&
    name !== "." &&
    name !== ".." &&
    SAFE_NAME_RE.test(name) &&
    !name.includes("..")
  ) {
    return name;
  }
  return fallback;
}

/** Deterministic short suffix for names derived from untrusted input. */
export function shortHash(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 8);
}

/** True when `child` is `parent` itself or lives below it. Both must be absolute. */
export function isInside(child: string, parent: string): boolean {
  const rel = path.relative(parent, child);
  if (rel === "") return true;
  if (path.isAbsolute(rel)) return false;
  // Compare the whole first segment: "..hidden" is a normal file name, while
  // ".." and "../x" escape the parent. A bare startsWith("..") would reject the
  // former and, worse, hide the distinction from callers.
  return rel !== ".." && !rel.startsWith(`..${path.sep}`);
}

/**
 * Directories the server is allowed to read as a project source.
 * Configured with FINISHOPS_LOCAL_ROOTS (comma or semicolon separated).
 * Empty by default: on a hosted install picking an arbitrary server path is an
 * information-disclosure and write primitive, so it stays off until an operator
 * opts in with an explicit allowlist.
 */
export function allowedLocalRoots(): string[] {
  const raw = process.env.FINISHOPS_LOCAL_ROOTS ?? "";
  const parts = raw.split(/[;,]/).map((s) => s.trim()).filter(Boolean);
  const roots: string[] = [];
  for (const part of parts) {
    try {
      roots.push(fs.realpathSync(path.resolve(part)));
    } catch {
      // Missing/inaccessible allowlist entry is skipped, never widened.
    }
  }
  return roots;
}

/**
 * Resolve a user-supplied directory to its real path and confirm it sits under
 * one of the allowlisted roots. Returns null when local browsing is disabled or
 * the path escapes every root (including through a symlink).
 */
export function resolveAllowedLocalDir(input: string): string | null {
  const roots = allowedLocalRoots();
  if (roots.length === 0) return null;

  let real: string;
  try {
    real = fs.realpathSync(path.resolve(input));
  } catch {
    return null;
  }

  return roots.some((root) => isInside(real, root)) ? real : null;
}

/**
 * Turn an untrusted relative upload path into a safe absolute destination.
 * Rejects absolute paths, drive letters, NUL bytes, empty/`.`/`..` segments and
 * anything that resolves outside `base`.
 */
export function safeUploadDestination(base: string, rel: string): string | null {
  if (!rel || rel.includes("\0")) return null;
  if (path.isAbsolute(rel) || /^[A-Za-z]:/.test(rel)) return null;

  const segments = rel.split(/[\\/]+/).filter((s) => s.length > 0);
  if (segments.length === 0) return null;
  const blockedSegment = segments.some((s) => {
    if (s === "." || s === "..") return true;
    if (/[\u0000-\u001f\u007f:]/.test(s)) return true;
    // Forms Windows can resolve to the same folder: trailing dot/space, ".git ",
    // ".git.", device names (CON/NUL/COM1...) and ADS (name:stream).
    if (s !== s.trimEnd() || s.endsWith(".")) return true;
    if (/^\.git[ .]*$/i.test(s)) return true;
    if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(s)) return true;
    return false;
  });
  if (blockedSegment) return null;

  const baseAbs = path.resolve(base);
  // Every existing intermediate component must be a real directory; symlinks/junctions
  // cannot be used to write outside base. If base does not exist (the caller will create it),
  // a syntactic check is enough.
  let cur = baseAbs;
  let baseExists = false;
  try {
    const baseStat = fs.lstatSync(baseAbs);
    if (baseStat.isSymbolicLink() || !baseStat.isDirectory()) return null;
    baseExists = true;
  } catch {
    /* base does not exist yet */
  }
  if (baseExists) {
    for (let i = 0; i < segments.length; i++) {
      cur = path.join(cur, segments[i]);
      try {
        const st = fs.lstatSync(cur);
        if (st.isSymbolicLink()) return null;
        const last = i === segments.length - 1;
        if (!last && !st.isDirectory()) return null;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException)?.code;
        if (code === "ENOENT") break;
        return null;
      }
    }
  }

  const dest = path.resolve(baseAbs, ...segments);
  return isInside(dest, baseAbs) && dest !== baseAbs ? dest : null;
}

/**
 * Lists subdirectories under the allowed root. Symlinks/junctions are excluded
 * (their targets may be outside the root); only real directories are returned.
 */
export function listAllowedSubdirs(dir: string): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    throw new Error("readdir failed");
  }
  return entries
    .filter((entry) => entry.isDirectory() && !entry.isSymbolicLink())
    .map((entry) => entry.name)
    .sort();
}

/**
 * Safely resolves a fixed relative path within the target root (e.g. a file
 * finishers will write). Rejects paths that pass through a symlink in any
 * existing intermediate component; thus a cloned repo's `docs -> /etc` symlink
 * cannot be used to write outside the root. Returns null if the root does not
 * exist or is not a directory.
 */
export function safePathInsideRoot(root: string, rel: string): string | null {
  if (!rel || rel.includes("\0")) return null;
  if (path.isAbsolute(rel) || /^[A-Za-z]:/.test(rel)) return null;
  const segments = rel.split(/[\\/]+/).filter((s) => s.length > 0);
  if (segments.length === 0) return null;
  if (
    segments.some((seg) => {
      if (seg === "." || seg === "..") return true;
      if (/[\u0000-\u001f\u007f:]/.test(seg)) return true;
      if (seg !== seg.trimEnd() || seg.endsWith(".")) return true;
      if (/^\.git[ .]*$/i.test(seg)) return true;
      return false;
    })
  ) {
    return null;
  }

  let realRoot: string;
  try {
    realRoot = fs.realpathSync(path.resolve(root));
    if (!fs.statSync(realRoot).isDirectory()) return null;
  } catch {
    return null;
  }

  let cur = realRoot;
  for (let i = 0; i < segments.length; i++) {
    cur = path.join(cur, segments[i]);
    try {
      const st = fs.lstatSync(cur);
      if (st.isSymbolicLink()) return null;
      if (i < segments.length - 1 && !st.isDirectory()) return null;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code === "ENOENT") break;
      return null;
    }
  }
  const dest = path.resolve(realRoot, ...segments);
  return isInside(dest, realRoot) && dest !== realRoot ? dest : null;
}

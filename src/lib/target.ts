import fs from "node:fs";
import { promises as fsPromises } from "node:fs";
import path from "node:path";
import { currentUserId, targetFileFor } from "./workspace";

/**
 * Single resolution point for the repository FinishOps operates on.
 *
 * Resolution order (per workspace):
 *   1. Legacy single-tenant: FINISHOPS_TARGET_ROOT env (set at runtime by /api/project)
 *   2. Persisted selection in data/targets/<userId>.json (data/target.json for self-host)
 *   3. Self-host only, nothing selected: the server's own root (process.cwd())
 *
 * A selected-but-missing directory, or an account with no selection, throws
 * TargetUnavailableError (HTTP 409) instead of falling back.
 *
 * Separate file per user: in the hosted version, two users cannot see each other's
 * target folder. `FINISHOPS_TARGET_ROOT` is read only in the no-session (self-host)
 * setup; global env cannot be shared in a user context.
 */
// Resolved lazily (not cached in a module-level const) so that a later
// process.cwd() change (process.chdir, e.g. in tests) is honored. Previously
// this was a top-level `const TARGET_FILE = ...` computed once at import
// time from process.cwd() — any code (or test) that called process.chdir()
// after the module first loaded kept reading/writing the *original* cwd's
// data/target.json regardless, silently leaking whatever target was
// persisted there (see tests/finishers.test.ts fix, FO-1).

/** The selected project directory is missing/unreadable or the account has not connected a project yet. */
export class TargetUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TargetUnavailableError";
  }
}

const MISSING_MESSAGE =
  "The connected project directory is unavailable. Reconnect it in Project Source.";
const UNCONNECTED_MESSAGE = "No project connected. Connect a repository in Project Source.";

function readTargetSync(): { root?: string; connected?: boolean } {
  // Test-isolation guard (FO-1 data-loss follow-up, 23.09.2026 incident):
  // under a test runner (Vitest sets process.env.VITEST), never read a
  // persisted target file unless a test has explicitly opted in via
  // FINISHOPS_TARGET_FILE. Without this, any test that forgets to isolate
  // itself (no process.chdir + no FINISHOPS_TARGET_ROOT/_FILE) would
  // silently inherit whatever real project a developer had connected via
  // Project Source on this machine — which is exactly how an earlier test
  // run wrote CHANGELOG.md/RELEASE_NOTES.md/VERSION/Dockerfile/
  // RELEASE_MANIFEST.json into an unrelated external directory
  // (C:\usbv2) instead of a temp dir. This makes that class of leak
  // structurally impossible going forward, independent of any single
  // test file remembering to isolate itself correctly.
  if (process.env.VITEST && !process.env.FINISHOPS_TARGET_FILE) {
    return {};
  }
  const file = targetFileFor(currentUserId());
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as { root?: string; connected?: boolean };
  } catch {
    // A corrupt record does not count as "no selection"; otherwise it would fall back to the server directory.
    throw new TargetUnavailableError(MISSING_MESSAGE);
  }
}

/**
 * Selected project root. Errors if a selection exists but the directory is missing;
 * never silently falls back to the server directory. `process.cwd()` is used only in a no-session (self-host)
 * setup and when no selection has been made.
 */
export function targetRoot(): string {
  const userId = currentUserId();
  // Global env is valid only in a no-session single-tenant setup.
  const env = userId === null ? process.env.FINISHOPS_TARGET_ROOT?.trim() : undefined;
  if (env) return existingDirectory(env);

  const parsed = readTargetSync();
  if (parsed.root) return existingDirectory(parsed.root);
  if (userId !== null) throw new TargetUnavailableError(UNCONNECTED_MESSAGE);
  return process.cwd();
}

export function setTargetRoot(root: string): string {
  const abs = path.resolve(root);
  const userId = currentUserId();

  // Writing to env in a user context leaks to other users; write only to the
  // user's own file. The no-session setup preserves the old behavior.
  if (userId === null) {
    process.env.FINISHOPS_TARGET_ROOT = abs;
  }

  const file = targetFileFor(userId);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    JSON.stringify(
      { root: abs, connected: true, updatedAt: new Date().toISOString() },
      null,
      2,
    ),
  );
  return abs;
}

/**
 * True only after a project has been explicitly connected via Project Source.
 * Before that, FinishOps must show an empty (all-zero) dashboard rather than
 * scanning/displaying its own source tree.
 */
export function isTargetConnected(): boolean {
  try {
    return readTargetSync().connected === true;
  } catch {
    // Record exists but is unreadable: count it as "connected" so targetRoot() reports a clear error.
    return true;
  }
}

/**
 * Transfers the legacy single-tenant setup's target to a user.
 *
 * On migration to the hosted version, `data/target.json` is left orphaned; it is copied
 * so the first user does not have to reconnect the project. Called only once
 * (together with the orphaned project transfer in ensure.ts).
 */
export function adoptLegacyTargetFile(userId: number): boolean {
  const legacy = path.join(process.cwd(), "data", "target.json");
  const target = targetFileFor(userId);
  try {
    if (fs.existsSync(target) || !fs.existsSync(legacy)) return false;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(legacy, target);
    return true;
  } catch {
    return false;
  }
}

/** Backward compatibility: resolution is no longer cached. */
export function __resetTargetCacheForTests(): void {}

function existingDirectory(p: string): string {
  try {
    if (fs.statSync(p).isDirectory()) return path.resolve(p);
  } catch { /* an error is raised below */ }
  throw new TargetUnavailableError(MISSING_MESSAGE);
}

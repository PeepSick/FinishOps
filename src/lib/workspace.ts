import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";

/**
 * Per-request workspace context.
 *
 * In the hosted version, each user sees only their own project; the target folder
 * and project row are isolated per user. So deeper helpers (`targetRoot`,
 * `ensureProject`, scanner, finishers) do not have to pass the user ID as a
 * parameter, the context is carried with `AsyncLocalStorage`.
 *
 * Self-host (single tenant): without a session, `userId = null` and the old behavior
 * (single `data/target.json`, orphaned project row) is preserved.
 */
export interface WorkspaceContext {
  /** Session owner; null for self-host/no-session requests. */
  userId: number | null;
}

/**
 * Header through which the proxy passes the verified session identity to the handler.
 * The proxy always overwrites any client-supplied header with the same name.
 */
export const USER_HEADER = "x-finishops-user-id";

const storage = new AsyncLocalStorage<WorkspaceContext>();

export function workspaceStore(): WorkspaceContext | undefined {
  return storage.getStore();
}

export function currentUserId(): number | null {
  return storage.getStore()?.userId ?? null;
}

/** For setting the context manually in tests and the worker. */
export function runInWorkspace<T>(userId: number | null, fn: () => T): T {
  return storage.run({ userId }, fn);
}

/** Sets the context for the rest of the request (at the start of a route handler). */
export function enterWorkspace(userId: number | null): void {
  storage.enterWith({ userId });
}

/**
 * Path to the target file. Separate file per user:
 * `data/targets/<userId>.json`. The legacy single-tenant setup continues to use
 * `data/target.json`.
 *
 * `FINISHOPS_TARGET_FILE` is used to pin the path in tests; in a user
 * context `.u<id>` is appended so tests do not overwrite each other's file.
 */
export function targetFileFor(userId: number | null): string {
  const override = process.env.FINISHOPS_TARGET_FILE;
  if (userId === null) {
    return override || path.join(process.cwd(), "data", "target.json");
  }
  if (override) return `${override}.u${userId}`;
  return path.join(process.cwd(), "data", "targets", `${userId}.json`);
}

/**
 * Root folder for cloned/uploaded projects. Separate directory per user:
 * `.workspaces/u<id>/`. Otherwise, when two users connect the same repository name,
 * one deletes the other's working copy.
 */
export function workspaceDirFor(userId: number | null): string {
  const base = path.join(process.cwd(), ".workspaces");
  return userId === null ? base : path.join(base, `u${userId}`);
}

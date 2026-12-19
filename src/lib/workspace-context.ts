import { headers } from "next/headers";
import { getSessionUser } from "./auth";
import { enterWorkspace, currentUserId, workspaceStore, USER_HEADER } from "./workspace";

/**
 * Called at the start of a route handler: writes the session owner into the workspace context.
 *
 * Why inside the handler: Next's proxy layer runs in a separate execution context,
 * and the AsyncLocalStorage store set there does not carry over to the handler. The proxy
 * passes the verified user identity via the `USER_HEADER` header; without the header it is
 * read from the session cookie.
 *
 * Without a session (self-host single-tenant setup), `userId = null` and all
 * target/project resolution returns to its old behavior.
 */
export async function bindSessionWorkspace(): Promise<number | null> {
  const existing = workspaceStore();
  if (existing) return existing.userId;

  // 1) Identity passed by the proxy with a verified signature + DB version.
  try {
    const forwarded = (await headers()).get(USER_HEADER);
    if (forwarded && /^\d+$/.test(forwarded)) {
      const userId = Number(forwarded);
      enterWorkspace(userId);
      return userId;
    }
  } catch {
    // No request context (worker, CLI); fall back to the cookie.
  }

  // 2) Direct read from the cookie (calls outside the proxy scope, tests).
  let userId: number | null = null;
  try {
    const user = await getSessionUser();
    userId = user?.id ?? null;
  } catch {
    // DB/session unreadable: fall back to self-host behavior, do not crash the request.
    userId = null;
  }
  enterWorkspace(userId);
  return userId;
}

/**
 * Returns which user the handler is running for; sets the context if it is not set.
 * Lets helpers (e.g. `ensureProject`) use it in one line.
 */
export async function requireWorkspaceUserId(): Promise<number | null> {
  const store = workspaceStore();
  if (store) return store.userId;
  return bindSessionWorkspace();
}

export { currentUserId };

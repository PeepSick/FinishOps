import { cookies } from "next/headers";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { SESSION_COOKIE, verifySessionClaims } from "./session";
import { enterWorkspace } from "./workspace";

export async function getSessionUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const claims = await verifySessionClaims(token);
  if (!claims) return null;

  try {
    const [u] = await db
      .select({
        id: users.id,
        username: users.username,
        plan: users.plan,
        sessionVersion: users.sessionVersion,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, claims.userId))
      .limit(1);

    if (!u) return null;
    // Even if the signature is valid, an outdated version means the session was revoked
    // (password change or "sign out everywhere").
    if (u.sessionVersion !== claims.version) return null;

    const { sessionVersion: _sessionVersion, ...user } = u;
    // Per-user workspace: target folder, project row and all
    // queries are resolved for the session owner (see src/lib/workspace.ts).
    enterWorkspace(user.id);
    return user;
  } catch {
    // If the DB is unreachable, the session is ignored — the intro is still shown.
    return null;
  }
}

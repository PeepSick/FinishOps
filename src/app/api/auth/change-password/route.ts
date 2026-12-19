import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyPassword, hashPassword } from "@/lib/password";
import { getSessionUser } from "@/lib/auth";
import {
  PASSWORD_CHANGE_LIMIT,
  consume,
  rateLimitedResponse,
} from "@/lib/rate-limit";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/session";

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Session required" }, { status: 401 });
  }

  const attemptKey = `change-password:${session.id}`;
  const attemptBudget = consume(attemptKey, PASSWORD_CHANGE_LIMIT);
  if (!attemptBudget.allowed) {
    return rateLimitedResponse(
      attemptBudget.retryAfterSeconds,
      "Too many password attempts. Please try again in a few minutes.",
    );
  }

  let body: { current?: unknown; next?: unknown };
  try {
    const raw = (await req.json()) as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    body = raw as { current?: unknown; next?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (body.current !== undefined && typeof body.current !== "string") {
    return NextResponse.json({ error: "Current password is required" }, { status: 400 });
  }
  if (body.next !== undefined && typeof body.next !== "string") {
    return NextResponse.json({ error: "New password is invalid" }, { status: 400 });
  }
  const current = body.current ?? "";
  const next = body.next ?? "";
  if (!current) {
    return NextResponse.json({ error: "Current password is required" }, { status: 400 });
  }
  if (next.length < 6) {
    return NextResponse.json(
      { error: "New password must be at least 6 characters" },
      { status: 400 },
    );
  }
  if (next === current) {
    return NextResponse.json(
      { error: "New password cannot be the same as the current password" },
      { status: 400 },
    );
  }

  const [u] = await db
    .select({
      id: users.id,
      passwordHash: users.passwordHash,
      sessionVersion: users.sessionVersion,
    })
    .from(users)
    .where(eq(users.id, session.id))
    .limit(1);

  if (!u || !verifyPassword(current, u.passwordHash)) {
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 403 });
  }

  // Changing the password increments the session version: old cookies on other
  // devices become invalid immediately. This device receives a refreshed cookie.
  const nextVersion = (u.sessionVersion ?? 0) + 1;
  const passwordHash = hashPassword(next);
  await db
    .update(users)
    .set({ passwordHash, sessionVersion: nextVersion })
    .where(eq(users.id, u.id));

  const res = NextResponse.json({ ok: true });
  res.cookies.set(
    SESSION_COOKIE,
    await createSessionToken(u.id, nextVersion),
    SESSION_COOKIE_OPTIONS,
  );
  return res;
}

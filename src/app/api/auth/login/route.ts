import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyPassword } from "@/lib/password";
import { createSessionToken, SESSION_COOKIE, SESSION_AGE } from "@/lib/session";
import {
  IP_REQUEST_LIMIT,
  LOGIN_FAILURE_LIMIT,
  clear,
  clientIp,
  consume,
  loginFailureKey,
  peek,
  rateLimitedResponse,
} from "@/lib/rate-limit";

export async function POST(req: Request) {
  // Two layers against brute force and credential stuffing:
  // 1) per-IP per-minute request budget, 2) failed logins per IP+account.
  const ip = clientIp(req);
  const ipBudget = consume(`ip:login:${ip}`, IP_REQUEST_LIMIT);
  if (!ipBudget.allowed) {
    return rateLimitedResponse(ipBudget.retryAfterSeconds);
  }

  let body: { username?: unknown; password?: unknown };
  try {
    const raw = (await req.json()) as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    body = raw as { username?: unknown; password?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (typeof body.username !== "string" || typeof body.password !== "string") {
    return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
  }
  const username = body.username.trim().toLowerCase();
  const password = body.password;
  if (!username || !password) {
    return NextResponse.json(
      { error: "Username and password are required" },
      { status: 400 },
    );
  }

  const failureKey = loginFailureKey(ip, username);
  const lock = peek(failureKey, LOGIN_FAILURE_LIMIT);
  if (!lock.allowed) {
    return rateLimitedResponse(
      lock.retryAfterSeconds,
      "Too many failed login attempts. Please try again in a few minutes.",
    );
  }

  const [u] = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);

  if (!u || !verifyPassword(password, u.passwordHash)) {
    // Only failed attempts are counted; a successful login resets the counter.
    consume(failureKey, LOGIN_FAILURE_LIMIT);
    return NextResponse.json(
      { error: "Invalid username or password" },
      { status: 401 },
    );
  }

  clear(failureKey);

  const token = await createSessionToken(u.id, u.sessionVersion);
  const res = NextResponse.json({ ok: true, username: u.username });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_AGE,
  });
  return res;
}

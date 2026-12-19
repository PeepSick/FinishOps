import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, or } from "drizzle-orm";
import { hashPassword } from "@/lib/password";
import { createSessionToken, SESSION_COOKIE, SESSION_AGE } from "@/lib/session";
import {
  IP_REQUEST_LIMIT,
  REGISTER_LIMIT,
  clientIp,
  consume,
  rateLimitedResponse,
} from "@/lib/rate-limit";

// ============================================================================
// POST /api/auth/register — open registration (hosted SaaS, P0-2)
//
// SAME pattern as `auth/login`: hashPassword (src/lib/password) +
// createSessionToken → session cookie. A new user starts with `plan: 'free'`;
// the Pro plan will be written by the Stripe webhook in P0-3.
// ============================================================================

const USERNAME_RE = /^[a-z0-9_.-]{3,32}$/;

export async function POST(req: Request) {
  // Against account duplication and disk/DB flooding: IP budget +
  // registration limit per IP+username.
  const ip = clientIp(req);
  const ipBudget = consume(`ip:register:${ip}`, IP_REQUEST_LIMIT);
  if (!ipBudget.allowed) {
    return rateLimitedResponse(ipBudget.retryAfterSeconds);
  }

  let body: { username?: unknown; password?: unknown; email?: unknown };
  try {
    const raw = (await req.json()) as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    body = raw as { username?: unknown; password?: unknown; email?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (typeof body.username !== "string" || typeof body.password !== "string") {
    return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
  }
  if (body.email !== undefined && typeof body.email !== "string") {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }
  const username = body.username.trim().toLowerCase();
  const password = body.password;
  const email = (body.email ?? "").trim().toLowerCase() || null;

  if (!USERNAME_RE.test(username)) {
    return NextResponse.json(
      { error: "Username must be 3-32 characters (a-z, 0-9, ., _, -)" },
      { status: 400 },
    );
  }
  // create-user accepts 6; new registrations require at least 8 — existing users are unaffected.
  if (typeof password !== "string" || password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  const registerBudget = consume(`register:${ip}:${username}`, REGISTER_LIMIT);
  if (!registerBudget.allowed) {
    return rateLimitedResponse(
      registerBudget.retryAfterSeconds,
      "Too many registration attempts for this account. Please try again shortly.",
    );
  }

  // Conflict check: username is ALWAYS checked, email ONLY when provided —
  // "email not provided" → the isNull(users.email) condition would conflict with
  // the FIRST user without an email (everyone would get 409; caught in production).
  const clashConditions = [eq(users.username, username)];
  if (email) clashConditions.push(eq(users.email, email));
  const clash = await db
    .select({ id: users.id })
    .from(users)
    .where(or(...clashConditions))
    .limit(1);
  if (clash.length) {
    return NextResponse.json(
      { error: "Username or email is already registered" },
      { status: 409 },
    );
  }

  let created;
  try {
    [created] = await db
      .insert(users)
      .values({
        username,
        passwordHash: hashPassword(password),
        email,
        plan: "free",
      })
      .returning({ id: users.id, username: users.username });
  } catch {
    // race condition: unique index caught it
    return NextResponse.json(
      { error: "Username or email is already registered" },
      { status: 409 },
    );
  }

  const token = await createSessionToken(created.id, 0);
  const res = NextResponse.json(
    { ok: true, username: created.username, plan: "free" },
    { status: 201 },
  );
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_AGE,
  });
  return res;
}

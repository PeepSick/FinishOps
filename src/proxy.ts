import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifySessionClaims, SESSION_COOKIE } from "@/lib/session";
import { USER_HEADER } from "@/lib/workspace";
import { LOCALE_COOKIE, isLocale } from "@/i18n/config";

// ============================================================================
// API protection (Next 16 "proxy" file convention; formerly middleware).
// The proxy always runs in the Node.js runtime, so we can verify the session version
// from the DB. pg does not work in the Edge runtime, and the signature alone
// could not distinguish a revoked cookie.
// ============================================================================

// The API surface is only for authenticated users.
// Login/logout, health check and Repo Health Badge stay public
// (badges are designed to be embedded in READMEs).
const PUBLIC_API = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
  "/api/health",
  "/api/badge",
  // Stripe verifies the signature itself over the raw body; no session cookie.
  "/api/billing/webhook",
];

function unauthorized(): NextResponse {
  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

/**
 * Always strip the internal identity header sent by the client. This header is the
 * trusted user identity that only the proxy passes to the handler after signature+DB
 * verification; it cannot be forged by clients even on public endpoints.
 */
function cleanRequestHeaders(req: NextRequest): Headers {
  const headers = new Headers(req.headers);
  headers.delete(USER_HEADER);
  return headers;
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // On page requests, writes the ?lang=<code> language preference to the cookie and adds it
  // to the request so cookies() can read it in the same request's server render.
  if (!pathname.startsWith("/api/")) {
    const requested = req.nextUrl.searchParams.get("lang");
    if (requested && isLocale(requested)) {
      const headers = cleanRequestHeaders(req);
      const cookieHeader = headers.get("cookie") ?? "";
      const rest = cookieHeader
        .split(";")
        .map((part) => part.trim())
        .filter((part) => part && !part.startsWith(`${LOCALE_COOKIE}=`));
      rest.push(`${LOCALE_COOKIE}=${requested}`);
      headers.set("cookie", rest.join("; "));
      const res = NextResponse.next({ request: { headers } });
      res.cookies.set(LOCALE_COOKIE, requested, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
      return res;
    }
    return NextResponse.next({ request: { headers: cleanRequestHeaders(req) } });
  }

  if (PUBLIC_API.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    // Public endpoints too (login/register/badge/webhook) must not pass the client's
    // internal identity header to the handler.
    return NextResponse.next({ request: { headers: cleanRequestHeaders(req) } });
  }

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const claims = await verifySessionClaims(token);
  if (!claims) return unauthorized();

  // Signature and expiry are valid; now check revocation. The version increments when the
  // password changes, and old cookies are rejected here. If the DB is unreachable, we fail closed
  // and return 503; silently allowing access would be wrong.
  try {
    const [row] = await db
      .select({ version: users.sessionVersion })
      .from(users)
      .where(eq(users.id, claims.userId))
      .limit(1);
    if (!row || row.version !== claims.version) return unauthorized();
  } catch {
    return NextResponse.json({ error: "service unavailable" }, { status: 503 });
  }

  // Per-user workspace: user identity is passed to the handler via header
  // (the proxy runs in a separate execution context, AsyncLocalStorage store does not
  // carry over to the handler). Any client header with the same name is overwritten here.
  const forwarded = cleanRequestHeaders(req);
  forwarded.set(USER_HEADER, String(claims.userId));
  return NextResponse.next({ request: { headers: forwarded } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

import { createPublicKey, verify } from "node:crypto";
import { currentUserId } from "./workspace";

// ============================================================================
// FinishOps License / Tier layer (P0-1 — monetization)
//
// Two trusted sources only:
//   1. Server-side verified subscription plan (authenticated user's DB plan;
//      written only by the verified Stripe webhook/return flow).
//   2. `FINISHOPS_LICENSE`     — signed self-host key (Ed25519-signed JSON payload).
// No environment variable can grant or raise a tier. Without either source the
// result is 'free' (fail-closed).
//
// Signing: Ed25519. The PUBLIC key is embedded here (safe in the repo);
// the PRIVATE key is generated only with `scripts/license-key.ts` and never committed
// (`license-private.pem` is in .gitignore).
// ============================================================================

export type Tier = "free" | "pro" | "team";

const TIER_RANK: Record<Tier, number> = { free: 0, pro: 10, team: 20 };

export interface LicensePayload {
  v: 1;
  tier: Exclude<Tier, "free">;
  licensee: string;
  /** unix seconds */
  iat: number;
  exp?: number;
}

/**
 * finishops license PUBLIC key (Ed25519).
 * The embedded key is always used. Tests inject their own key through the
 * in-process test setter below; no environment variable can replace the key.
 */
const EMBEDDED_LICENSE_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAzsGO6u9K6CT1SV0JNyTGAmH/fOzr04kb/qDYHrvPcsg=
-----END PUBLIC KEY-----`;

let testPublicKeyPem: string | null = null;

/** Test-only key injection; not reachable from env, HTTP or production config. */
export function __setLicensePublicKeyForTests(pem: string | null): void {
  testPublicKeyPem = pem;
  cachedToken = null;
  cachedPayload = null;
}

function publicKeyPem(): string {
  return testPublicKeyPem || EMBEDDED_LICENSE_PUBLIC_KEY_PEM;
}

let cachedToken: string | null = null;
let cachedPayload: LicensePayload | null = null;

/** Self-host / out-of-session license resolution: signed license → free. */
export function resolveTier(): Tier {
  const token = process.env.FINISHOPS_LICENSE?.trim() ?? "";
  if (!token) {
    cachedToken = null;
    cachedPayload = null;
    return "free";
  }
  if (token !== cachedToken) {
    cachedToken = token;
    cachedPayload = verifyLicenseToken(token);
  }
  if (!cachedPayload) return "free";
  // Re-check expiry on every call: a cached payload must not outlive its exp.
  if (typeof cachedPayload.exp !== "number" || cachedPayload.exp <= Math.floor(Date.now() / 1000)) {
    return "free";
  }
  return cachedPayload.tier;
}

/** Clear the cache for tests and license changes (not called in prod). */
export function __resetTierCacheForTests(): void {
  cachedToken = null;
  cachedPayload = null;
}

export function hasTier(min: Tier, tier: Tier = resolveTier()): boolean {
  return TIER_RANK[tier] >= TIER_RANK[min];
}

// ----------------------------------------------------------------------------
// Per-user tier (hosted SaaS — P0-2)
// ----------------------------------------------------------------------------

/** Converts a DB plan string to a tier; unknown value → null (fail-closed outside). */
export function tierFromPlan(plan: string | null | undefined): Tier | null {
  if (!plan) return null;
  const v = plan.trim().toLowerCase();
  if (v === "free" || v === "pro" || v === "team") return v;
  // Future values like "expired"/"trial" can be extended here
  return null;
}

/**
 * Is `plan_expires_at` in the past? null = no expiry (current behavior).
 * The Stripe webhook writes the period end for an active subscription and null on cancellation.
 */
export function planExpiredAt(
  planExpiresAt: Date | null | undefined,
  now = Date.now(),
): boolean {
  if (!planExpiresAt) return false;
  const ts =
    planExpiresAt instanceof Date ? planExpiresAt.getTime() : Number(planExpiresAt);
  return Number.isFinite(ts) && ts <= now;
}

/**
 * DB plan + expiry date → effective tier.
 * If the pro/team plan has expired, returns free (access ends when payment ends).
 */
export function effectivePlanFromPlan(
  plan: string | null | undefined,
  planExpiresAt: Date | null | undefined,
  now = Date.now(),
): Tier {
  const tier = tierFromPlan(plan) ?? "free";
  if (tier === "free") return "free";
  return planExpiredAt(planExpiresAt, now) ? "free" : tier;
}

/**
 * Effective tier for the current request.
 *
 * - Signed-in user: the server-verified DB subscription plan (with expiry).
 * - Instance-wide signed license: applies to signed-in users too on self-hosted
 *   installs (highest of DB plan and verified license wins). The hosted
 *   deployment must not configure a license; there Pro comes only from the
 *   server-verified Stripe subscription.
 * - No session/DB: verified signed license → free.
 * Environment variables never grant or raise a tier.
 */
export async function userTier(): Promise<Tier> {
  let dbTier: Tier = "free";
  try {
    // Lazy import: auth → next/headers/db; license stays pure, no cycle.
    const { getSessionUser } = await import("./auth");
    const u = await getSessionUser();
    if (u) {
      const tier = tierFromPlan(u.plan) ?? "free";
      if (tier !== "free") {
        // In a paid plan, if the expiry date has passed, free (P0-3 Stripe).
        const expiresAt = await readPlanExpiresAt(u.id);
        dbTier = effectivePlanFromPlan(u.plan, expiresAt);
      }
    }
  } catch {
    // no session / DB unreachable → license/free fallback
  }
  const licenseTier = resolveTier();
  return TIER_RANK[licenseTier] > TIER_RANK[dbTier] ? licenseTier : dbTier;
}


/**
 * Reads the session user's plan expiry (called only for pro/team;
 * getSessionUser does not select this field, so it is read here without touching auth.ts).
 *
 * If the read fails, returns null → plan is preserved. Reason: a short DB
 * outage must not downgrade a paying user to free; the real source of the plan
 * is the Stripe webhook.
 */
async function readPlanExpiresAt(userId: number): Promise<Date | null> {
  try {
    const [{ db }, { users }, { eq }] = await Promise.all([
      import("@/db"),
      import("@/db/schema"),
      import("drizzle-orm"),
    ]);
    const [row] = await db
      .select({ planExpiresAt: users.planExpiresAt })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return row?.planExpiresAt ?? null;
  } catch {
    return null;
  }
}

export async function userHasTier(min: Tier): Promise<boolean> {
  return hasTier(min, await userTier());
}

/**
 * Route gate deseni (P0-2):
 *   const gate = await proGate("feature");
 *   if (gate) return gate;          // 402
 * null = passed (user is pro+ or has a self-host license).
 */
export async function proGate(feature: string): Promise<Response | null> {
  if (await userHasTier("pro")) return null;
  // In a self-host (no-session) setup the signal comes from resolveTier; for a
  // logged-in user the DB plan is absolute (env fallback is not used).
  if (currentUserId() === null) return licenseGate(feature);
  return licenseGateFor(await userTier(), feature);
}

/**
 * Token verification: `base64url(payloadJSON).base64url(ed25519sig)`.
 * Invalid signature / bad structure / expired → null (fail-closed: free).
 */
export function verifyLicenseToken(token: string, nowUnix = Math.floor(Date.now() / 1000)): LicensePayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    const payloadJson = Buffer.from(payloadB64, "base64url").toString("utf8");
    const payload = JSON.parse(payloadJson) as Partial<LicensePayload>;
    if (payload.v !== 1) return null;
    if (payload.tier !== "pro" && payload.tier !== "team") return null;
    if (typeof payload.iat !== "number" || !Number.isFinite(payload.iat)) return null;
    if (payload.iat > nowUnix + 300) return null;
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp) || payload.exp <= nowUnix) return null;

    const key = createPublicKey({
      key: publicKeyPem(),
      format: "pem",
      type: "spki",
    });
    const ok = verify(
      null,
      Buffer.from(payloadB64, "base64url"),
      key,
      Buffer.from(sigB64, "base64url"),
    );
    if (!ok) return null;

    return payload as LicensePayload;
  } catch {
    return null;
  }
}

/**
 * Standard response for Pro-required features (routes return early).
 * 402: "payment required" — actionable message with upgrade URL.
 */
export function licenseGateFor(tier: Tier, feature: string): Response {
  return Response.json(
    {
      error: `This feature requires FinishOps Pro: ${feature}`,
      code: "PRO_REQUIRED",
      tier,
      upgrade: "https://finishops.app/#pricing",
    },
    { status: 402 },
  );
}

export function licenseGate(feature: string): Response {
  return licenseGateFor(resolveTier(), feature);
}

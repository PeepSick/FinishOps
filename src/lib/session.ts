const SESSION_COOKIE_NAME = "fo_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days (seconds)
const MIN_SECRET_LENGTH = 32;
/**
 * Minimum number of distinct characters needed for a random key to pass easily:
 * a single repeated character like "aaaaaaaa..." carries no entropy.
 */
const MIN_DISTINCT_CHARS = 8;

/**
 * Known weak substrings that reach production from copy-paste or "I'll change it later".
 * The value itself is not logged; only the rule rejects it.
 */
const WEAK_SECRET_FRAGMENTS = [
  "change-me",
  "changeme",
  "change_me",
  "your-secret",
  "yoursecret",
  "your_secret",
  "example",
  "placeholder",
  "dev-insecure",
  "insecure",
  "password",
  "passw0rd",
  "test",
  "secret",
];

/**
 * Example value that once lived in .env.example. Because it was 33 characters, it
 * passed the old "at least 32 characters" check.
 */
const KNOWN_SAMPLE_SECRETS = new Set(["change-me-to-a-long-random-string"]);

/**
 * Is SESSION_SECRET acceptable?
 * - empty / short (under 32) → no
 * - value containing a known example or weak word → no
 * - repeated single character or very low diversity → no
 * Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
 */
export function isAcceptableSessionSecret(secret?: string | null): boolean {
  if (!secret) return false;
  const value = secret.trim();
  if (value.length < MIN_SECRET_LENGTH) return false;

  const lower = value.toLowerCase();
  if (KNOWN_SAMPLE_SECRETS.has(lower)) return false;
  if (WEAK_SECRET_FRAGMENTS.some((fragment) => lower.includes(fragment))) return false;
  if (/^(.)\1+$/.test(value)) return false; // repeated single character
  if (new Set(value).size < MIN_DISTINCT_CHARS) return false;

  return true;
}

// Uses the Web Crypto API (global `crypto`) rather than `node:crypto` because
// this module is imported by src/middleware.ts, which Next.js runs in the
// Edge runtime — node:crypto is not available there, but crypto.getRandomValues
// (and crypto.subtle, used below in hmacHex) is.
function randomDevSecret(): string {
  const bytes = new Uint8Array(MIN_SECRET_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function resolveSessionSecret(): string {
  const raw = process.env.SESSION_SECRET;
  const trimmed = raw?.trim();

  if (isAcceptableSessionSecret(trimmed)) {
    return trimmed as string;
  }

  const isProduction = process.env.NODE_ENV === "production";
  // `next build` also runs with NODE_ENV=production and loads route modules.
  // Instead of dying during build, we continue with an ephemeral key; when the server
  // actually starts (branch below), it still fails closed.
  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

  if (isProduction && !isBuildPhase) {
    // Fail closed: the process does not start in production with a weak/missing key.
    // The message does not contain the key itself, only the rule.
    throw new Error(
      `[security] SESSION_SECRET is missing or too weak. It must be at least ${MIN_SECRET_LENGTH} ` +
        "characters of high-entropy random data (for example 64 hex characters), and must not " +
        "contain placeholder words such as 'change-me' or 'example'. Refusing to start in production " +
        "with a guessable session secret. Generate one with: " +
        "node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
    );
  }

  // Dev/test: we NEVER sign with a weak value; we fall back to a random, non-persistent
  // key for this process. Sessions become invalid on restart.
  console.warn(
    `[security] SESSION_SECRET is not set, is shorter than ${MIN_SECRET_LENGTH} characters, ` +
      "or looks like a placeholder. Using a random, ephemeral secret for this dev process only. " +
      "Set a strong SESSION_SECRET in your environment for stable sessions across restarts.",
  );
  return randomDevSecret();
}

const SESSION_SECRET = resolveSessionSecret();

/**
 * Single place so all auth endpoints use the same cookie settings.
 * `secure` is enabled only in production so cookies work on local http development.
 */
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_MAX_AGE,
};

function b64urlEncode(input: string): string {
  return btoa(input).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(input: string): string {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  return atob(input.replace(/-/g, "+").replace(/_/g, "/") + pad);
}

async function hmacHex(value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(SESSION_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export interface SessionClaims {
  userId: number;
  /**
   * The user's session version. Increments in the DB when the password changes; old cookies'
   * version falls behind and becomes invalid (the way to revoke a stateless token).
   */
  version: number;
}

export async function createSessionToken(userId: number, version = 0): Promise<string> {
  const expires = Date.now() + SESSION_MAX_AGE * 1000;
  const safeVersion = Number.isSafeInteger(version) && version >= 0 ? version : 0;
  const payload = b64urlEncode(`${userId}.${expires}.${safeVersion}`);
  const sig = await hmacHex(payload);
  return `${payload}.${sig}`;
}

export async function verifySessionClaims(
  token?: string | null,
): Promise<SessionClaims | null> {
  if (!token) return null;
  const parts = token.split(".");
  // Exactly "payload.signature" is expected; extra dots/parts must not cause
  // parser differences.
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expected = await hmacHex(payload);
  if (expected.length !== sig.length) return null;
  // Constant-time comparison: no early exit, all characters are compared.
  let ok = true;
  for (let i = 0; i < expected.length; i++) {
    if (expected.charCodeAt(i) !== sig.charCodeAt(i)) ok = false;
  }
  if (!ok) return null;

  try {
    const decoded = b64urlDecode(payload);
    const [userIdRaw, expRaw, versionRaw] = decoded.split(".");
    const expires = Number(expRaw);
    const userId = Number(userIdRaw);
    // Older tokens (2 parts) had no version; 0 is accepted.
    const version = versionRaw === undefined ? 0 : Number(versionRaw);
    if (!Number.isFinite(expires)) return null;
    if (Date.now() > expires) return null;
    // Only positive, safe integer IDs are accepted (NaN,
    // negative, 0 and excessively large values are rejected).
    if (!Number.isSafeInteger(userId) || userId <= 0) return null;
    if (!Number.isSafeInteger(version) || version < 0) return null;
    return { userId, version };
  } catch {
    return null;
  }
}

export async function __verifySessionTokenForTests(
  token?: string | null,
): Promise<number | null> {
  const claims = await verifySessionClaims(token);
  return claims?.userId ?? null;
}

export const SESSION_COOKIE = SESSION_COOKIE_NAME;
export const SESSION_AGE = SESSION_MAX_AGE;

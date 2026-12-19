/**
 * In-process (in-memory) fixed-window rate limiter — for login, registration and
 * password change endpoints.
 *
 * LIMITS (deliberate): Counters are kept only in this Node process's memory.
 *   - Counters reset if the process restarts.
 *   - With multiple instances/PM2 clusters, each instance keeps its own
 *     budget; the total limit is multiplied by the number of instances.
 * This is an acceptable trade-off for a single-instance deployment. With horizontal
 * scaling, counters must move to a shared store such as Redis.
 *
 * Key format: "<scope>:<ip>" or "<scope>:<ip>:<username>".
 * The username is normalized before entering the key (trim + lowercase),
 * so "User" and "user " share the same bucket.
 */

export interface RateLimitDecision {
  allowed: boolean;
  /** Remaining allowance (if 0, this request must be rejected). */
  remaining: number;
  /** Seconds until reset (for the Retry-After header). */
  retryAfterSeconds: number;
  limit: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/** Failed login attempts allowed per IP+user within the window. */
export const LOGIN_FAILURE_LIMIT = { limit: 5, windowMs: 5 * 60_000 };
/** Per-IP per-minute request budget (login and registration endpoints). */
export const IP_REQUEST_LIMIT = { limit: 20, windowMs: 60_000 };
/** Registration attempts per IP+user. */
export const REGISTER_LIMIT = { limit: 3, windowMs: 10 * 60_000 };
/** Password change attempts per user (wrong "current password"). */
export const PASSWORD_CHANGE_LIMIT = { limit: 5, windowMs: 5 * 60_000 };

/** Per-user job enqueue budget (POST /api/jobs and /api/audit). */
export const JOB_CREATE_LIMIT = { limit: 10, windowMs: 60_000 };
export function jobCreateKey(userId: number | null): string {
  return `jobs:create:${userId ?? "local"}`;
}

const buckets = new Map<string, Bucket>();

/**
 * Prevent memory bloat: when the map grows, first evict expired buckets,
 * then the oldest entries if needed. Prevents an attacker from filling memory
 * with random keys.
 */
const MAX_BUCKETS = 10_000;

function sweep(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  if (buckets.size < MAX_BUCKETS) return;
  const overflow = buckets.size - MAX_BUCKETS;
  let removed = 0;
  for (const key of buckets.keys()) {
    if (removed >= overflow) break;
    buckets.delete(key);
    removed++;
  }
}

function retryAfter(resetAt: number, now: number): number {
  return Math.max(1, Math.ceil((resetAt - now) / 1000));
}

/**
 * Counts a request and returns a decision. Opens a new window if the old one is full.
 * `now` testlerde enjekte edilebilir.
 */
export function consume(
  key: string,
  policy: { limit: number; windowMs: number },
  now: number = Date.now(),
): RateLimitDecision {
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    sweep(now);
    bucket = { count: 0, resetAt: now + policy.windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;

  return {
    allowed: bucket.count <= policy.limit,
    remaining: Math.max(0, policy.limit - bucket.count),
    retryAfterSeconds: retryAfter(bucket.resetAt, now),
    limit: policy.limit,
  };
}

/**
 * Reads without counting — for "is this key locked?" The lock engages when the
 * counter reaches the limit (the request after 5 failed attempts is rejected).
 */
export function peek(
  key: string,
  policy: { limit: number; windowMs: number },
  now: number = Date.now(),
): RateLimitDecision {
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    return { allowed: true, remaining: policy.limit, retryAfterSeconds: 0, limit: policy.limit };
  }
  return {
    allowed: bucket.count < policy.limit,
    remaining: Math.max(0, policy.limit - bucket.count),
    retryAfterSeconds: retryAfter(bucket.resetAt, now),
    limit: policy.limit,
  };
}

/** Clears the failure counter after a successful login. */
export function clear(key: string): void {
  buckets.delete(key);
}

/** Resets all counters for tests and maintenance. */
export function __resetAllRateLimitsForTests(): void {
  buckets.clear();
}

/**
 * Client IP. Meaningful only if there is a reverse proxy in front of the app
 * that WRITES the X-Forwarded-For header itself (overwriting the client's value);
 * otherwise the header can be spoofed by the client and the per-IP budget
 * bypassed. The IP+username bucket still provides protection in that case.
 */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

/** Keep key generation in one place: the username is normalized. */
export function loginFailureKey(ip: string, username: string): string {
  return `login:${ip}:${username.trim().toLowerCase()}`;
}

/**
 * 429 response: with a `Retry-After` header. Returns a plain Response independent
 * of the framework so this module can be tested without Edge/node distinction.
 */
export function rateLimitedResponse(
  retryAfterSeconds: number,
  message = "Too many attempts. Please try again shortly.",
): Response {
  return new Response(JSON.stringify({ code: "RATE_LIMITED", error: message }), {
    status: 429,
    headers: {
      "content-type": "application/json",
      "retry-after": String(retryAfterSeconds),
    },
  });
}

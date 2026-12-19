import { describe, it, expect, beforeEach } from "vitest";
import {
  IP_REQUEST_LIMIT,
  LOGIN_FAILURE_LIMIT,
  REGISTER_LIMIT,
  clientIp,
  clear,
  consume,
  loginFailureKey,
  peek,
  rateLimitedResponse,
  __resetAllRateLimitsForTests,
} from "../src/lib/rate-limit";

// ============================================================================
// Rate limiter: keep login/registration/password endpoints closed to brute force.
// ============================================================================

const T0 = 1_700_000_000_000;

function req(headers: Record<string, string> = {}): Request {
  return new Request("https://finishops.app/api/auth/login", { method: "POST", headers });
}

describe("consume", () => {
  beforeEach(() => __resetAllRateLimitsForTests());

  it("allows exactly the limit and rejects the next request", () => {
    for (let i = 0; i < IP_REQUEST_LIMIT.limit; i++) {
      expect(consume("ip:login:1.2.3.4", IP_REQUEST_LIMIT, T0).allowed).toBe(true);
    }
    const blocked = consume("ip:login:1.2.3.4", IP_REQUEST_LIMIT, T0);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("opens a fresh window once the old one expires", () => {
    for (let i = 0; i < IP_REQUEST_LIMIT.limit; i++) {
      consume("k", IP_REQUEST_LIMIT, T0);
    }
    expect(consume("k", IP_REQUEST_LIMIT, T0).allowed).toBe(false);
    const later = T0 + IP_REQUEST_LIMIT.windowMs + 1;
    expect(consume("k", IP_REQUEST_LIMIT, later).allowed).toBe(true);
  });

  it("keeps separate keys independent", () => {
    consume("a", { limit: 1, windowMs: 1000 }, T0);
    expect(consume("a", { limit: 1, windowMs: 1000 }, T0).allowed).toBe(false);
    expect(consume("b", { limit: 1, windowMs: 1000 }, T0).allowed).toBe(true);
  });

  it("reports a retry-after of at least one second", () => {
    const decision = consume("k", { limit: 1, windowMs: 60_000 }, T0);
    expect(decision.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(decision.retryAfterSeconds).toBeLessThanOrEqual(60);
  });
});

describe("peek", () => {
  beforeEach(() => __resetAllRateLimitsForTests());

  it("does not count a request", () => {
    const first = peek("k", LOGIN_FAILURE_LIMIT, T0);
    const second = peek("k", LOGIN_FAILURE_LIMIT, T0);
    expect(first.remaining).toBe(LOGIN_FAILURE_LIMIT.limit);
    expect(second.remaining).toBe(LOGIN_FAILURE_LIMIT.limit);
  });

  it("locks once failures reach the limit", () => {
    for (let i = 0; i < LOGIN_FAILURE_LIMIT.limit; i++) {
      consume("k", LOGIN_FAILURE_LIMIT, T0);
    }
    expect(peek("k", LOGIN_FAILURE_LIMIT, T0).allowed).toBe(false);
  });

  it("unlocks when clear is called after a successful login", () => {
    for (let i = 0; i < LOGIN_FAILURE_LIMIT.limit; i++) {
      consume("k", LOGIN_FAILURE_LIMIT, T0);
    }
    clear("k");
    expect(peek("k", LOGIN_FAILURE_LIMIT, T0).allowed).toBe(true);
  });
});

describe("loginFailureKey", () => {
  it("normalises the username so casing and spaces share one bucket", () => {
    expect(loginFailureKey("1.2.3.4", "  Admin ")).toBe("login:1.2.3.4:admin");
    expect(loginFailureKey("1.2.3.4", "admin")).toBe(loginFailureKey("1.2.3.4", "ADMIN"));
  });

  it("separates IPs", () => {
    expect(loginFailureKey("1.1.1.1", "admin")).not.toBe(loginFailureKey("2.2.2.2", "admin"));
  });
});

describe("clientIp", () => {
  it("uses the first X-Forwarded-For entry", () => {
    expect(clientIp(req({ "x-forwarded-for": "9.9.9.9, 10.0.0.1" }))).toBe("9.9.9.9");
  });

  it("falls back to X-Real-IP", () => {
    expect(clientIp(req({ "x-real-ip": "8.8.8.8" }))).toBe("8.8.8.8");
  });

  it("returns a stable placeholder when no header is present", () => {
    expect(clientIp(req())).toBe("unknown");
  });
});

describe("rateLimitedResponse", () => {
  it("returns 429 with a Retry-After header", async () => {
    const res = rateLimitedResponse(42);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("42");
    const body = (await res.json()) as { code: string; error: string };
    expect(body.code).toBe("RATE_LIMITED");
    expect(body.error.length).toBeGreaterThan(0);
  });
});

describe("register limit", () => {
  beforeEach(() => __resetAllRateLimitsForTests());

  it("allows three attempts per IP and username", () => {
    for (let i = 0; i < REGISTER_LIMIT.limit; i++) {
      expect(consume("register:ip:user", REGISTER_LIMIT, T0).allowed).toBe(true);
    }
    expect(consume("register:ip:user", REGISTER_LIMIT, T0).allowed).toBe(false);
  });
});

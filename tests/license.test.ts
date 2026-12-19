import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import {
  resolveTier,
  hasTier,
  verifyLicenseToken,
  licenseGate,
  __resetTierCacheForTests,
  __setLicensePublicKeyForTests,
  tierFromPlan,
  userTier,
  proGate,
} from "../src/lib/license";

const mocks = vi.hoisted(() => ({ getSessionUser: vi.fn() }));
vi.mock("../src/lib/auth", () => ({ getSessionUser: mocks.getSessionUser }));

// ============================================================================
// License / tier layer (P0-1)
// The test public key is injected through the test-only setter —
// no environment variable can replace the production verification key.
// ============================================================================

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const TEST_PUB_PEM = publicKey.export({ type: "spki", format: "pem" }).toString();

function issueToken(
  payload: Record<string, unknown>,
  key: typeof privateKey = privateKey,
): string {
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = sign(null, Buffer.from(payloadB64, "base64url"), key).toString("base64url");
  return `${payloadB64}.${sig}`;
}

const now = () => Math.floor(Date.now() / 1000);
const validPayload = (overrides: Record<string, unknown> = {}) => ({
  v: 1,
  tier: "pro",
  licensee: "Test Inc",
  iat: now(),
  exp: now() + 86400,
  ...overrides,
});

const ENV_KEYS = [
  "FINISHOPS_TIER",
  "FINISHOPS_LICENSE",
  "FINISHOPS_LICENSE_PUBKEY",
] as const;
const original: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of ENV_KEYS) {
    if (!(k in original)) original[k] = process.env[k];
    delete process.env[k];
  }
  delete process.env.FINISHOPS_LICENSE_PUBKEY;
  mocks.getSessionUser.mockReset();
  mocks.getSessionUser.mockResolvedValue(null);
  __setLicensePublicKeyForTests(TEST_PUB_PEM);
  __resetTierCacheForTests();
});

afterAll(() => {
  for (const k of ENV_KEYS) {
    if (original[k] === undefined) delete process.env[k];
    else process.env[k] = original[k];
  }
  __setLicensePublicKeyForTests(null);
  __resetTierCacheForTests();
});

describe("resolveTier", () => {
  it("free when there is no source (fail-closed)", () => {
    expect(resolveTier()).toBe("free");
  });

  it("FINISHOPS_TIER=pro without a signed license gives free (no env bypass)", () => {
    process.env.FINISHOPS_TIER = "pro";
    expect(resolveTier()).toBe("free");
    expect(hasTier("pro")).toBe(false);
  });

  it("FINISHOPS_TIER never raises or overrides a signed license", () => {
    process.env.FINISHOPS_TIER = "team";
    process.env.FINISHOPS_LICENSE = issueToken(validPayload({ tier: "pro" }));
    expect(resolveTier()).toBe("pro");
    __resetTierCacheForTests();
    process.env.FINISHOPS_LICENSE = issueToken(validPayload({ tier: "team" }));
    process.env.FINISHOPS_TIER = "free";
    expect(resolveTier()).toBe("team");
  });

  it("an invalid FINISHOPS_TIER value in either direction has no effect", () => {
    process.env.FINISHOPS_TIER = "gold";
    expect(resolveTier()).toBe("free");
    __resetTierCacheForTests();
    process.env.FINISHOPS_TIER = "team";
    expect(resolveTier()).toBe("free");
  });

  it("a valid signed license gives pro / team", () => {
    process.env.FINISHOPS_LICENSE = issueToken(validPayload({ tier: "pro" }));
    expect(resolveTier()).toBe("pro");
    __resetTierCacheForTests();
    process.env.FINISHOPS_LICENSE = issueToken(validPayload({ tier: "team" }));
    expect(resolveTier()).toBe("team");
  });

  it("rejects forged/unsigned tokens signed with another key (fail-closed)", () => {
    const { privateKey: rogue } = generateKeyPairSync("ed25519");
    process.env.FINISHOPS_LICENSE = issueToken(validPayload(), rogue);
    expect(resolveTier()).toBe("free");
    expect(verifyLicenseToken("broken-token")).toBeNull();
    expect(verifyLicenseToken("a.b")).toBeNull();
  });

  it("rejects unsigned/plain-text license values", () => {
    process.env.FINISHOPS_LICENSE = "pro";
    expect(resolveTier()).toBe("free");
    __resetTierCacheForTests();
    process.env.FINISHOPS_LICENSE = Buffer.from(JSON.stringify(validPayload())).toString("base64url");
    expect(resolveTier()).toBe("free");
  });

  it("an expired token falls back to free", () => {
    const token = issueToken(validPayload({ iat: now() - 200000, exp: now() - 100 }));
    expect(verifyLicenseToken(token)).toBeNull();
    process.env.FINISHOPS_LICENSE = token;
    process.env.FINISHOPS_TIER = "pro";
    expect(resolveTier()).toBe("free");
  });

  it("a tier field outside the whitelist is rejected even if signed", () => {
    const token = issueToken(validPayload({ tier: "enterprise" }));
    expect(verifyLicenseToken(token)).toBeNull();
  });

  it("rejects tokens without exp and tokens with a future iat", () => {
    const noExp = issueToken({ v: 1, tier: "pro", licensee: "Test Inc", iat: now() });
    expect(verifyLicenseToken(noExp)).toBeNull();
    const futureIat = issueToken(validPayload({ iat: now() + 3600 }));
    expect(verifyLicenseToken(futureIat)).toBeNull();
  });

  it("re-checks token expiry after the payload was cached", () => {
    const base = now();
    const token = issueToken(validPayload({ iat: base, exp: base + 10 }));
    process.env.FINISHOPS_LICENSE = token;
    const spy = vi.spyOn(Date, "now").mockReturnValue(base * 1000);
    try {
      __resetTierCacheForTests();
      expect(resolveTier()).toBe("pro");
      spy.mockReturnValue((base + 20) * 1000);
      expect(resolveTier()).toBe("free");
    } finally {
      spy.mockRestore();
      __resetTierCacheForTests();
    }
  });

  it("rejects v0/payloadless/missing-field tokens", () => {
    expect(verifyLicenseToken(issueToken({ v: 0, tier: "pro", iat: now() }))).toBeNull();
    expect(verifyLicenseToken(issueToken({ v: 1, tier: "pro" }))).toBeNull();
    expect(verifyLicenseToken("")).toBeNull();
  });

  it("ignores FINISHOPS_LICENSE_PUBKEY env in every environment", () => {
    __setLicensePublicKeyForTests(null);
    process.env.FINISHOPS_LICENSE_PUBKEY = TEST_PUB_PEM;
    process.env.FINISHOPS_LICENSE = issueToken(validPayload({ tier: "pro" }));
    __resetTierCacheForTests();
    expect(resolveTier()).toBe("free");
    __resetTierCacheForTests();
    __setLicensePublicKeyForTests(TEST_PUB_PEM);
  });
});

describe("hasTier", () => {
  it("only free requirements are met on the free tier", () => {
    expect(hasTier("free")).toBe(true);
    expect(hasTier("pro")).toBe(false);
    expect(hasTier("team")).toBe(false);
  });

  it("FINISHOPS_TIER=pro does not satisfy pro", () => {
    process.env.FINISHOPS_TIER = "pro";
    __resetTierCacheForTests();
    expect(hasTier("free")).toBe(true);
    expect(hasTier("pro")).toBe(false);
    expect(hasTier("team")).toBe(false);
  });

  it("signed pro tier: pro ✓ team ✗", () => {
    process.env.FINISHOPS_LICENSE = issueToken(validPayload({ tier: "pro" }));
    __resetTierCacheForTests();
    expect(hasTier("free")).toBe(true);
    expect(hasTier("pro")).toBe(true);
    expect(hasTier("team")).toBe(false);
  });

  it("signed team tier: everything ✓", () => {
    process.env.FINISHOPS_LICENSE = issueToken(validPayload({ tier: "team" }));
    __resetTierCacheForTests();
    expect(hasTier("team")).toBe(true);
    expect(hasTier("pro")).toBe(true);
  });
});

describe("licenseGate", () => {
  it("returns 402 PRO_REQUIRED + upgrade URL", async () => {
    const res = licenseGate("Cloud AI security review");
    expect(res.status).toBe(402);
    const body = (await res.json()) as {
      error: string;
      code: string;
      upgrade: string;
      tier: string;
    };
    expect(body.code).toBe("PRO_REQUIRED");
    expect(body.tier).toBe("free");
    expect(body.upgrade).toContain("http");
    expect(body.error).toContain("Cloud AI");
  });

  it("FINISHOPS_TIER=pro cannot bypass the license gate", async () => {
    process.env.FINISHOPS_TIER = "pro";
    const res = licenseGate("Cloud AI security review");
    expect(res.status).toBe(402);
  });
});

describe("tierFromPlan (P0-2 user plan)", () => {
  it("converts known plans to tiers", () => {
    expect(tierFromPlan("free")).toBe("free");
    expect(tierFromPlan("PRO")).toBe("pro");
    expect(tierFromPlan(" team ")).toBe("team");
  });

  it("returns null for null/unknown plan (fail-closed on the caller side)", () => {
    expect(tierFromPlan(null)).toBeNull();
    expect(tierFromPlan(undefined)).toBeNull();
    expect(tierFromPlan("enterprise")).toBeNull();
    expect(tierFromPlan("")).toBeNull();
  });
});

describe("userTier / proGate (P0-2)", () => {
  it("falls back to self-host in a no-session environment (free)", async () => {
    expect(await userTier()).toBe("free");
  });

  it("no session + FINISHOPS_TIER=pro without a license stays free and gate returns 402", async () => {
    process.env.FINISHOPS_TIER = "pro";
    __resetTierCacheForTests();
    expect(await userTier()).toBe("free");
    expect(await proGate("Private Repo Access")).not.toBeNull();
  });

  it("no session + valid signed license gives pro and proGate passes (null)", async () => {
    process.env.FINISHOPS_LICENSE = issueToken(validPayload({ tier: "pro" }));
    __resetTierCacheForTests();
    expect(await userTier()).toBe("pro");
    expect(await proGate("Private Repo Access")).toBeNull();
  });

  it("no session + free → proGate returns 402", async () => {
    expect(await userTier()).toBe("free");
    const gate = await proGate("Cloud AI security review");
    expect(gate).not.toBeNull();
    expect(gate!.status).toBe(402);
  });

  it("signed-in Free user + valid instance license gets Pro (self-host)", async () => {
    mocks.getSessionUser.mockResolvedValue({ id: 1, username: "u", plan: "free" });
    process.env.FINISHOPS_LICENSE = issueToken(validPayload({ tier: "pro" }));
    __resetTierCacheForTests();
    expect(await userTier()).toBe("pro");
    expect(await proGate("Cloud AI security review")).toBeNull();
  });

  it("signed-in Free user without a license and without Stripe plan stays Free", async () => {
    mocks.getSessionUser.mockResolvedValue({ id: 1, username: "u", plan: "free" });
    process.env.FINISHOPS_TIER = "pro";
    __resetTierCacheForTests();
    expect(await userTier()).toBe("free");
    expect(await proGate("Cloud AI security review")).not.toBeNull();
  });

  it("signed-in user with server-verified Pro plan stays Pro without a license", async () => {
    mocks.getSessionUser.mockResolvedValue({ id: 1, username: "u", plan: "pro" });
    __resetTierCacheForTests();
    expect(await userTier()).toBe("pro");
  });

  it("signed-in Free user + expired license stays Free", async () => {
    mocks.getSessionUser.mockResolvedValue({ id: 1, username: "u", plan: "free" });
    process.env.FINISHOPS_LICENSE = issueToken(validPayload({ iat: now() - 200000, exp: now() - 100 }));
    __resetTierCacheForTests();
    expect(await userTier()).toBe("free");
  });
});

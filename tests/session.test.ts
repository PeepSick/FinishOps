import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const ORIGINAL_ENV = { ...process.env };

async function freshImport() {
  vi.resetModules();
  return import("../src/lib/session");
}

describe("session.ts", () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe("production: fail-closed on missing/weak SESSION_SECRET", () => {
    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "production");
    });

    it("throws at import time when SESSION_SECRET is unset", async () => {
      delete process.env.SESSION_SECRET;
      await expect(freshImport()).rejects.toThrow(/SESSION_SECRET/);
    });

    it("throws at import time when SESSION_SECRET is shorter than 32 chars", async () => {
      process.env.SESSION_SECRET = "too-short-secret";
      expect(process.env.SESSION_SECRET.length).toBeLessThan(32);
      await expect(freshImport()).rejects.toThrow(/SESSION_SECRET/);
    });

    it("does NOT fall back to the old hardcoded 'dev-insecure-change-me' value", async () => {
      delete process.env.SESSION_SECRET;
      // Invariant: production never reaches a state where sessions are signed
      // with a publicly-known constant. Import must fail instead.
      await expect(freshImport()).rejects.toThrow();
    });

    it("succeeds and signs sessions when a >=32 char secret is provided", async () => {
      // A strong, high-entropy looking secret. Repeated single characters are
      // rejected on purpose (see isAcceptableSessionSecret).
      process.env.SESSION_SECRET = "9f2c7a1e5b8d4306c1f0a2b3d4e5f60718293a4b5c6d7e8f";
      const mod = await freshImport();
      const token = await mod.createSessionToken(42);
      const userId = await mod.__verifySessionTokenForTests(token);
      expect(userId).toBe(42);
    });

    it("does not fail during next build (NEXT_PHASE=phase-production-build) without a secret", async () => {
      delete process.env.SESSION_SECRET;
      vi.stubEnv("NEXT_PHASE", "phase-production-build");
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const mod = await freshImport();
      expect(mod).toBeDefined();
      expect(warnSpy).toHaveBeenCalled();
    });
  });

  describe("development: warn + ephemeral random secret", () => {
    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "development");
      delete process.env.SESSION_SECRET;
    });

    it("does not throw and warns when SESSION_SECRET is unset", async () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const mod = await freshImport();
      expect(mod).toBeDefined();
      expect(warnSpy).toHaveBeenCalled();
      expect(warnSpy.mock.calls[0][0]).toMatch(/SESSION_SECRET/);
    });

    it("still produces a working, self-consistent session token", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const mod = await freshImport();
      const token = await mod.createSessionToken(7);
      const userId = await mod.__verifySessionTokenForTests(token);
      expect(userId).toBe(7);
    });

    it("generates a different random secret on each process/import (not a static fallback string)", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const modA = await freshImport();
      const tokenFromA = await modA.createSessionToken(1);

      vi.spyOn(console, "warn").mockImplementation(() => {});
      const modB = await freshImport();
      // A token signed under A's random secret must NOT verify under B's
      // independently-generated random secret — proving the dev fallback is
      // not the old shared hardcoded string "dev-insecure-change-me".
      const userId = await modB.__verifySessionTokenForTests(tokenFromA);
      expect(userId).toBeNull();
    });
  });

  describe("session version (session revocation)", () => {
    it("carries the version so a bumped user invalidates old cookies", async () => {
      vi.stubEnv("NODE_ENV", "development");
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const mod = await freshImport();

      const token = await mod.createSessionToken(5, 3);
      expect(await mod.verifySessionClaims(token)).toEqual({ userId: 5, version: 3 });

      // The test helper still returns only the user ID.
      expect(await mod.__verifySessionTokenForTests(token)).toBe(5);
      warnSpy.mockRestore();
    });

    it("treats a missing or unsupported version as 0", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const mod = await freshImport();

      expect((await mod.verifySessionClaims(await mod.createSessionToken(9, 0)))?.version).toBe(0);
      // Invalid versions are lowered to 0; the signature is still verified.
      expect((await mod.verifySessionClaims(await mod.createSessionToken(1, -2)))?.version).toBe(0);
      expect((await mod.verifySessionClaims(await mod.createSessionToken(1, 1.5)))?.version).toBe(0);
    });
  });
});

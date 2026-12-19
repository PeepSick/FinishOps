import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { promises as fs, existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";

function sha256(content: string): string {
  return crypto.createHash("sha256").update(content).digest("hex");
}

const ORIGINAL_ENV = { ...process.env };

let tmpDir: string;
let credsFile: string;
let keyFile: string;

async function freshImport() {
  vi.resetModules();
  return import("../src/lib/credentials");
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "finishops-creds-test-"));
  credsFile = path.join(tmpDir, "git-credentials.json");
  keyFile = path.join(tmpDir, "secret.key");
  process.env.FINISHOPS_CREDENTIALS_FILE = credsFile;
  process.env.FINISHOPS_SECRET_KEY_FILE = keyFile;
  delete process.env.FINISHOPS_SECRET_KEY;
});

afterEach(async () => {
  process.env = { ...ORIGINAL_ENV };
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe("credentials.ts", () => {
  it("roundtrips github/gitlab tokens through writeGitCredentials/readGitCredentials", async () => {
    const mod = await freshImport();
    mod.writeGitCredentials({ github: "ghp_supersecrettoken", gitlab: "glpat-anothersecret" });
    const creds = mod.readGitCredentials();
    expect(creds.github).toBe("ghp_supersecrettoken");
    expect(creds.gitlab).toBe("glpat-anothersecret");
  });

  it("stores the credentials file as AES-256-GCM ciphertext, not plaintext", async () => {
    const mod = await freshImport();
    mod.writeGitCredentials({ github: "ghp_supersecrettoken" });
    const raw = readFileSync(credsFile, "utf8");
    const parsed = JSON.parse(raw);
    expect(parsed.version).toBe(2);
    expect(typeof parsed.iv).toBe("string");
    expect(typeof parsed.authTag).toBe("string");
    expect(typeof parsed.ciphertext).toBe("string");
    // Invariant: the raw token string must never appear in the file on disk.
    expect(raw).not.toContain("ghp_supersecrettoken");
  });

  it("auto-creates data/secret.key (32-byte hex) on first use when no env key is set", async () => {
    const mod = await freshImport();
    mod.writeGitCredentials({ github: "tok" });
    expect(existsSync(keyFile)).toBe(true);
    const hex = readFileSync(keyFile, "utf8").trim();
    expect(hex).toMatch(/^[0-9a-fA-F]{64}$/);
  });

  it("migrates a legacy plaintext git-credentials.json to encrypted format on read", async () => {
    mkdirSync(tmpDir, { recursive: true });
    writeFileSync(
      credsFile,
      JSON.stringify({ github: "legacy-plaintext-token", updatedAt: new Date().toISOString() }),
    );

    const mod = await freshImport();
    const creds = mod.readGitCredentials();
    expect(creds.github).toBe("legacy-plaintext-token");

    // The migration must have rewritten the file in place: no more plaintext.
    const rawAfter = readFileSync(credsFile, "utf8");
    expect(rawAfter).not.toContain("legacy-plaintext-token");
    const parsedAfter = JSON.parse(rawAfter);
    expect(parsedAfter.version).toBe(2);
  });

  it("fails closed (returns {} silently, does not throw) when decrypting with the wrong key", async () => {
    const modA = await freshImport();
    modA.writeGitCredentials({ github: "tok-encrypted-with-key-a" });

    // Simulate a different/rotated key by pointing at a key file that does
    // not exist yet in a different location, forcing generation of a new,
    // unrelated key — the ciphertext written above can no longer be
    // decrypted with it.
    process.env.FINISHOPS_SECRET_KEY_FILE = path.join(tmpDir, "other-secret.key");
    const modB = await freshImport();
    const creds = modB.readGitCredentials();
    expect(creds).toEqual({});
  });

  it("fails closed when FINISHOPS_SECRET_KEY env does not match the key the file was encrypted with", async () => {
    process.env.FINISHOPS_SECRET_KEY = "a".repeat(64); // valid hex, 32 bytes
    const modA = await freshImport();
    modA.writeGitCredentials({ github: "tok-encrypted-with-env-key-a" });

    vi.resetModules();
    process.env.FINISHOPS_SECRET_KEY = "b".repeat(64); // different valid 32-byte key
    const modB = await import("../src/lib/credentials");
    const creds = modB.readGitCredentials();
    expect(creds).toEqual({});
  });

  it("returns {} when no credentials file exists yet", async () => {
    const mod = await freshImport();
    expect(mod.readGitCredentials()).toEqual({});
  });

  describe("data-loss fix: locked file must never be silently overwritten", () => {
    it("readGitCredentialsStrict() throws CredentialsLockedError (does not return {}) on wrong key", async () => {
      const modA = await freshImport();
      modA.writeGitCredentials({ github: "tok-a", gitlab: "tok-a-gitlab" });

      process.env.FINISHOPS_SECRET_KEY_FILE = path.join(tmpDir, "other-secret.key");
      const modB = await freshImport();
      expect(() => modB.readGitCredentialsStrict()).toThrow(modB.CredentialsLockedError);
    });

    it("writeGitCredentials() refuses to write (throws) when the existing file can't be decrypted with the current key, and leaves the file byte-for-byte unchanged", async () => {
      const modA = await freshImport();
      modA.writeGitCredentials({ github: "tok-a", gitlab: "tok-a-gitlab" });
      const before = readFileSync(credsFile, "utf8");
      const hashBefore = sha256(before);

      // Simulate a rotated/wrong key: point at a different (fresh) key file.
      process.env.FINISHOPS_SECRET_KEY_FILE = path.join(tmpDir, "other-secret.key");
      const modB = await freshImport();

      // This mirrors what the token route's read-modify-write does: try to
      // add/replace just one platform's token while preserving the other.
      expect(() => modB.writeGitCredentials({ github: "new-token-only" })).toThrow(
        modB.CredentialsLockedError,
      );

      // Invariant: the file on disk must be byte-for-byte identical to
      // before the rejected write — tok-a-gitlab (and tok-a) must still be
      // recoverable once the correct key is restored.
      const after = readFileSync(credsFile, "utf8");
      expect(sha256(after)).toBe(hashBefore);
      expect(after).toBe(before);
    });

    it("writeGitCredentials() refuses to write when the existing file is corrupt JSON, and leaves it byte-for-byte unchanged", async () => {
      mkdirSync(tmpDir, { recursive: true });
      const corrupt = '{ "version": 2, "iv": "not valid json past this point"';
      writeFileSync(credsFile, corrupt);
      const hashBefore = sha256(corrupt);

      const mod = await freshImport();
      expect(() => mod.writeGitCredentials({ github: "should-not-be-written" })).toThrow(
        mod.CredentialsLockedError,
      );

      const after = readFileSync(credsFile, "utf8");
      expect(sha256(after)).toBe(hashBefore);
      expect(after).toBe(corrupt);
    });

    it("readGitCredentials() (non-strict, read-only) still behaves as empty on a locked file, but does NOT delete/modify it, and warns once via console.warn without logging the token or key", async () => {
      const modA = await freshImport();
      modA.writeGitCredentials({ github: "tok-a", gitlab: "tok-a-gitlab" });
      const before = readFileSync(credsFile, "utf8");

      process.env.FINISHOPS_SECRET_KEY_FILE = path.join(tmpDir, "other-secret.key");
      const modB = await freshImport();
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const creds1 = modB.readGitCredentials();
      const creds2 = modB.readGitCredentials();
      expect(creds1).toEqual({});
      expect(creds2).toEqual({});

      // Warned, but only once per process (module instance), not once per call.
      expect(warnSpy).toHaveBeenCalledTimes(1);
      const warnedText = warnSpy.mock.calls[0].join(" ");
      expect(warnedText).not.toContain("tok-a");
      expect(warnedText).not.toContain("tok-a-gitlab");

      // The file itself must be untouched by a read-only call.
      const after = readFileSync(credsFile, "utf8");
      expect(after).toBe(before);

      warnSpy.mockRestore();
    });

    it("isCredentialsLocked() reports true only when the file exists and can't be decrypted", async () => {
      const modEmpty = await freshImport();
      expect(modEmpty.isCredentialsLocked()).toBe(false);

      modEmpty.writeGitCredentials({ github: "tok-a" });
      expect(modEmpty.isCredentialsLocked()).toBe(false);

      process.env.FINISHOPS_SECRET_KEY_FILE = path.join(tmpDir, "other-secret.key");
      const modLocked = await freshImport();
      expect(modLocked.isCredentialsLocked()).toBe(true);
    });

    it("end-to-end: once correct key is restored, the file written during a rejected-write attempt is unchanged and still decrypts to the original tokens", async () => {
      const modA = await freshImport();
      modA.writeGitCredentials({ github: "tok-a", gitlab: "tok-a-gitlab" });

      // Attempt (and fail) a write under the wrong key.
      process.env.FINISHOPS_SECRET_KEY_FILE = path.join(tmpDir, "other-secret.key");
      const modB = await freshImport();
      expect(() => modB.writeGitCredentials({ github: "attacker-or-mistake" })).toThrow(
        modB.CredentialsLockedError,
      );

      // Restore the original key and confirm both original tokens survive.
      delete process.env.FINISHOPS_SECRET_KEY_FILE;
      process.env.FINISHOPS_SECRET_KEY_FILE = keyFile;
      const modC = await freshImport();
      const creds = modC.readGitCredentialsStrict();
      expect(creds.github).toBe("tok-a");
      expect(creds.gitlab).toBe("tok-a-gitlab");
    });
  });
});

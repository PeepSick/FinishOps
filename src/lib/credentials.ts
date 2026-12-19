import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { currentUserId } from "./workspace";

/**
 * Git platform tokens used for cloning private repositories.
 * Stored on the server in data/git-credentials.json, encrypted at rest with
 * AES-256-GCM (FO-1). Admins set them from the dashboard (no SSH / .env
 * editing required). The file is gitignored, but is now also unreadable
 * without the encryption key (env FINISHOPS_SECRET_KEY or data/secret.key),
 * so a leaked backup/copy of data/ alone does not expose the tokens.
 *
 * Resolution order for a clone: stored credential -> process.env fallback.
 *
 * Key resolution order (see getEncryptionKey):
 *   1. FINISHOPS_SECRET_KEY env var (32 raw bytes, as 64 hex chars or base64)
 *   2. data/secret.key file (created on first use, mode 0600, 64 hex chars)
 * The key is never derived from machine name / username (that was the exact
 * "fake security" finding this replaces — see docs/VERIFICATION-ENGINE.md).
 */

// Lazily resolved (not top-level consts) so a later process.cwd() change
// (process.chdir, e.g. in tests) is honored — see src/lib/target.ts for the
// same fix applied to data/target.json, which this mirrors.
function credsFile(): string {
  // Separate file per user: in the hosted version one user's GitHub/GitLab
  // token cannot be used in another user's clone.
  const userId = currentUserId();
  const base =
    process.env.FINISHOPS_CREDENTIALS_FILE ||
    path.join(process.cwd(), "data", "git-credentials.json");
  return userId === null ? base : `${base}.u${userId}`;
}

function keyFilePath(): string {
  return (
    process.env.FINISHOPS_SECRET_KEY_FILE ||
    path.join(process.cwd(), "data", "secret.key")
  );
}

export interface GitCredentials {
  github?: string;
  gitlab?: string;
}

const KEY_ENV = "FINISHOPS_SECRET_KEY";
const KEY_BYTES = 32; // AES-256
const GCM_IV_BYTES = 12; // NIST-recommended GCM nonce size
const HEX_KEY_RE = /^[0-9a-fA-F]{64}$/;

function normalize(creds: Partial<GitCredentials> | null | undefined): GitCredentials {
  return {
    github: creds?.github || undefined,
    gitlab: creds?.gitlab || undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Key resolution                                                       */
/* ------------------------------------------------------------------ */

function parseKeyFromEnv(raw: string): Buffer {
  const trimmed = raw.trim();
  if (HEX_KEY_RE.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }
  try {
    const buf = Buffer.from(trimmed, "base64");
    if (buf.length === KEY_BYTES) return buf;
  } catch {
    // fall through to error below
  }
  throw new Error(
    `${KEY_ENV} must be a ${KEY_BYTES}-byte key encoded as 64 hex characters or base64`,
  );
}

function loadOrCreateKeyFile(): Buffer {
  const file = keyFilePath();
  if (fs.existsSync(file)) {
    // The existing key file must also be unreadable by anyone but its owner
    // (older versions created it with 0600, but a copied/loosely-permissioned
    // file could stay as-is).
    try {
      fs.chmodSync(file, 0o600);
    } catch {
      /* platform without POSIX permissions (e.g. Windows) */
    }
    const hex = fs.readFileSync(file, "utf8").trim();
    if (!HEX_KEY_RE.test(hex)) {
      throw new Error(`${file} does not contain a valid ${KEY_BYTES}-byte hex key`);
    }
    return Buffer.from(hex, "hex");
  }

  // First use: generate a random key and persist it atomically (write to a
  // temp file in the same directory, then rename) so a crash mid-write can
  // never leave a truncated/corrupt key file. Never derived from hostname,
  // username or any other guessable machine identity.
  const key = crypto.randomBytes(KEY_BYTES);
  const hex = key.toString("hex");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = path.join(
    path.dirname(file),
    `.secret.key.tmp-${crypto.randomBytes(6).toString("hex")}`,
  );
  fs.writeFileSync(tmp, hex, { mode: 0o600 });
  try {
    // Best-effort: Windows filesystems generally ignore POSIX mode bits, so
    // this can silently no-op there. It's a hardening step, not the only
    // protection (the key material is also gitignored on disk).
    fs.chmodSync(tmp, 0o600);
  } catch {
    /* ignore — platform doesn't support POSIX permission bits */
  }
  fs.renameSync(tmp, file);
  try {
    fs.chmodSync(file, 0o600);
  } catch {
    /* ignore, see above */
  }
  return key;
}

let cachedKey: Buffer | null = null;

function getEncryptionKey(): Buffer {
  if (cachedKey) return cachedKey;
  const envKey = process.env[KEY_ENV];
  if (envKey && envKey.trim()) {
    cachedKey = parseKeyFromEnv(envKey);
    return cachedKey;
  }
  cachedKey = loadOrCreateKeyFile();
  return cachedKey;
}

/* ------------------------------------------------------------------ */
/* AES-256-GCM (node:crypto only)                                      */
/* ------------------------------------------------------------------ */

interface EncryptedBlob {
  iv: string;
  authTag: string;
  ciphertext: string;
}

function encrypt(plaintext: string, key: Buffer): EncryptedBlob {
  const iv = crypto.randomBytes(GCM_IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}

function decrypt(blob: EncryptedBlob, key: Buffer): string {
  const iv = Buffer.from(blob.iv, "base64");
  const authTag = Buffer.from(blob.authTag, "base64");
  const ciphertext = Buffer.from(blob.ciphertext, "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString("utf8");
}

function isEncryptedRecord(
  value: unknown,
): value is { version: 2; iv: string; authTag: string; ciphertext: string } {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    v.version === 2 &&
    typeof v.iv === "string" &&
    typeof v.authTag === "string" &&
    typeof v.ciphertext === "string"
  );
}

/* ------------------------------------------------------------------ */
/* Data-loss fix (FO-1 follow-up)                                       */
/* ------------------------------------------------------------------ */
//
// The original "fail closed -> silently return {}" design had a real data
// loss bug: readGitCredentials() is used for a read-modify-write in
// src/app/api/project/token/route.ts (POST). If the on-disk file exists but
// can't be decrypted (wrong/rotated key, corrupted ciphertext, or corrupt
// JSON), the old code returned {} indistinguishably from "no credentials
// configured yet". The route then merged the new field over that empty
// object and wrote it back, PERMANENTLY DELETING the other platform's
// still-encrypted (but now unreadable) token — "fail closed" only in the
// sense that decryption refused, not in the sense that no damage happened.
//
// Fix: a single resolver (resolveCredentialsFile) distinguishes four states
// — "empty" (no file), "plaintext" (legacy, freely migratable), "ok"
// (decrypted fine), and "locked" (file exists but cannot be verified/
// decrypted with the current key — wrong key OR corrupt JSON/ciphertext).
// Only "locked" is treated specially:
//   - readGitCredentials() (read-only callers, e.g. /api/project clone):
//     behaves as "no credentials configured" (unblocks read-only flows) but
//     emits ONE console.warn per process so the lock is visible in logs —
//     never logs the key or any token value.
//   - readGitCredentialsStrict() / writeGitCredentials() (anything that
//     could overwrite the file): throws CredentialsLockedError instead of
//     proceeding, so a caller doing read-modify-write can never merge onto
//     a falsely-empty view of the existing, still-encrypted data.

export class CredentialsLockedError extends Error {
  constructor(
    message = "The credentials file cannot be decrypted with the current key (wrong/rotated key or corrupted file). Write rejected to prevent data loss.",
  ) {
    super(message);
    this.name = "CredentialsLockedError";
  }
}

type ResolvedCredentials =
  | { state: "empty" }
  | { state: "plaintext"; creds: GitCredentials }
  | { state: "ok"; creds: GitCredentials }
  | { state: "locked" };

function resolveCredentialsFile(): ResolvedCredentials {
  const file = credsFile();

  if (!fs.existsSync(file)) return { state: "empty" };

  let raw: string;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch {
    // Can't even read the file (permissions, race with a delete, ...): be
    // conservative and treat it the same as "can't verify" rather than
    // silently assuming it's empty.
    return { state: "locked" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Corrupt JSON. This used to fall into the same blind catch that also
    // caught decrypt failures and returned {} — same data-loss risk, now
    // closed the same way as a wrong key.
    return { state: "locked" };
  }

  if (isEncryptedRecord(parsed)) {
    try {
      const key = getEncryptionKey();
      const json = decrypt(
        { iv: parsed.iv, authTag: parsed.authTag, ciphertext: parsed.ciphertext },
        key,
      );
      return { state: "ok", creds: normalize(JSON.parse(json) as GitCredentials) };
    } catch {
      // Wrong/missing key, corrupted ciphertext, or a malformed
      // FINISHOPS_SECRET_KEY env value: can't verify what's on disk.
      return { state: "locked" };
    }
  }

  // Legacy plaintext file (pre FO-1: { github, gitlab, updatedAt }). Nothing
  // to decrypt, so nothing can be "locked" — safe to read and migrate.
  return { state: "plaintext", creds: normalize(parsed as GitCredentials) };
}

/* ------------------------------------------------------------------ */
/* Public API                                                           */
/* ------------------------------------------------------------------ */

const cachedCreds: Map<string, { creds: GitCredentials; at: number }> = new Map();
const CREDS_CACHE_MS = 5_000;
let warnedLockedOnce = false;

function credsCacheKey(): string {
  const userId = currentUserId();
  return userId === null ? "legacy" : `u${userId}`;
}

/**
 * Read-only view. Never throws. If the file can't be decrypted, behaves as
 * "no credentials configured" (existing tokens are NOT touched or deleted)
 * and logs one console.warn per process — never the key or a token value.
 * Safe for read-only callers (e.g. the /api/project clone flow) but MUST
 * NOT be used as the "existing" side of a read-modify-write; use
 * readGitCredentialsStrict() for that.
 */
export function readGitCredentials(): GitCredentials {
  const now = Date.now();
  const key = credsCacheKey();
  const hit = cachedCreds.get(key);
  // Cache time is kept per user; one user's read does not keep another
  // user's old token alive longer.
  if (hit && now - hit.at < CREDS_CACHE_MS) return { ...hit.creds };

  const resolved = resolveCredentialsFile();
  let value: GitCredentials;
  switch (resolved.state) {
    case "empty":
      value = {};
      break;
    case "ok":
      value = resolved.creds;
      break;
    case "plaintext":
      value = migratePlaintext(resolved.creds);
      break;
    case "locked":
      if (!warnedLockedOnce) {
        warnedLockedOnce = true;
        console.warn(
          "[security] git-credentials.json exists but could not be decrypted with the " +
            "current key (wrong/rotated FINISHOPS_SECRET_KEY or data/secret.key, or a " +
            "corrupted file). Read-only callers will behave as if no credentials are " +
            "configured; the stored tokens are NOT deleted. Writes are refused until " +
            "this is resolved.",
        );
      }
      value = {};
      break;
  }
  cachedCreds.set(key, { creds: value, at: now });
  return { ...value };
}

/**
 * Strict read for any read-modify-write flow (e.g. the token settings
 * route). Throws CredentialsLockedError instead of returning {} when the
 * file exists but can't be decrypted/verified, so a caller can never
 * silently merge new data onto a falsely-empty view and overwrite the
 * still-encrypted original.
 */
export function readGitCredentialsStrict(): GitCredentials {
  const resolved = resolveCredentialsFile();
  if (resolved.state === "locked") {
    throw new CredentialsLockedError();
  }
  if (resolved.state === "empty") return {};
  return resolved.creds;
}

/** True if a credentials file exists on disk but can't be decrypted/verified. */
export function isCredentialsLocked(): boolean {
  return resolveCredentialsFile().state === "locked";
}

function migratePlaintext(creds: GitCredentials): GitCredentials {
  try {
    writeGitCredentialsInternal(creds);
  } catch {
    // Migration is best-effort: if the key can't be resolved/created right
    // now, still return the in-memory value for this call, but leave the
    // on-disk plaintext file as-is rather than losing data.
  }
  return creds;
}

export function writeGitCredentials(creds: GitCredentials): void {
  const resolved = resolveCredentialsFile();
  if (resolved.state === "locked") {
    // Refuse to overwrite a file we can't verify: this is exactly the
    // read-modify-write data-loss scenario — never encrypt-and-overwrite
    // onto an undecryptable existing file.
    throw new CredentialsLockedError();
  }
  writeGitCredentialsInternal(creds);
}

/**
 * Encrypts and writes unconditionally — only call after already confirming
 * the existing file (if any) is not in a "locked" state. Used directly by
 * writeGitCredentials() and by the legacy-plaintext migration path (which
 * has already established via resolveCredentialsFile() that the file is
 * plaintext, not locked).
 */
function writeGitCredentialsInternal(creds: GitCredentials): void {
  const key = getEncryptionKey();
  const plaintextJson = JSON.stringify(normalize(creds));
  const enc = encrypt(plaintextJson, key);

  const file = credsFile();
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const payload = JSON.stringify(
    {
      version: 2,
      iv: enc.iv,
      authTag: enc.authTag,
      ciphertext: enc.ciphertext,
      updatedAt: new Date().toISOString(),
    },
    null,
    2,
  );
  // Atomic write: a partial file must not lose old tokens. The file must be
  // unreadable by anyone but its owner (0600); chmod may be a no-op on Windows,
  // so use try/catch.
  const tmp = path.join(
    dir,
    `.git-credentials.tmp-${process.pid}-${crypto.randomBytes(6).toString("hex")}`,
  );
  try {
    fs.writeFileSync(tmp, payload, { mode: 0o600 });
    try {
      fs.chmodSync(tmp, 0o600);
    } catch {
      /* POSIX izinleri desteklenmeyen platform */
    }
    fs.renameSync(tmp, file);
    try {
      fs.chmodSync(file, 0o600);
    } catch {
      /* POSIX izinleri desteklenmeyen platform */
    }
  } catch (error) {
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* temp yok/temizlenemedi */
    }
    throw error;
  }
  // Invalidate cache so next read picks up the change
  cachedCreds.delete(credsCacheKey());
}

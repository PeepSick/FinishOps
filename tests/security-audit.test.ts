import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

vi.mock("server-only", () => ({}));

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_CWD = process.cwd();
const tempDirs: string[] = [];

function mkTemp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return fs.realpathSync(dir);
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
  process.chdir(ORIGINAL_CWD);
  process.env = { ...ORIGINAL_ENV };
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("token storage security", () => {
  it("writes encrypted credential and key files with 0600; plaintext token is not on disk", async () => {
    const dir = mkTemp("fo-cred-");
    process.env.FINISHOPS_CREDENTIALS_FILE = path.join(dir, "git-credentials.json");
    process.env.FINISHOPS_SECRET_KEY_FILE = path.join(dir, "secret.key");
    delete process.env.FINISHOPS_SECRET_KEY;

    const creds = await import("../src/lib/credentials");
    creds.writeGitCredentials({ github: "ghp_secret_roundtrip_token" });

    expect(creds.readGitCredentials().github).toBe("ghp_secret_roundtrip_token");
    const raw = fs.readFileSync(process.env.FINISHOPS_CREDENTIALS_FILE, "utf8");
    expect(raw).not.toContain("ghp_secret_roundtrip_token");
    // No temp file is left behind.
    expect(fs.readdirSync(dir).filter((f) => f.includes(".tmp-"))).toEqual([]);
    if (process.platform !== "win32") {
      expect(fs.statSync(process.env.FINISHOPS_CREDENTIALS_FILE).mode & 0o777).toBe(0o600);
      expect(fs.statSync(process.env.FINISHOPS_SECRET_KEY_FILE).mode & 0o777).toBe(0o600);
    }
  });

  it("tightens loose permissions on an existing key file to 0600 (POSIX)", async () => {
    if (process.platform === "win32") return;
    const dir = mkTemp("fo-key-perm-");
    process.env.FINISHOPS_CREDENTIALS_FILE = path.join(dir, "git-credentials.json");
    process.env.FINISHOPS_SECRET_KEY_FILE = path.join(dir, "secret.key");
    delete process.env.FINISHOPS_SECRET_KEY;
    fs.writeFileSync(process.env.FINISHOPS_SECRET_KEY_FILE, "a1".repeat(32), { mode: 0o644 });
    fs.chmodSync(process.env.FINISHOPS_SECRET_KEY_FILE, 0o644);

    const creds = await import("../src/lib/credentials");
    creds.writeGitCredentials({ github: "ghp_key_perm_test" });
    expect(fs.statSync(process.env.FINISHOPS_SECRET_KEY_FILE).mode & 0o777).toBe(0o600);
  });

  it("keeps tokens in separate per-user files; one user cannot read another user's token", async () => {
    const dir = mkTemp("fo-user-isolation-");
    process.env.FINISHOPS_CREDENTIALS_FILE = path.join(dir, "git-credentials.json");
    process.env.FINISHOPS_SECRET_KEY_FILE = path.join(dir, "secret.key");
    delete process.env.FINISHOPS_SECRET_KEY;

    const creds = await import("../src/lib/credentials");
    const workspace = await import("../src/lib/workspace");
    workspace.runInWorkspace(1, () => creds.writeGitCredentials({ github: "ghp_user_one_token" }));

    expect(workspace.runInWorkspace(1, () => creds.readGitCredentials().github)).toBe("ghp_user_one_token");
    expect(workspace.runInWorkspace(2, () => creds.readGitCredentials())).toEqual({});
    expect(fs.existsSync(`${process.env.FINISHOPS_CREDENTIALS_FILE}.u1`)).toBe(true);
    expect(fs.existsSync(`${process.env.FINISHOPS_CREDENTIALS_FILE}.u2`)).toBe(false);
  });

  it("an invalid key error does not contain the token value", async () => {
    const dir = mkTemp("fo-key-error-");
    process.env.FINISHOPS_CREDENTIALS_FILE = path.join(dir, "git-credentials.json");
    process.env.FINISHOPS_SECRET_KEY_FILE = path.join(dir, "secret.key");
    process.env.FINISHOPS_SECRET_KEY = "invalid-key";
    const creds = await import("../src/lib/credentials");
    let message = "";
    try {
      creds.writeGitCredentials({ github: "ghp_must_not_leak_in_error" });
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    }
    expect(message).not.toContain("ghp_must_not_leak_in_error");
  });
});

describe("git-safety: repository address, environment, token and redaction", () => {
  it("accepts supported addresses; rejects dangerous protocols/userinfo/arguments", async () => {
    const { classifyRepoSource } = await import("../src/lib/git-safety");
    expect(classifyRepoSource("https://github.com/org/repo.git")).toEqual({
      kind: "git",
      url: "https://github.com/org/repo.git",
    });
    expect(classifyRepoSource("git@github.com:org/repo.git")).toEqual({
      kind: "git",
      url: "git@github.com:org/repo.git",
    });
    expect(classifyRepoSource("/tmp/local-project")).toEqual({ kind: "local", path: "/tmp/local-project" });

    const rejected = [
      "--upload-pack=touch /tmp/pwn",
      "-uorig",
      "file:///etc/passwd",
      "ext::sh -c id",
      "ssh://git@github.com/org/repo.git",
      "http://github.com/org/repo.git",
      "https://user:ghp_token@github.com/org/repo.git",
      "https://github.com/org/repo.git\n--upload-pack=x",
      "git@-oProxyCommand=id:repo",
      "git@github.com:--upload-pack=evil",
      "git@github.com:repo\n",
    ];
    for (const source of rejected) {
      expect(() => classifyRepoSource(source), source).toThrow();
    }
  });

  it("passes the stored token as extraheader only to the relevant host; server secrets and token are not in argv", async () => {
    const dir = mkTemp("fo-git-env-");
    process.env.FINISHOPS_CREDENTIALS_FILE = path.join(dir, "git-credentials.json");
    process.env.FINISHOPS_SECRET_KEY_FILE = path.join(dir, "secret.key");
    process.env.DATABASE_URL = "postgresql://user:pass@db/finishops";
    process.env.SESSION_SECRET = "9f2c7a1e5b8d4306c1f0a2b3d4e5f60718293a4b5c6d7e8f";
    process.env.GITHUB_TOKEN = "ghp_env_fallback_token";
    delete process.env.FINISHOPS_SECRET_KEY;

    const creds = await import("../src/lib/credentials");
    creds.writeGitCredentials({ github: "ghp_stored_private_token" });
    const gitSafety = await import("../src/lib/git-safety");

    const env = gitSafety.buildGitEnv("https://github.com/org/private.git");
    const expected = `Authorization: Basic ${Buffer.from("x-access-token:ghp_stored_private_token").toString("base64")}`;
    expect(env.GIT_CONFIG_KEY_0).toBe("http.https://github.com/.extraheader");
    expect(env.GIT_CONFIG_VALUE_0).toBe(expected);
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.SESSION_SECRET).toBeUndefined();
    expect(env.GITHUB_TOKEN).toBeUndefined();
    expect(JSON.stringify(env)).not.toContain("ghp_stored_private_token");
    expect(gitSafety.GIT_SAFETY_ARGS.join(" ")).not.toContain("ghp_stored_private_token");
    expect(gitSafety.GIT_SAFETY_ARGS).toEqual(
      expect.arrayContaining(["-c", "core.hooksPath=", "-c", "credential.helper=", "-c", "protocol.ext.allow=never"]),
    );

    const otherHost = gitSafety.buildGitEnv("https://evil.example/org/repo.git");
    expect(otherHost.GIT_CONFIG_VALUE_0).toBeUndefined();
    expect(otherHost.GIT_CONFIG_COUNT).toBeUndefined();

    // The CLI environment receives the platform token but not DB/session/encryption secrets.
    const cliEnv = gitSafety.safeCliEnv();
    expect(cliEnv.GH_CONFIG_DIR).toBeTruthy();
    expect(cliEnv.GLAB_CONFIG_DIR).toBe(cliEnv.GH_CONFIG_DIR);
    expect(cliEnv.GH_CONFIG_DIR).not.toBe(process.env.HOME);
    expect(gitSafety.safeCliEnv().GH_CONFIG_DIR).not.toBe(cliEnv.GH_CONFIG_DIR);
    expect(cliEnv.GITHUB_TOKEN).toBeUndefined();
    expect(gitSafety.safeCliEnv(process.env, { allowServerEnvToken: true }).GITHUB_TOKEN).toBe("ghp_env_fallback_token");
    expect(cliEnv.DATABASE_URL).toBeUndefined();
    expect(cliEnv.SESSION_SECRET).toBeUndefined();
  });

  it("redactSecrets token, Authorization ve URL userinfo'yu maskeler", async () => {
    const { redactSecrets } = await import("../src/lib/git-safety");
    const custom = "customSuperSecretToken123";
    const text = [
      "fatal: https://alice:ghp_url_secret_token@github.com/org/repo.git not found",
      "Authorization: Basic YWxpY2U6c2VjcmV0",
      "token=ghp_abcdefgh12345678 glpat-abcdefgh1234",
      `custom=${custom}`,
    ].join("\n");
    const out = redactSecrets(text, [custom]);
    expect(out).not.toContain("ghp_url_secret_token");
    expect(out).not.toContain("YWxpY2U6c2VjcmV0");
    expect(out).not.toContain("ghp_abcdefgh12345678");
    expect(out).not.toContain("glpat-abcdefgh1234");
    expect(out).not.toContain(custom);
    expect(out).toContain("***");
  });
});

  it("server git token env fallback is off by default; shared only for opted-in allowlisted users", async () => {
    const dir = mkTemp("fo-git-env-shared-");
    process.env.FINISHOPS_CREDENTIALS_FILE = path.join(dir, "git-credentials.json");
    process.env.FINISHOPS_SECRET_KEY_FILE = path.join(dir, "secret.key");
    delete process.env.FINISHOPS_SECRET_KEY;
    process.env.GITHUB_TOKEN = "ghp_server_env_token";
    delete process.env.FINISHOPS_SHARE_GIT_TOKEN;
    delete process.env.FINISHOPS_SHARE_GIT_TOKEN_USERS;
    const gitSafety = await import("../src/lib/git-safety");

    // No stored per-user token + no opt-in: server env token must not be attached.
    const blocked = gitSafety.buildGitEnv("https://github.com/org/private.git");
    expect(blocked.GIT_CONFIG_VALUE_0).toBeUndefined();
    expect(blocked.GIT_CONFIG_COUNT).toBeUndefined();
    // safeCliEnv default must not pass server platform tokens to CLIs.
    expect(gitSafety.safeCliEnv().GITHUB_TOKEN).toBeUndefined();

    // Explicit opt-in + allowlisted user only (Pro check is enforced in the routes).
    process.env.FINISHOPS_SHARE_GIT_TOKEN = "1";
    process.env.FINISHOPS_SHARE_GIT_TOKEN_USERS = "7,9";
    expect(gitSafety.isSharedServerGitTokenAllowed(7)).toBe(true);
    expect(gitSafety.isSharedServerGitTokenAllowed(8)).toBe(false);
    expect(gitSafety.isSharedServerGitTokenAllowed(null)).toBe(false);
    const allowed = gitSafety.buildGitEnv("https://github.com/org/private.git", process.env, { allowServerEnvToken: true });
    expect(allowed.GIT_CONFIG_KEY_0).toBe("http.https://github.com/.extraheader");
    expect(allowed.GIT_CONFIG_VALUE_0).toBe(`Authorization: Basic ${Buffer.from("x-access-token:ghp_server_env_token").toString("base64")}`);
  });

describe("session and logout hardening", () => {
  it("rejects a session token with extra dots/parts; logout sets no-store and the clearing cookie correctly", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("SESSION_SECRET", "9f2c7a1e5b8d4306c1f0a2b3d4e5f60718293a4b5c6d7e8f");
    vi.resetModules();
    const session = await import("../src/lib/session");
    const token = await session.createSessionToken(7, 2);
    expect(await session.verifySessionClaims(token)).toEqual({ userId: 7, version: 2 });
    expect(await session.verifySessionClaims(`${token}.extra`)).toBeNull();
    expect(await session.verifySessionClaims(`${token}.a.b`)).toBeNull();

    const logout = await import("../src/app/api/auth/logout/route");
    const res = await logout.POST();
    expect(res.headers.get("cache-control")).toBe("no-store");
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("Max-Age=0");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=lax");
    expect(cookie).toContain("Path=/");
  });
});

describe("server file access", () => {
  it("safeUploadDestination rejects symlink/junction, .git and traversal paths", async () => {
    const base = mkTemp("fo-upload-base-");
    const outside = mkTemp("fo-upload-outside-");
    fs.writeFileSync(path.join(outside, "secret.txt"), "outside-secret");
    const { safeUploadDestination, listAllowedSubdirs } = await import("../src/lib/fs-safety");

    expect(safeUploadDestination(base, "src/index.ts")).not.toBeNull();
    expect(safeUploadDestination(base, "deep/deeper/.gitignore")).not.toBeNull();
    expect(safeUploadDestination(base, "../evil.txt")).toBeNull();
    expect(safeUploadDestination(base, ".git/config")).toBeNull();
    expect(safeUploadDestination(base, "deep/.git/hooks/pre-commit")).toBeNull();
    expect(safeUploadDestination(base, ".git./config")).toBeNull();
    expect(safeUploadDestination(base, ".. /evil.txt")).toBeNull();
    expect(safeUploadDestination(base, "trailing./evil.txt")).toBeNull();
    expect(safeUploadDestination(base, "CON/evil.txt")).toBeNull();
    expect(safeUploadDestination(base, "file.txt:stream")).toBeNull();

    let linked = false;
    try {
      fs.symlinkSync(outside, path.join(base, "link"), process.platform === "win32" ? "junction" : "dir");
      linked = true;
    } catch {
      /* Windows'ta junction izni yoksa atla */
    }
    if (linked) {
      expect(safeUploadDestination(base, "link/secret.txt")).toBeNull();
      fs.mkdirSync(path.join(base, "real-dir"));
      expect(listAllowedSubdirs(base)).toEqual(["real-dir"]);
    }
    try {
      fs.symlinkSync(path.join(outside, "secret.txt"), path.join(base, "file-link.txt"));
      expect(safeUploadDestination(base, "file-link.txt")).toBeNull();
    } catch {
      /* skip if file symlink privilege is unavailable */
    }
  });

  it("safePathInsideRoot rejects symlink intermediate components; finishers cannot write outside the root", async () => {
    const root = mkTemp("fo-write-root-");
    const outside = mkTemp("fo-write-outside-");
    const { safePathInsideRoot } = await import("../src/lib/fs-safety");
    expect(safePathInsideRoot(root, "docs/api/README.md")).toBe(path.join(fs.realpathSync(root), "docs", "api", "README.md"));
    expect(safePathInsideRoot(root, "../outside.txt")).toBeNull();
    expect(safePathInsideRoot(root, ".git/config")).toBeNull();

    try {
      fs.symlinkSync(outside, path.join(root, "docs"), process.platform === "win32" ? "junction" : "dir");
    } catch {
      return; // symlink/junction izni yoksa atla
    }
    expect(safePathInsideRoot(root, "docs/api/README.md")).toBeNull();

    process.env.FINISHOPS_TARGET_ROOT = root;
    vi.resetModules();
    const finishers = await import("../src/lib/finishers");
    await expect(
      finishers.applyFinish({ auditKey: "docs-api", targets: "docs-api" }),
    ).rejects.toThrow(/Refusing to write outside target root/);
    expect(fs.existsSync(path.join(outside, "api", "README.md"))).toBe(false);
  });

  it("unwired walkCodeFiles does not list symlink files", async () => {
    const root = mkTemp("fo-unwired-root-");
    const outside = mkTemp("fo-unwired-outside-");
    fs.writeFileSync(path.join(root, "real.ts"), "export const real = 1;\n");
    fs.writeFileSync(path.join(outside, "secret.ts"), "export const secret = 1;\n");
    try {
      fs.symlinkSync(path.join(outside, "secret.ts"), path.join(root, "leak.ts"));
    } catch {
      return;
    }
    const { walkCodeFiles } = await import("../src/lib/unwired-detector");
    const files = walkCodeFiles(root).map((f) => path.basename(f));
    expect(files).toEqual(["real.ts"]);
  });

  it("collectSourceFiles does not read symlink files and send them to the review model", async () => {
    const root = mkTemp("fo-review-root-");
    const outside = mkTemp("fo-review-outside-");
    fs.writeFileSync(path.join(root, "safe.ts"), "export const safe = 1;\n");
    fs.writeFileSync(path.join(outside, "leak.ts"), "export const leaked = 'TOP_SECRET';\n");
    try {
      fs.symlinkSync(path.join(outside, "leak.ts"), path.join(root, "leak.ts"));
    } catch {
      return; // skip the symlink scenario without privileges
    }
    const { collectSourceFiles } = await import("../src/lib/security/index");
    const files = await collectSourceFiles(root);
    expect(files.map((f) => f.path)).toEqual(["safe.ts"]);
    expect(files.some((f) => f.content.includes("TOP_SECRET"))).toBe(false);
  });
});

describe("git commands: hook/config blocking and argv validation", () => {
  it("repo hooks do not run during platform.server commit", async () => {
    const repo = mkTemp("fo-hooks-repo-");
    const marker = path.join(repo, "HOOK_RAN");
    execFileSync("git", ["init", "-q"], { cwd: repo });
    execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: repo });
    execFileSync("git", ["config", "user.name", "Test"], { cwd: repo });
    fs.writeFileSync(path.join(repo, "file.txt"), "first\n");
    execFileSync("git", ["add", "-A"], { cwd: repo });
    execFileSync("git", ["commit", "-m", "initial"], { cwd: repo });

    const hookDir = path.join(repo, ".git", "hooks");
    fs.mkdirSync(hookDir, { recursive: true });
    for (const name of ["pre-commit", "post-commit"]) {
      const hook = path.join(hookDir, name);
      fs.writeFileSync(hook, `#!/bin/sh\necho ran > "${marker.replace(/"/g, '\\"')}"\n`);
      try {
        fs.chmodSync(hook, 0o755);
      } catch {
        /* Windows */
      }
    }
    fs.writeFileSync(path.join(repo, "file.txt"), "second\n");

    process.env.FINISHOPS_TARGET_ROOT = repo;
    const platform = await import("../src/lib/platform.server");
    const result = await platform.commit("hook test commit");
    expect(result.hash).not.toBe("unknown");
    expect(fs.existsSync(marker)).toBe(false);
  });

  it("platform.server rejects option-like file/remote/branch values", async () => {
    const repo = mkTemp("fo-args-repo-");
    execFileSync("git", ["init", "-q"], { cwd: repo });
    execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: repo });
    execFileSync("git", ["config", "user.name", "Test"], { cwd: repo });
    fs.writeFileSync(path.join(repo, "a.txt"), "a\n");
    process.env.FINISHOPS_TARGET_ROOT = repo;
    const platform = await import("../src/lib/platform.server");

    await expect(platform.commit("test", ["--all"])).rejects.toThrow(/Invalid file path/);
    await expect(platform.commit("test", ["-A"])).rejects.toThrow(/Invalid file path/);
    await expect(platform.commit("test", ["../outside.txt"])).rejects.toThrow(/Invalid file path/);
    await expect(platform.push("-f", "main")).rejects.toThrow(/Invalid remote name/);
    await expect(platform.push("ext::sh", "main")).rejects.toThrow(/Invalid remote name/);
    await expect(platform.push("origin", "--delete")).rejects.toThrow(/Invalid branch name/);
    await expect(platform.addTag("v1.0.0; rm -rf x")).rejects.toThrow(/Invalid tag/);
  });
});

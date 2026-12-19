import { readGitCredentials } from "./credentials";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Shared security layer for Git commands.
 *
 * - Repository address validation: only HTTPS (without user/password/token) and
 *   the safe `git@host:path` form are accepted. `file://`, `ext::`, `ssh://`,
 *   `--upload-pack`, a leading `-` and URL userinfo are rejected.
 * - Child process environment: the server's entire env (DB, SESSION_SECRET,
 *   encryption key) does not leak to Git/gh processes. Only a safe allowlist and
 *   required platform tokens pass through.
 * - Git config injection: hooks, fsmonitor, credential helper, sshCommand
 *   and submodule/extension protocols are disabled with CLI -c on every git call.
 * - Error/log redaction: token, Authorization header and URL userinfo are masked.
 */

const BASE_ENV_KEYS = [
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "SHELL",
  "LANG",
  "LC_ALL",
  "LC_CTYPE",
  "TMPDIR",
  "TEMP",
  "TMP",
  "USERPROFILE",
  "USERNAME",
  "APPDATA",
  "LOCALAPPDATA",
  "HOMEDRIVE",
  "HOMEPATH",
  "SystemRoot",
  "SYSTEMROOT",
  "WINDIR",
  "ComSpec",
  "COMSPEC",
  "PATHEXT",
  "PROGRAMFILES",
  "PROGRAMDATA",
  "SSH_AUTH_SOCK",
  "SSL_CERT_FILE",
  "SSL_CERT_DIR",
  "CURL_CA_BUNDLE",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
  "no_proxy",
  "GIT_AUTHOR_NAME",
  "GIT_AUTHOR_EMAIL",
  "GIT_COMMITTER_NAME",
  "GIT_COMMITTER_EMAIL",
] as const;

const PLATFORM_TOKEN_ENV_KEYS = [
  "GITHUB_TOKEN",
  "GH_TOKEN",
  "GITLAB_TOKEN",
  "GLAB_TOKEN",
  "BITBUCKET_TOKEN",
  "AZURE_TOKEN",
  "GITEA_TOKEN",
  "FORGEJO_TOKEN",
] as const;

function pickEnv(keys: readonly string[], source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const out: Record<string, string> = {};
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.length > 0) out[key] = value;
  }
  return out as NodeJS.ProcessEnv;
}

/** Clean environment for Git: no server secrets and no dangerous GIT_* or SSH_* variables. */
export function safeGitEnv(source: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return {
    ...pickEnv(BASE_ENV_KEYS, source),
    GIT_TERMINAL_PROMPT: "0",
    GIT_ASKPASS: "",
    SSH_ASKPASS: "",
    GIT_PAGER: "cat",
  };
}

/**
 * Explicit opt-in for sharing the server's git token: FINISHOPS_SHARE_GIT_TOKEN=1
 * plus the user's numeric ID in FINISHOPS_SHARE_GIT_TOKEN_USERS (comma separated).
 * Callers must also require Pro; off by default (nobody gets the server token).
 */
export function isSharedServerGitTokenAllowed(
  userId: number | null,
  source: NodeJS.ProcessEnv = process.env,
): boolean {
  if (source.FINISHOPS_SHARE_GIT_TOKEN !== "1" || userId === null) return false;
  const allowed = (source.FINISHOPS_SHARE_GIT_TOKEN_USERS || "")
    .split(/[\s,]+/)
    .map((v) => v.trim())
    .filter(Boolean);
  return allowed.includes(String(userId));
}

/** Clean environment for gh/glab/az/tea CLI calls; server tokens only on explicit opt-in. */
export function safeCliEnv(
  source: NodeJS.ProcessEnv = process.env,
  opts: { allowServerEnvToken?: boolean } = {},
): NodeJS.ProcessEnv {
  const allowServerEnvToken = opts.allowServerEnvToken === true;
  const base = pickEnv(BASE_ENV_KEYS, source);
  // An unconfigured CLI otherwise discovers the operator's login under HOME/APPDATA.
  const isolated = join(source.TMPDIR || source.TEMP || source.TMP || "/tmp", `finishops-cli-${randomUUID()}`);
  return {
    ...base,
    ...(!allowServerEnvToken ? { GH_CONFIG_DIR: isolated, GLAB_CONFIG_DIR: isolated } : {}),
    ...(allowServerEnvToken ? pickEnv(PLATFORM_TOKEN_ENV_KEYS, source) : {}),
    GIT_TERMINAL_PROMPT: "0",
    GIT_ASKPASS: "",
    SSH_ASKPASS: "",
    GIT_PAGER: "cat",
  };
}

/**
 * Added before the subcommand on every git command. An empty `core.hooksPath`
 * is treated by Git as "no hooks" (safe on Windows too).
 */
export const GIT_SAFETY_ARGS: readonly string[] = [
  "-c",
  "core.hooksPath=",
  "-c",
  "core.fsmonitor=false",
  "-c",
  "credential.helper=",
  "-c",
  "core.sshCommand=ssh",
  "-c",
  "submodule.recurse=false",
  "-c",
  "protocol.ext.allow=never",
  "-c",
  "protocol.file.allow=never",
];

const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const GIT_SSH_RE = /^git@([A-Za-z0-9][A-Za-z0-9.-]*):([^\s]+)$/;
const HOST_RE = /^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/;

export class UnsafeRepoSourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeRepoSourceError";
  }
}

export type RepoSourceClassification =
  | { kind: "git"; url: string }
  | { kind: "local"; path: string };

/**
 * Classifies the repository address supplied by the user and rejects unsafe ones.
 * Local paths are only returned here as "local"; access is additionally passed
 * through the FINISHOPS_LOCAL_ROOTS allowlist.
 */
export function classifyRepoSource(raw: string): RepoSourceClassification {
  const source = raw.trim();
  if (!source) throw new UnsafeRepoSourceError("Repository URL or absolute path required");
  if (raw.length > 2048 || source.length > 2048) throw new UnsafeRepoSourceError("Repository address is too long");
  if (CONTROL_CHARS_RE.test(raw)) {
    throw new UnsafeRepoSourceError("Repository address cannot contain control characters");
  }
  if (source.startsWith("-")) {
    throw new UnsafeRepoSourceError("Invalid repository address");
  }

  if (/^https:\/\//i.test(source)) {
    let url: URL;
    try {
      url = new URL(source);
    } catch {
      throw new UnsafeRepoSourceError("Invalid repository address");
    }
    if (url.protocol !== "https:") {
      throw new UnsafeRepoSourceError("Only HTTPS repository addresses are accepted");
    }
    if (url.username || url.password) {
      throw new UnsafeRepoSourceError(
        "Embedded username/password/token in the repository address is not accepted; enter the token in settings",
      );
    }
    if (!url.hostname || !HOST_RE.test(url.hostname)) {
      throw new UnsafeRepoSourceError("Invalid repository server");
    }
    return { kind: "git", url: source };
  }

  if (/^git@/i.test(source)) {
    const m = GIT_SSH_RE.exec(source);
    if (!m) throw new UnsafeRepoSourceError("Invalid SSH repository address");
    const host = m[1];
    const path = m[2];
    if (!HOST_RE.test(host) || host.startsWith("-") || host.includes("..")) {
      throw new UnsafeRepoSourceError("Invalid SSH repository server");
    }
    if (path.startsWith("-") || path.includes("..\\")) {
      throw new UnsafeRepoSourceError("Invalid SSH repository path");
    }
    return { kind: "git", url: source };
  }

  // Desteklenmeyen protokoller (ssh://, http://, file://, ext::, ftp:// ...)
  // it must not fall into the allowlist as a local path; it is explicitly rejected.
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(source) || /^[a-z][a-z0-9+.-]*::/i.test(source)) {
    throw new UnsafeRepoSourceError(
      "Unsupported repository protocol. Use only HTTPS or git@host:repo",
    );
  }

  return { kind: "local", path: source };
}

/**
 * Prepares the token for HTTPS GitHub/GitLab clone/pull as an environment-based
 * Git config header without putting it in argv or .git/config.
 * The token goes only to the relevant host; it does not leak to other hosts or env.
 */
export function buildGitEnv(
  url: string,
  sourceEnv: NodeJS.ProcessEnv = process.env,
  opts: { allowServerEnvToken?: boolean } = {},
): NodeJS.ProcessEnv {
  const allowServerEnvToken = opts.allowServerEnvToken === true;
  const env = safeGitEnv(sourceEnv);

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return env;
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) return env;

  const hostname = parsed.hostname.toLowerCase();
  const creds = readGitCredentials();
  let token: string | undefined;
  let user = "x-access-token";

  if (hostname === "github.com") {
    token = creds.github || (allowServerEnvToken ? sourceEnv.GITHUB_TOKEN : undefined);
  } else if (hostname === "gitlab.com" || hostname.endsWith(".gitlab.com")) {
    token = creds.gitlab || (allowServerEnvToken ? sourceEnv.GITLAB_TOKEN : undefined);
    user = "oauth2";
  }
  if (!token) return env;

  const basic = Buffer.from(`${user}:${token}`).toString("base64");
  env.GIT_CONFIG_COUNT = "1";
  env.GIT_CONFIG_KEY_0 = `http.https://${parsed.host}/.extraheader`;
  env.GIT_CONFIG_VALUE_0 = `Authorization: Basic ${basic}`;
  return env;
}

/**
 * Masks tokens, Authorization and URL userinfo in error messages/logs.
 * Items in `extraSecrets` are known token values (e.g. decrypted creds).
 */
export function redactSecrets(text: string, extraSecrets: Array<string | null | undefined> = []): string {
  let out = text;

  for (const secret of extraSecrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("***");
    }
  }

  // URL userinfo: https://user:pass@host -> https://***@host
  out = out.replace(/(\bhttps?:\/\/)[^/\s@]+@/gi, "$1***@");
  // Authorization: Basic/Bearer ...
  out = out.replace(/(Authorization:\s*(?:Basic|Bearer)\s+)[^\s"']+/gi, "$1***");
  // Common token formats
  out = out.replace(/\b(?:gh[pousr]_[A-Za-z0-9_]{8,}|github_pat_[A-Za-z0-9_]{8,})/g, "***");
  out = out.replace(/\bglpat-[A-Za-z0-9_-]{8,}/g, "***");
  out = out.replace(/\b(?:x-access-token|oauth2):[^\s@]+/gi, "$1:***");
  return out;
}

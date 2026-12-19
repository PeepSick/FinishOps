import { targetRoot } from "./target";
import { currentUserId } from "./workspace";
import "server-only";

import { execFile as cpExecFile } from "node:child_process";
import { promisify } from "node:util";
import type { LogLine } from "./types";
import {
  GIT_SAFETY_ARGS,
  isSharedServerGitTokenAllowed,
  redactSecrets,
  safeCliEnv,
  safeGitEnv,
} from "./git-safety";

const execFile = promisify(cpExecFile);

/* ------------------------------------------------------------------ */
/* Input Validation                                                     */
/* ------------------------------------------------------------------ */

const SHELL_META_RE = /[`$;|&<>{}()\[\]!#~]/;

function validateInput(value: string, field: string): string {
  if (SHELL_META_RE.test(value)) {
    throw new Error(`Invalid characters in ${field}`);
  }
  return value;
}

function validateTag(tag: string): string {
  if (!/^v?\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?$/.test(tag)) {
    throw new Error(`Invalid tag format`);
  }
  return tag;
}

function validateLabel(label: string): string {
  validateInput(label, "label");
  if (label.includes(",") || label.includes("\n") || label.includes("\r")) {
    throw new Error(`Invalid label format`);
  }
  return label;
}

const REMOTE_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$/;
const BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

function validateRemote(value: string): string {
  // Remote must be a safe name only: a URL/protocol (ext::, file://...)
  // or an option form starting with "-" is not accepted.
  if (
    typeof value !== "string" ||
    !REMOTE_RE.test(value) ||
    value.includes("..") ||
    value.includes("//")
  ) {
    throw new Error(`Invalid remote name`);
  }
  return validateInput(value, "remote");
}

function validateBranch(value: string): string {
  if (
    typeof value !== "string" ||
    !BRANCH_RE.test(value) ||
    value.includes("..") ||
    value.includes("@{") ||
    value.includes("//") ||
    value.endsWith("/") ||
    value.endsWith(".") ||
    value.endsWith(".lock")
  ) {
    throw new Error(`Invalid branch name`);
  }
  return validateInput(value, "branch");
}

function validatePathspec(value: string): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.startsWith("-") ||
    value.startsWith("/") ||
    /^[A-Za-z]:/.test(value) ||
    /[\u0000-\u001f\u007f]/.test(value) ||
    value.split(/[\\/]+/).some((seg) => seg === "..")
  ) {
    throw new Error(`Invalid file path`);
  }
  return validateInput(value, "file path");
}

function sanitizeError(error: unknown): string {
  // The error object may contain argv/stderr; token/Authorization/userinfo are masked.
  const raw = error instanceof Error ? error.message : String(error);
  console.error("[platform]", redactSecrets(raw));
  return "Operation failed";
}

/* ------------------------------------------------------------------ */
/* Types                                                                */
/* ------------------------------------------------------------------ */

export type PlatformKind = "github" | "gitlab" | "bitbucket" | "azure" | "gitea" | "forgejo";

export interface PlatformConfig {
  kind: PlatformKind;
  token?: string;
  owner?: string;
  repo?: string;
  host?: string;
}

export interface GitStatus {
  branch: string;
  ahead: number;
  behind: number;
  dirty: boolean;
  staged: string[];
  modified: string[];
  untracked: string[];
}

export interface Issue {
  number: number;
  title: string;
  state: "open" | "closed";
  labels: string[];
  createdAt: string;
  url: string;
}

export interface Release {
  tag: string;
  name: string;
  publishedAt: string;
  url: string;
  body: string;
}

export interface PlatformResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  log: LogLine[];
}

export const PLATFORMS: { kind: PlatformKind; label: string; cli: string }[] = [
  { kind: "github", label: "GitHub", cli: "gh" },
  { kind: "gitlab", label: "GitLab", cli: "glab" },
  { kind: "bitbucket", label: "Bitbucket", cli: "bb" },
  { kind: "azure", label: "Azure DevOps", cli: "az" },
  { kind: "gitea", label: "Gitea", cli: "tea" },
  { kind: "forgejo", label: "Forgejo", cli: "tea" },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

const now = () => new Date().toTimeString().slice(0, 8);

async function git(args: string[], cwd?: string): Promise<string> {
  const { stdout, stderr } = await execFile("git", [...GIT_SAFETY_ARGS, ...args], {
    cwd: cwd || targetRoot(),
    timeout: 30000,
    env: safeGitEnv(),
    maxBuffer: 1024 * 1024,
  });
  return (stdout || stderr || "").trim();
}

async function run(cmd: string, args: string[], cwd?: string): Promise<string> {
  const { stdout, stderr } = await execFile(cmd, args, {
    cwd: cwd || targetRoot(),
    timeout: 30000,
    // Server secrets (DB, SESSION_SECRET, encryption key) do not leak to CLIs;
    // only the relevant platform tokens pass through.
    env: safeCliEnv(process.env, { allowServerEnvToken: isSharedServerGitTokenAllowed(currentUserId()) }),
    maxBuffer: 1024 * 1024,
  });
  return (stdout || stderr || "").trim();
}

function parseGitStatus(raw: string): GitStatus {
  const lines = raw.split("\n");
  let branch = "main";
  let ahead = 0;
  let behind = 0;
  const staged: string[] = [];
  const modified: string[] = [];
  const untracked: string[] = [];

  for (const line of lines) {
    if (line.startsWith("## ")) {
      const branchLine = line.slice(3);
      const match = branchLine.match(/(\S+)\.\.\.(\S+)/);
      if (match) {
        branch = match[1];
        const tracking = match[2];
        if (tracking.includes("[ahead ")) {
          ahead = parseInt(tracking.match(/\[ahead (\d+)\]/)?.[1] || "0");
        }
        if (tracking.includes("[behind ")) {
          behind = parseInt(tracking.match(/\[behind (\d+)\]/)?.[1] || "0");
        }
      } else {
        branch = branchLine.split(" ")[0];
      }
    } else if (line.startsWith("M ")) {
      staged.push(line.slice(2));
    } else if (line.startsWith(" M ")) {
      modified.push(line.slice(3));
    } else if (line.startsWith("?? ")) {
      untracked.push(line.slice(3));
    }
  }

  return {
    branch,
    ahead,
    behind,
    dirty: staged.length > 0 || modified.length > 0 || untracked.length > 0,
    staged,
    modified,
    untracked,
  };
}

/* ------------------------------------------------------------------ */
/* Git Operations (platform-agnostic)                                   */
/* ------------------------------------------------------------------ */

export async function getStatus(): Promise<GitStatus> {
  try {
    const raw = await git(["status", "--porcelain", "-b"]);
    return parseGitStatus(raw);
  } catch {
    return {
      branch: "main",
      ahead: 0,
      behind: 0,
      dirty: false,
      staged: [],
      modified: [],
      untracked: [],
    };
  }
}

export async function commit(
  message: string,
  files?: string[],
): Promise<{ hash: string; message: string; log: LogLine[] }> {
  const log: LogLine[] = [];
  const safeMessage = validateInput(message, "commit message");

  log.push({ ts: now(), level: "cmd", msg: `git commit — "${safeMessage}"` });

  if (files && files.length > 0) {
    for (const f of files) {
      const safeFile = validatePathspec(f);
      await git(["add", "--", safeFile]);
      log.push({ ts: now(), level: "info", msg: `git add ${safeFile}` });
    }
  } else {
    await git(["add", "-A"]);
    log.push({ ts: now(), level: "info", msg: "git add -A" });
  }

  const output = await git(["commit", "--no-verify", "-m", safeMessage]);
  const hash = output.match(/\[[\w\s]+\s+([a-f0-9]+)\]/)?.[1] || "unknown";

  log.push({ ts: now(), level: "done", msg: `commit ${hash.slice(0, 7)} — DONE` });

  return { hash, message, log };
}

export async function push(
  remote = "origin",
  branch?: string,
): Promise<{ remote: string; branch: string; log: LogLine[] }> {
  const log: LogLine[] = [];
  const safeRemote = validateRemote(remote);
  const status = await getStatus();
  const currentBranch = validateBranch(branch ? branch : status.branch);

  log.push({ ts: now(), level: "cmd", msg: `git push ${safeRemote} ${currentBranch}` });

  await git(["push", "--no-verify", safeRemote, currentBranch]);
  log.push({ ts: now(), level: "done", msg: `push ${safeRemote}/${currentBranch} — DONE` });

  return { remote: safeRemote, branch: currentBranch, log };
}

export async function addTag(
  tag: string,
  message?: string,
): Promise<{ tag: string; log: LogLine[] }> {
  const log: LogLine[] = [];
  const safeTag = validateTag(tag);
  log.push({ ts: now(), level: "cmd", msg: `git tag -a ${safeTag}` });

  if (message) {
    const safeMessage = validateInput(message, "tag message");
    await git(["tag", "-a", safeTag, "-m", safeMessage]);
  } else {
    await git(["tag", safeTag]);
  }

  await git(["push", "--no-verify", "origin", safeTag]);
  log.push({ ts: now(), level: "done", msg: `tag ${safeTag} created & pushed — DONE` });

  return { tag, log };
}

export async function commitAndPush(
  message: string,
  files?: string[],
): Promise<{ hash: string; remote: string; branch: string; log: LogLine[] }> {
  const commitResult = await commit(message, files);
  const pushResult = await push();

  return {
    hash: commitResult.hash,
    remote: pushResult.remote,
    branch: pushResult.branch,
    log: [...commitResult.log, ...pushResult.log],
  };
}

/* ------------------------------------------------------------------ */
/* Platform Detection                                                  */
/* ------------------------------------------------------------------ */

export async function detectPlatform(): Promise<PlatformKind> {
  try {
    const url = await git(["remote", "get-url", "origin"]);
    if (url.includes("github.com")) return "github";
    if (url.includes("gitlab")) return "gitlab";
    if (url.includes("bitbucket")) return "bitbucket";
    if (url.includes("azure.com") || url.includes("dev.azure")) return "azure";
    if (url.includes("gitea")) return "gitea";
    if (url.includes("forgejo")) return "forgejo";
    return "github";
  } catch {
    return "github";
  }
}

/* ------------------------------------------------------------------ */
/* GitHub (gh CLI)                                                     */
/* ------------------------------------------------------------------ */

async function githubCreateIssue(
  title: string,
  body?: string,
  labels?: string[],
): Promise<PlatformResult<Issue>> {
  const log: LogLine[] = [];
  const safeTitle = validateInput(title, "title");
  log.push({ ts: now(), level: "cmd", msg: `gh issue create — "${safeTitle}"` });

  try {
    const args = ["issue", "create", "--title", safeTitle];
    if (body) args.push("--body", validateInput(body, "body"));
    if (labels?.length) args.push("--label", labels.map(validateLabel).join(","));

    const output = await run("gh", args);
    const url = output.match(/https:\/\/[^\s]+/)?.[0] || "";
    const number = url.match(/\/issues\/(\d+)/)?.[1] || "0";

    log.push({ ts: now(), level: "done", msg: `issue #${number} created — DONE` });
    return { ok: true, data: { number: parseInt(number), title, state: "open", labels: labels || [], createdAt: new Date().toISOString(), url }, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `issue create failed` });
    return { ok: false, error: msg, log };
  }
}

async function githubListIssues(state: string): Promise<PlatformResult<Issue[]>> {
  const log: LogLine[] = [];
  const safeState = validateInput(state, "state");
  log.push({ ts: now(), level: "cmd", msg: `gh issue list --state ${safeState}` });

  try {
    const output = await run("gh", ["issue", "list", "--state", safeState, "--json", "number,title,state,labels,createdAt,url"]);
    const issues: Issue[] = JSON.parse(output || "[]");
    log.push({ ts: now(), level: "done", msg: `${issues.length} issue bulundu` });
    return { ok: true, data: issues, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `issue list failed` });
    return { ok: false, error: msg, log };
  }
}

async function githubCreateRelease(tag: string, name: string, body: string): Promise<PlatformResult<Release>> {
  const log: LogLine[] = [];
  const safeTag = validateTag(tag);
  const safeName = validateInput(name, "release name");
  log.push({ ts: now(), level: "cmd", msg: `gh release create ${safeTag}` });

  try {
    const output = await run("gh", ["release", "create", safeTag, "--title", safeName, "--notes", validateInput(body, "release notes")]);
    const url = output.match(/https:\/\/[^\s]+/)?.[0] || "";
    log.push({ ts: now(), level: "done", msg: `release ${tag} published — DONE` });
    return { ok: true, data: { tag, name, publishedAt: new Date().toISOString(), url, body }, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `release create failed` });
    return { ok: false, error: msg, log };
  }
}

async function githubListReleases(): Promise<PlatformResult<Release[]>> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: "gh release list" });

  try {
    const output = await run("gh", ["release", "list", "--json", "tagName,name,publishedAt,url,body"]);
    const releases: Release[] = JSON.parse(output || "[]");
    log.push({ ts: now(), level: "done", msg: `${releases.length} release bulundu` });
    return { ok: true, data: releases, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `release list failed` });
    return { ok: false, error: msg, log };
  }
}

/* ------------------------------------------------------------------ */
/* GitLab (glab CLI)                                                   */
/* ------------------------------------------------------------------ */

async function gitlabCreateIssue(title: string, body?: string, labels?: string[]): Promise<PlatformResult<Issue>> {
  const log: LogLine[] = [];
  const safeTitle = validateInput(title, "title");
  log.push({ ts: now(), level: "cmd", msg: `glab issue create — "${safeTitle}"` });

  try {
    const args = ["issue", "create", "--title", safeTitle];
    if (body) args.push("--description", validateInput(body, "body"));
    if (labels?.length) args.push("--label", labels.map(validateLabel).join(","));

    const output = await run("glab", args);
    const url = output.match(/https:\/\/[^\s]+/)?.[0] || "";
    const number = url.match(/\/issues\/(\d+)/)?.[1] || "0";

    log.push({ ts: now(), level: "done", msg: `issue #${number} created — DONE` });
    return { ok: true, data: { number: parseInt(number), title, state: "open", labels: labels || [], createdAt: new Date().toISOString(), url }, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `issue create failed` });
    return { ok: false, error: msg, log };
  }
}

async function gitlabListIssues(state: string): Promise<PlatformResult<Issue[]>> {
  const log: LogLine[] = [];
  const stateMap: Record<string, string> = { open: "opened", closed: "closed", all: "all" };
  const safeState = stateMap[validateInput(state, "state")] || state;
  log.push({ ts: now(), level: "cmd", msg: `glab issue list --state ${safeState}` });

  try {
    const output = await run("glab", ["issue", "list", "--state", safeState, "--output", "json"]);
    const issues: Issue[] = JSON.parse(output || "[]");
    log.push({ ts: now(), level: "done", msg: `${issues.length} issue bulundu` });
    return { ok: true, data: issues, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `issue list failed` });
    return { ok: false, error: msg, log };
  }
}

async function gitlabCreateRelease(tag: string, name: string, body: string): Promise<PlatformResult<Release>> {
  const log: LogLine[] = [];
  const safeTag = validateTag(tag);
  const safeName = validateInput(name, "release name");
  log.push({ ts: now(), level: "cmd", msg: `glab release create ${safeTag}` });

  try {
    const output = await run("glab", ["release", "create", safeTag, "--name", safeName, "--description", validateInput(body, "release notes")]);
    const url = output.match(/https:\/\/[^\s]+/)?.[0] || "";
    log.push({ ts: now(), level: "done", msg: `release ${tag} published — DONE` });
    return { ok: true, data: { tag, name, publishedAt: new Date().toISOString(), url, body }, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `release create failed` });
    return { ok: false, error: msg, log };
  }
}

async function gitlabListReleases(): Promise<PlatformResult<Release[]>> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: "glab release list" });

  try {
    const output = await run("glab", ["release", "list", "--output", "json"]);
    const releases: Release[] = JSON.parse(output || "[]");
    log.push({ ts: now(), level: "done", msg: `${releases.length} release bulundu` });
    return { ok: true, data: releases, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `release list failed` });
    return { ok: false, error: msg, log };
  }
}

/* ------------------------------------------------------------------ */
/* Bitbucket (bb CLI or API)                                           */
/* ------------------------------------------------------------------ */

async function bitbucketCreateIssue(title: string, body?: string): Promise<PlatformResult<Issue>> {
  const log: LogLine[] = [];
  const safeTitle = validateInput(title, "title");
  log.push({ ts: now(), level: "cmd", msg: `bitbucket issue create — "${safeTitle}"` });

  try {
    const args = ["issue", "create", "--title", safeTitle];
    if (body) args.push("--body", validateInput(body, "body"));

    const output = await run("bb", args);
    const number = output.match(/#\d+/)?.[0]?.replace("#", "") || "0";
    log.push({ ts: now(), level: "done", msg: `issue #${number} created — DONE` });
    return { ok: true, data: { number: parseInt(number), title, state: "open", labels: [], createdAt: new Date().toISOString(), url: "" }, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `issue create failed` });
    return { ok: false, error: msg, log };
  }
}

async function bitbucketListIssues(): Promise<PlatformResult<Issue[]>> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: "bb issue list" });

  try {
    const output = await run("bb", ["issue", "list", "--output", "json"]);
    const issues: Issue[] = JSON.parse(output || "[]");
    log.push({ ts: now(), level: "done", msg: `${issues.length} issue bulundu` });
    return { ok: true, data: issues, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `issue list failed` });
    return { ok: false, error: msg, log };
  }
}

/* ------------------------------------------------------------------ */
/* Azure DevOps (az CLI)                                               */
/* ------------------------------------------------------------------ */

async function azureCreateIssue(title: string, body?: string): Promise<PlatformResult<Issue>> {
  const log: LogLine[] = [];
  const safeTitle = validateInput(title, "title");
  log.push({ ts: now(), level: "cmd", msg: `az boards work-item create — "${safeTitle}"` });

  try {
    const args = ["boards", "work-item", "create", "--title", safeTitle, "--type", "bug"];
    if (body) args.push("--description", validateInput(body, "body"));

    const output = await run("az", args);
    const data = JSON.parse(output);
    log.push({ ts: now(), level: "done", msg: `issue #${data.id} created — DONE` });
    return { ok: true, data: { number: data.id, title, state: "open", labels: [], createdAt: new Date().toISOString(), url: data.url || "" }, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `issue create failed` });
    return { ok: false, error: msg, log };
  }
}

async function azureListIssues(): Promise<PlatformResult<Issue[]>> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: "az boards work-item list" });

  try {
    const output = await run("az", ["boards", "work-item", "list", "--state", "Active", "--output", "json"]);
    const items: Array<{ id: number; fields: { "System.Title": string; "System.State": string; "System.CreatedDate": string } }> = JSON.parse(output || "[]");
    const issues: Issue[] = items.map((item) => ({
      number: item.id,
      title: item.fields["System.Title"],
      state: item.fields["System.State"] === "Closed" ? "closed" : "open",
      labels: [],
      createdAt: item.fields["System.CreatedDate"],
      url: "",
    }));
    log.push({ ts: now(), level: "done", msg: `${issues.length} issue bulundu` });
    return { ok: true, data: issues, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `issue list failed` });
    return { ok: false, error: msg, log };
  }
}

/* ------------------------------------------------------------------ */
/* Gitea / Forgejo (tea CLI)                                           */
/* ------------------------------------------------------------------ */

async function giteaCreateIssue(title: string, body?: string): Promise<PlatformResult<Issue>> {
  const log: LogLine[] = [];
  const safeTitle = validateInput(title, "title");
  log.push({ ts: now(), level: "cmd", msg: `tea issue create — "${safeTitle}"` });

  try {
    const args = ["issue", "create", "--title", safeTitle];
    if (body) args.push("--content", validateInput(body, "body"));

    const output = await run("tea", args);
    const number = output.match(/#\d+/)?.[0]?.replace("#", "") || "0";
    log.push({ ts: now(), level: "done", msg: `issue #${number} created — DONE` });
    return { ok: true, data: { number: parseInt(number), title, state: "open", labels: [], createdAt: new Date().toISOString(), url: "" }, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `issue create failed` });
    return { ok: false, error: msg, log };
  }
}

async function giteaListIssues(): Promise<PlatformResult<Issue[]>> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: "tea issue list" });

  try {
    const output = await run("tea", ["issue", "list", "--output", "json"]);
    const issues: Issue[] = JSON.parse(output || "[]");
    log.push({ ts: now(), level: "done", msg: `${issues.length} issue bulundu` });
    return { ok: true, data: issues, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `issue list failed` });
    return { ok: false, error: msg, log };
  }
}

async function giteaCreateRelease(tag: string, name: string, body: string): Promise<PlatformResult<Release>> {
  const log: LogLine[] = [];
  const safeTag = validateTag(tag);
  const safeName = validateInput(name, "release name");
  log.push({ ts: now(), level: "cmd", msg: `tea release create ${safeTag}` });

  try {
    const output = await run("tea", ["release", "create", "--tag", safeTag, "--title", safeName, "--note", validateInput(body, "release notes")]);
    log.push({ ts: now(), level: "done", msg: `release ${tag} published — DONE` });
    return { ok: true, data: { tag, name, publishedAt: new Date().toISOString(), url: "", body }, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `release create failed` });
    return { ok: false, error: msg, log };
  }
}

async function giteaListReleases(): Promise<PlatformResult<Release[]>> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: "tea release list" });

  try {
    const output = await run("tea", ["release", "list", "--output", "json"]);
    const releases: Release[] = JSON.parse(output || "[]");
    log.push({ ts: now(), level: "done", msg: `${releases.length} release bulundu` });
    return { ok: true, data: releases, log };
  } catch (error) {
    const msg = sanitizeError(error);
    log.push({ ts: now(), level: "fail", msg: `release list failed` });
    return { ok: false, error: msg, log };
  }
}

/* ------------------------------------------------------------------ */
/* Unified Platform API                                                 */
/* ------------------------------------------------------------------ */

export async function createIssue(
  title: string,
  body?: string,
  labels?: string[],
  platform?: PlatformKind,
): Promise<PlatformResult<Issue>> {
  const kind = platform || await detectPlatform();

  switch (kind) {
    case "github": return githubCreateIssue(title, body, labels);
    case "gitlab": return gitlabCreateIssue(title, body, labels);
    case "bitbucket": return bitbucketCreateIssue(title, body);
    case "azure": return azureCreateIssue(title, body);
    case "gitea":
    case "forgejo": return giteaCreateIssue(title, body);
    default: return githubCreateIssue(title, body, labels);
  }
}

export async function listIssues(
  state: "open" | "closed" | "all" = "open",
  platform?: PlatformKind,
): Promise<PlatformResult<Issue[]>> {
  const kind = platform || await detectPlatform();

  switch (kind) {
    case "github": return githubListIssues(state);
    case "gitlab": return gitlabListIssues(state);
    case "bitbucket": return bitbucketListIssues();
    case "azure": return azureListIssues();
    case "gitea":
    case "forgejo": return giteaListIssues();
    default: return githubListIssues(state);
  }
}

export async function createRelease(
  tag: string,
  name: string,
  body: string,
  platform?: PlatformKind,
): Promise<PlatformResult<Release>> {
  const kind = platform || await detectPlatform();

  switch (kind) {
    case "github": return githubCreateRelease(tag, name, body);
    case "gitlab": return gitlabCreateRelease(tag, name, body);
    case "gitea":
    case "forgejo": return giteaCreateRelease(tag, name, body);
    default: return githubCreateRelease(tag, name, body);
  }
}

export async function listReleases(
  platform?: PlatformKind,
): Promise<PlatformResult<Release[]>> {
  const kind = platform || await detectPlatform();

  switch (kind) {
    case "github": return githubListReleases();
    case "gitlab": return gitlabListReleases();
    case "gitea":
    case "forgejo": return giteaListReleases();
    default: return githubListReleases();
  }
}

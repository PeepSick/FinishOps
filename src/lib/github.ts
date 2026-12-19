import { targetRoot } from "./target";
import { execFile as cpExecFile } from "node:child_process";
import { promisify } from "node:util";
import type { LogLine } from "./types";
import { GIT_SAFETY_ARGS, safeCliEnv, safeGitEnv } from "./git-safety";

const execFile = promisify(cpExecFile);

export interface GitHubConfig {
  token?: string;
  owner?: string;
  repo?: string;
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

export interface GitHubIssue {
  number: number;
  title: string;
  state: "open" | "closed";
  labels: string[];
  createdAt: string;
  url: string;
}

export interface GitHubRelease {
  tag: string;
  name: string;
  publishedAt: string;
  url: string;
  body: string;
}

const now = () => new Date().toTimeString().slice(0, 8);

// NOTE (FO-1): this module has no production caller. /api/github
// (src/app/api/github/route.ts) uses src/lib/platform.server.ts, which already
// uses execFile + argv arrays + input validation. This file is kept in sync
// with the same execFile/argv-array approach (no shell string interpolation)
// for defense-in-depth even though it is currently dead code. See report for
// the "who calls this?" grep evidence.
async function git(args: string[], cwd?: string): Promise<string> {
  const { stdout, stderr } = await execFile("git", [...GIT_SAFETY_ARGS, ...args], {
    cwd: cwd || targetRoot(),
    timeout: 30000,
    env: safeGitEnv(),
    maxBuffer: 1024 * 1024,
  });
  return (stdout || stderr || "").trim();
}

// Pre-existing bug fixed while converting away from exec(): createIssue/
// listIssues/createRelease/listReleases previously routed their args through
// the `git()` shell helper (`git issue create ...`), which is not a valid git
// subcommand — the log messages already said "gh ...". Since there is no
// production caller (see above), this could not have worked before either;
// giving it its own execFile("gh", ...) helper makes the code do what its own
// log lines always claimed.
async function gh(args: string[], cwd?: string): Promise<string> {
  const { stdout, stderr } = await execFile("gh", args, {
    cwd: cwd || targetRoot(),
    timeout: 30000,
    env: safeCliEnv(),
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

  log.push({ ts: now(), level: "cmd", msg: `git commit — "${message}"` });

  if (files && files.length > 0) {
    for (const f of files) {
      if (typeof f !== "string" || f.length === 0 || f.startsWith("-") || /[\u0000-\u001f\u007f]/.test(f)) {
        throw new Error("Invalid file path");
      }
      await git(["add", "--", f]);
      log.push({ ts: now(), level: "info", msg: `git add ${f}` });
    }
  } else {
    await git(["add", "-A"]);
    log.push({ ts: now(), level: "info", msg: "git add -A" });
  }

  const output = await git(["commit", "-m", message]);
  const hash = output.match(/\[[\w\s]+\s+([a-f0-9]+)\]/)?.[1] || "unknown";

  log.push({ ts: now(), level: "done", msg: `commit ${hash.slice(0, 7)} — DONE` });

  return { hash, message, log };
}

export async function push(
  remote = "origin",
  branch?: string,
): Promise<{ remote: string; branch: string; log: LogLine[] }> {
  const log: LogLine[] = [];
  const status = await getStatus();
  const currentBranch = branch || status.branch;
  if (
    typeof remote !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$/.test(remote) ||
    remote.includes("..") ||
    remote.includes("//")
  ) {
    throw new Error("Invalid remote name");
  }
  if (
    typeof currentBranch !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(currentBranch) ||
    currentBranch.includes("..") ||
    currentBranch.includes("@{") ||
    currentBranch.endsWith(".lock")
  ) {
    throw new Error("Invalid branch name");
  }

  log.push({ ts: now(), level: "cmd", msg: `git push ${remote} ${currentBranch}` });

  await git(["push", remote, currentBranch]);
  log.push({ ts: now(), level: "done", msg: `push ${remote}/${currentBranch} — DONE` });

  return { remote, branch: currentBranch, log };
}

export async function createIssue(
  title: string,
  body?: string,
  labels?: string[],
): Promise<{ number: number; title: string; url: string; log: LogLine[] }> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: `gh issue create — "${title}"` });

  const args = ["issue", "create", "--title", title];
  if (body) args.push("--body", body);
  if (labels?.length) args.push("--label", labels.join(","));

  const output = await gh(args);
  const url = output.match(/https:\/\/[^\s]+/)?.[0] || "";
  const number = url.match(/\/issues\/(\d+)/)?.[1] || "0";

  log.push({ ts: now(), level: "done", msg: `issue #${number} created — DONE` });

  return { number: parseInt(number), title, url, log };
}

export async function listIssues(
  state: "open" | "closed" | "all" = "open",
): Promise<{ issues: GitHubIssue[]; log: LogLine[] }> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: `gh issue list --state ${state}` });

  const output = await gh(["issue", "list", "--state", state, "--json", "number,title,state,labels,createdAt,url"]);
  const issues: GitHubIssue[] = JSON.parse(output || "[]");

  log.push({ ts: now(), level: "done", msg: `${issues.length} issue bulundu` });

  return { issues, log };
}

export async function createRelease(
  tag: string,
  name: string,
  body: string,
): Promise<{ tag: string; url: string; log: LogLine[] }> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: `gh release create ${tag}` });

  const output = await gh(["release", "create", tag, "--title", name, "--notes", body]);
  const url = output.match(/https:\/\/[^\s]+/)?.[0] || "";

  log.push({ ts: now(), level: "done", msg: `release ${tag} published — DONE` });

  return { tag, url, log };
}

export async function listReleases(): Promise<{ releases: GitHubRelease[]; log: LogLine[] }> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: "gh release list" });

  const output = await gh(["release", "list", "--json", "tagName,name,publishedAt,url,body"]);
  const releases: GitHubRelease[] = JSON.parse(output || "[]");

  log.push({ ts: now(), level: "done", msg: `${releases.length} release bulundu` });

  return { releases, log };
}

export async function addTag(
  tag: string,
  message?: string,
): Promise<{ tag: string; log: LogLine[] }> {
  const log: LogLine[] = [];
  log.push({ ts: now(), level: "cmd", msg: `git tag -a ${tag}` });

  if (message) {
    await git(["tag", "-a", tag, "-m", message]);
  } else {
    await git(["tag", tag]);
  }

  log.push({ ts: now(), level: "done", msg: `tag ${tag} created — DONE` });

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

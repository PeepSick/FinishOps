import type { LogLine } from "./types";

/* ------------------------------------------------------------------ */
/* Types                                                                */
/* ------------------------------------------------------------------ */

export type PlatformKind = "github" | "gitlab" | "bitbucket" | "azure" | "gitea" | "forgejo";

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
/* Client API Functions (calls API routes)                             */
/* ------------------------------------------------------------------ */

async function apiCall<T>(action: string, params?: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/github", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...params }),
  });
  return res.json();
}

export async function getStatus(platform?: PlatformKind): Promise<PlatformResult<GitStatus>> {
  return apiCall<PlatformResult<GitStatus>>("status", { platform });
}

export async function commitAndPush(
  message: string,
  files?: string[],
  platform?: PlatformKind,
): Promise<PlatformResult<{ hash: string; remote: string; branch: string }>> {
  return apiCall("commit-and-push", { message, files, platform });
}

export async function createIssue(
  title: string,
  body?: string,
  labels?: string[],
  platform?: PlatformKind,
): Promise<PlatformResult<Issue>> {
  return apiCall("create-issue", { title, body, labels, platform });
}

export async function listIssues(
  state: "open" | "closed" | "all" = "open",
  platform?: PlatformKind,
): Promise<PlatformResult<Issue[]>> {
  return apiCall("list-issues", { state, platform });
}

export async function createRelease(
  tag: string,
  name: string,
  body: string,
  platform?: PlatformKind,
): Promise<PlatformResult<Release>> {
  return apiCall("create-release", { tag, name, body, platform });
}

export async function listReleases(
  platform?: PlatformKind,
): Promise<PlatformResult<Release[]>> {
  return apiCall("list-releases", { platform });
}

export async function detectPlatform(): Promise<PlatformKind> {
  const res = await apiCall<{ platform: PlatformKind }>("detect-platform");
  return res.platform || "github";
}

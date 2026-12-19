export type Category =
  | "architecture"
  | "tests"
  | "documentation"
  | "security"
  | "release"
  | "unwired";

export type Priority = "critical" | "high" | "medium" | "low";

export type ItemStatus = "present" | "partial" | "missing" | "done";

export interface AuditItemRow {
  id: number;
  key: string;
  label: string;
  category: string;
  status: string;
  completeness: number;
  detail: string | null;
}

export interface TaskRow {
  id: number;
  title: string;
  priority: string;
  category: string;
  auditKey: string;
  targets: string;
  debt: number;
  status: string;
  order: number;
  doneAt: string | null;
}

export interface DodItem {
  key: string;
  label: string;
  done: boolean;
  note: string;
}

export interface ReleaseRow {
  id: number;
  version: string;
  tag: string;
  headline: string | null;
  notes: string;
  changelog: string;
  createdAt: string;
}

export interface DenialRow {
  id: number;
  request: string;
  quote: string;
  createdAt: string;
}

import type { ScanFile } from "./scan-types";

export interface VerificationSnapshot {
  configured: boolean;
  latestRun: {
    id: number;
    status: string;
    repoPath: string;
    scannedFileCount: number;
    evidenceCount: number;
    error: string | null;
    createdAt: string;
  } | null;
}

export interface Snapshot {
  scan: {
    root: string;
    fileCount: number;
    files: ScanFile[];
  };
  project: {
    id: number;
    name: string;
    repo: string;
    tagline: string | null;
    openDebt: number;
    auditedAt: string | null;
    shippedAt: string | null;
  };
  items: AuditItemRow[];
  tasks: TaskRow[];
  scores: { categories: Record<Category, number>; overall: number };
  dod: DodItem[];
  ready: boolean;
  debt: { records: { sprint: number; value: number }[]; open: number };
  releases: ReleaseRow[];
  denials: DenialRow[];
  security?: SecuritySnapshot;
  verification?: VerificationSnapshot;
  connected?: boolean;
}

export interface LogLine {
  ts: string;
  level: "cmd" | "info" | "ok" | "warn" | "fail" | "done";
  msg: string;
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

export type PlatformKind = "github" | "gitlab" | "bitbucket" | "azure" | "gitea" | "forgejo";

import type {
  SecurityFinding,
  SecurityReadinessResult,
  SecurityReviewRun,
} from "./security/types";

export interface SecuritySnapshot {
  reviews: SecurityReviewRun[];
  latestReview: SecurityReviewRun | null;
  findings: SecurityFinding[];
  unresolvedFindings: SecurityFinding[];
  readiness: SecurityReadinessResult;
  reviewers: {
    name: string;
    label: string;
    status: string;
  }[];
}

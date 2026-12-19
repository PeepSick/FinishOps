export type JobType = "scan" | "security_review" | "benchmark";
export type JobStatus = "pending" | "processing" | "completed" | "failed";

export interface JobLog {
  ts: string;
  level: "cmd" | "info" | "ok" | "warn" | "fail" | "done";
  msg: string;
}

export interface ScanJobInput {
  root?: string;
}

export interface ScanJobOutput {
  [key: string]: unknown;
  fileCount: number;
  findingCount: number;
  summary: { key: string; label: string; completeness: number }[];
}

export interface SecurityReviewJobInput {
  reviewers: string[];
  mode: "quick" | "standard" | "deep";
}

export interface BenchmarkJobInput {
  script?: string;
}

export type JobInput = ScanJobInput | SecurityReviewJobInput | BenchmarkJobInput;
export type JobOutput = ScanJobOutput | Record<string, unknown>;

export interface JobRow {
  id: number;
  type: string;
  status: string;
  input: JobInput;
  output: JobOutput | null;
  logs: JobLog[];
  error: string | null;
  workerId: string | null;
  retryCount: number;
  maxRetries: number;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

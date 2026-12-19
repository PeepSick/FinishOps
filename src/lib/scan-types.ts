export type ScanIssueKind =
  | "todo"
  | "fixme"
  | "placeholder"
  | "missing-section"
  | "unreadable";

export type ScanIssue = {
  kind: ScanIssueKind;
  note: string;
};

/** Serializable result sent from the server scanner to the dashboard. */
export type ScanFile = {
  path: string;
  present: boolean;
  completeness: number;
  issues: ScanIssue[];
};

export type ScanCategory =
  | "architecture"
  | "tests"
  | "documentation"
  | "security"
  | "release"
  | "unwired";

export type AuditFinding = {
  key: string;
  label: string;
  category: ScanCategory;
  paths: string[];
  completeness: number;
  detail: string;
};

export type ScanResult = {
  root: string;
  files: ScanFile[];
  findings: AuditFinding[];
  fileCount: number;
};

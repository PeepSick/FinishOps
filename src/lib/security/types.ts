export type FindingSeverity = "critical" | "high" | "medium" | "low" | "info";

export type FindingStatus =
  | "new"
  | "likely"
  | "confirmed"
  | "uncertain"
  | "false_positive"
  | "resolved"
  | "accepted_risk";

export type ReviewMode = "quick" | "standard" | "deep";

export type ReviewerStatus =
  | "enabled"
  | "disabled"
  | "unavailable"
  | "running"
  | "completed"
  | "failed";

export type ReviewerCategory = "cli" | "local" | "api";

export type ReviewCategory =
  | "authentication"
  | "input_security"
  | "secrets_exposure"
  | "full";

export interface SecurityFinding {
  id: string;
  title: string;
  category: string;
  severity: FindingSeverity;
  status: FindingStatus;
  confidence: number;
  location: {
    file: string;
    lineStart?: number;
    lineEnd?: number;
  };
  description: string;
  impact: string;
  evidence?: string;
  reportedBy: string[];
  verifiedBy: string[];
  relatedFindings: string[];
  createdAt: string;
  resolvedBy?: string;
  resolvedAt?: string;
  resolutionReason?: string;
}

export interface SecurityReviewRequest {
  mode: ReviewMode;
  reviewers: string[];
  categories?: ReviewCategory[];
}

export interface ReviewerProvenance {
  adapter: string;
  adapterVersion?: string;
  model?: string;
  modelProvider?: string;
  sessionId?: string;
  raw?: Record<string, unknown>;
}

export interface SecurityReviewResult {
  reviewer: string;
  findings: SecurityFinding[];
  reviewTime: number;
  error?: string;
  provenance?: ReviewerProvenance;
}

export interface NormalizedFinding {
  id: string;
  title: string;
  category: string;
  severity: FindingSeverity;
  confidence: number;
  normalizedTitle: string;
  normalizedCategory: string;
  location: {
    file: string;
    lineStart?: number;
    lineEnd?: number;
  };
  description: string;
  impact: string;
  evidence?: string;
  reportedBy: string[];
  originalFindings: string[];
  createdAt: string;
}

export interface CrossVerification {
  findingId: string;
  verifier: string;
  result: "confirmed" | "likely" | "uncertain" | "false_positive";
  explanation: string;
  timestamp: string;
}

export interface SecurityReviewRun {
  id: string;
  projectId: number;
  mode: ReviewMode;
  reviewers: string[];
  startedAt: string;
  completedAt?: string;
  overallScore: number;
  findingCount: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
}

export interface ReviewerRun {
  id: string;
  reviewRunId: string;
  reviewer: string;
  category: ReviewCategory;
  status: ReviewerStatus;
  findingCount: number;
  startedAt: string;
  completedAt?: string;
  error?: string;
  adapter?: string;
  adapterVersion?: string;
  model?: string;
  modelProvider?: string;
  sessionId?: string;
}

export interface FindingVerification {
  id: string;
  findingId: string;
  verifier: string;
  result: "confirmed" | "likely" | "uncertain" | "false_positive";
  explanation: string;
  timestamp: string;
}

export interface SecurityReadinessResult {
  score: number;
  breakdown: {
    unresolvedCritical: number;
    unresolvedHigh: number;
    confirmedVulns: number;
    staticAnalysis: number;
    dependencyVulns: number;
    exposedSecrets: number;
    reviewerCoverage: number;
    verificationCoverage: number;
  };
  blocked: boolean;
  blockReasons: string[];
}

export interface SecuritySnapshot {
  reviews: SecurityReviewRun[];
  latestReview: SecurityReviewRun | null;
  findings: SecurityFinding[];
  unresolvedFindings: SecurityFinding[];
  readiness: SecurityReadinessResult;
  reviewers: {
    name: string;
    status: ReviewerStatus;
    model?: string;
    modelProvider?: string;
  }[];
}

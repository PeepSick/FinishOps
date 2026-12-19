// SPDX-License-Identifier: MIT
/**
 * Minimal verification result schema used by FinishOps.
 *
 * The Verification Engine is an independent service reached over HTTP only.
 * These local types and validators describe the subset of its response that
 * FinishOps persists and checks; they are original MIT-licensed code and do
 * not import or copy another project's source.
 */

export const VERIFICATION_CONTRACT_VERSION = "0.1.0";

export type Timestamp = string;

export type EvidenceType =
  | "test_result"
  | "api_response"
  | "screenshot"
  | "dom_snapshot"
  | "log"
  | "grep"
  | "file";

export interface Evidence {
  id: string;
  type: EvidenceType;
  producedBy: string;
  producedAt: Timestamp;
  command: string;
  hashOrUri: string;
  requirementId: string;
  missionId: string;
}

export type VerificationStatus =
  | "pending"
  | "running"
  | "passed"
  | "failed"
  | "repairing";

export interface VerificationResult {
  id: string;
  missionId: string;
  requirementId: string;
  status: VerificationStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  /** A passed result must include at least one evidence item. */
  evidence?: Evidence[];
  repairAttemptCount: number;
  maxRepairAttempts: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const EVIDENCE_TYPES: EvidenceType[] = [
  "test_result",
  "api_response",
  "screenshot",
  "dom_snapshot",
  "log",
  "grep",
  "file",
];

const VERIFICATION_STATUSES: VerificationStatus[] = [
  "pending",
  "running",
  "passed",
  "failed",
  "repairing",
];

function ok(): ValidationResult {
  return { valid: true, errors: [] };
}

function fail(errors: string[]): ValidationResult {
  return { valid: false, errors };
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.length > 0;
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function isTimestamp(v: unknown): v is string {
  if (!isNonEmptyString(v)) return false;
  const t = Date.parse(v);
  return !Number.isNaN(t);
}

export function validateEvidence(e: Partial<Evidence>): ValidationResult {
  const errors: string[] = [];
  if (!isNonEmptyString(e.id)) errors.push("id is required");
  if (!e.type || !EVIDENCE_TYPES.includes(e.type)) errors.push("invalid type");
  if (!isNonEmptyString(e.producedBy)) errors.push("producedBy is required");
  if (!isTimestamp(e.producedAt)) errors.push("producedAt must be a valid timestamp");
  if (!isNonEmptyString(e.command)) errors.push("command is required");
  if (!isNonEmptyString(e.hashOrUri)) errors.push("hashOrUri is required");
  if (!isNonEmptyString(e.requirementId)) errors.push("requirementId is required");
  if (!isNonEmptyString(e.missionId)) errors.push("missionId is required");
  return errors.length ? fail(errors) : ok();
}

export function validateVerificationResult(v: Partial<VerificationResult>): ValidationResult {
  const errors: string[] = [];
  if (!isNonEmptyString(v.id)) errors.push("id is required");
  if (!isNonEmptyString(v.missionId)) errors.push("missionId is required");
  if (!isNonEmptyString(v.requirementId)) errors.push("requirementId is required");
  if (!v.status || !VERIFICATION_STATUSES.includes(v.status)) errors.push("invalid status");
  if (!isTimestamp(v.createdAt)) errors.push("createdAt must be a valid timestamp");
  if (!isTimestamp(v.updatedAt)) errors.push("updatedAt must be a valid timestamp");
  if (!isFiniteNumber(v.repairAttemptCount) || v.repairAttemptCount < 0) {
    errors.push("repairAttemptCount must be >= 0");
  }
  if (!isFiniteNumber(v.maxRepairAttempts) || v.maxRepairAttempts < 0) {
    errors.push("maxRepairAttempts must be >= 0");
  }
  if (v.status === "passed" && (!v.evidence || v.evidence.length === 0)) {
    errors.push('status "passed" requires at least one evidence item');
  }
  return errors.length ? fail(errors) : ok();
}

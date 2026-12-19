-- FinishOps: Initial schema migration
-- Generated from src/db/schema.ts

CREATE TABLE IF NOT EXISTS "projects" (
  "id" SERIAL PRIMARY KEY,
  "slug" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "repo" TEXT NOT NULL,
  "tagline" TEXT,
  "open_debt" INTEGER NOT NULL DEFAULT 0,
  "audited_at" TIMESTAMP,
  "shipped_at" TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "audit_items" (
  "id" SERIAL PRIMARY KEY,
  "project_id" INTEGER NOT NULL REFERENCES "projects"("id"),
  "key" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "completeness" INTEGER NOT NULL DEFAULT 0,
  "detail" TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS "audit_project_key" ON "audit_items"("project_id", "key");

CREATE TABLE IF NOT EXISTS "tasks" (
  "id" SERIAL PRIMARY KEY,
  "project_id" INTEGER NOT NULL REFERENCES "projects"("id"),
  "title" TEXT NOT NULL,
  "priority" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "audit_key" TEXT NOT NULL,
  "targets" TEXT NOT NULL DEFAULT '',
  "debt" INTEGER NOT NULL DEFAULT 1,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "done_at" TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "task_project_audit_key" ON "tasks"("project_id", "audit_key");

CREATE TABLE IF NOT EXISTS "debt_records" (
  "id" SERIAL PRIMARY KEY,
  "project_id" INTEGER NOT NULL REFERENCES "projects"("id"),
  "sprint" INTEGER NOT NULL,
  "value" INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS "releases" (
  "id" SERIAL PRIMARY KEY,
  "project_id" INTEGER NOT NULL REFERENCES "projects"("id"),
  "version" TEXT NOT NULL,
  "tag" TEXT NOT NULL,
  "headline" TEXT,
  "notes" TEXT NOT NULL,
  "changelog" TEXT NOT NULL,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "denials" (
  "id" SERIAL PRIMARY KEY,
  "project_id" INTEGER NOT NULL REFERENCES "projects"("id"),
  "request" TEXT NOT NULL,
  "quote" TEXT NOT NULL,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "jobs" (
  "id" SERIAL PRIMARY KEY,
  "type" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "input" JSONB NOT NULL DEFAULT '{}',
  "output" JSONB,
  "logs" JSONB NOT NULL DEFAULT '[]',
  "error" TEXT,
  "worker_id" TEXT,
  "retry_count" INTEGER NOT NULL DEFAULT 0,
  "max_retries" INTEGER NOT NULL DEFAULT 2,
  "started_at" TIMESTAMP,
  "completed_at" TIMESTAMP,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "idx_jobs_status" ON "jobs"("status") WHERE "status" = 'pending';

CREATE TABLE IF NOT EXISTS "security_reviews" (
  "id" SERIAL PRIMARY KEY,
  "project_id" INTEGER NOT NULL REFERENCES "projects"("id"),
  "review_id" TEXT NOT NULL UNIQUE,
  "mode" TEXT NOT NULL,
  "reviewers" TEXT NOT NULL,
  "started_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  "completed_at" TIMESTAMP,
  "overall_score" INTEGER NOT NULL DEFAULT 100,
  "finding_count" INTEGER NOT NULL DEFAULT 0,
  "critical_count" INTEGER NOT NULL DEFAULT 0,
  "high_count" INTEGER NOT NULL DEFAULT 0,
  "medium_count" INTEGER NOT NULL DEFAULT 0,
  "low_count" INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "security_findings" (
  "id" SERIAL PRIMARY KEY,
  "project_id" INTEGER NOT NULL REFERENCES "projects"("id"),
  "review_id" TEXT NOT NULL REFERENCES "security_reviews"("review_id"),
  "finding_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "severity" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'new',
  "confidence" INTEGER NOT NULL DEFAULT 50,
  "file" TEXT NOT NULL,
  "line_start" INTEGER,
  "line_end" INTEGER,
  "description" TEXT NOT NULL,
  "impact" TEXT NOT NULL,
  "evidence" TEXT,
  "reported_by" TEXT NOT NULL,
  "verified_by" TEXT NOT NULL DEFAULT '',
  "related_findings" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS "security_finding_id" ON "security_findings"("project_id", "finding_id");

CREATE TABLE IF NOT EXISTS "security_reviewer_runs" (
  "id" SERIAL PRIMARY KEY,
  "review_id" TEXT NOT NULL REFERENCES "security_reviews"("review_id"),
  "reviewer" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "finding_count" INTEGER NOT NULL DEFAULT 0,
  "started_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  "completed_at" TIMESTAMP,
  "error" TEXT,
  "adapter" TEXT NOT NULL,
  "adapter_version" TEXT,
  "model" TEXT,
  "model_provider" TEXT,
  "session_id" TEXT,
  "provenance" JSONB
);

CREATE TABLE IF NOT EXISTS "security_verifications" (
  "id" SERIAL PRIMARY KEY,
  "finding_id" TEXT NOT NULL,
  "project_id" INTEGER NOT NULL REFERENCES "projects"("id"),
  "verifier" TEXT NOT NULL,
  "result" TEXT NOT NULL,
  "explanation" TEXT NOT NULL,
  "timestamp" TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "users" (
  "id" SERIAL PRIMARY KEY,
  "username" TEXT NOT NULL UNIQUE,
  "password_hash" TEXT NOT NULL,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
);

-- FO-3 (Task B/2): audit fields for resolve/accept-risk (who/when/reason).
ALTER TABLE "security_findings" ADD COLUMN IF NOT EXISTS "resolved_by" TEXT;
ALTER TABLE "security_findings" ADD COLUMN IF NOT EXISTS "resolved_at" TIMESTAMP;
ALTER TABLE "security_findings" ADD COLUMN IF NOT EXISTS "resolution_reason" TEXT;

-- Verification Engine ↔ FinishOps integration (PRD §0): persistence of the VE HTTP response
-- (contract-compliant VerificationResult + Evidence[]). securityVerifications
-- was deliberately not reused — see src/db/schema.ts comment.
CREATE TABLE IF NOT EXISTS "verification_runs" (
  "id" SERIAL PRIMARY KEY,
  "project_id" INTEGER NOT NULL REFERENCES "projects"("id"),
  "verification_result_id" TEXT NOT NULL,
  "mission_id" TEXT NOT NULL,
  "requirement_id" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "repo_path" TEXT NOT NULL,
  "scanned_file_count" INTEGER NOT NULL DEFAULT 0,
  "contract_version" TEXT,
  "evidence" JSONB NOT NULL DEFAULT '[]',
  "findings" JSONB NOT NULL DEFAULT '[]',
  "error" TEXT,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
);

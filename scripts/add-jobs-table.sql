-- FinishOps: Add jobs + security tables for async worker queue
-- Run: psql $DATABASE_URL -f scripts/add-jobs-table.sql

CREATE TABLE IF NOT EXISTS jobs (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  input JSONB NOT NULL DEFAULT '{}',
  output JSONB,
  logs JSONB NOT NULL DEFAULT '[]',
  error TEXT,
  worker_id TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 2,
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS security_reviews (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  review_id TEXT NOT NULL UNIQUE,
  mode TEXT NOT NULL,
  reviewers TEXT NOT NULL,
  started_at TIMESTAMP NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMP,
  overall_score INTEGER NOT NULL DEFAULT 100,
  finding_count INTEGER NOT NULL DEFAULT 0,
  critical_count INTEGER NOT NULL DEFAULT 0,
  high_count INTEGER NOT NULL DEFAULT 0,
  medium_count INTEGER NOT NULL DEFAULT 0,
  low_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS security_findings (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  review_id TEXT NOT NULL REFERENCES security_reviews(review_id),
  finding_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  confidence INTEGER NOT NULL DEFAULT 50,
  file TEXT NOT NULL,
  line_start INTEGER,
  line_end INTEGER,
  description TEXT NOT NULL,
  impact TEXT NOT NULL,
  evidence TEXT,
  reported_by TEXT NOT NULL,
  verified_by TEXT NOT NULL DEFAULT '',
  related_findings TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS security_finding_id ON security_findings(project_id, finding_id);

CREATE TABLE IF NOT EXISTS security_reviewer_runs (
  id SERIAL PRIMARY KEY,
  review_id TEXT NOT NULL REFERENCES security_reviews(review_id),
  reviewer TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL,
  finding_count INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMP NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMP,
  error TEXT,
  adapter TEXT NOT NULL,
  adapter_version TEXT,
  model TEXT,
  model_provider TEXT,
  session_id TEXT,
  provenance JSONB
);

CREATE TABLE IF NOT EXISTS security_verifications (
  id SERIAL PRIMARY KEY,
  finding_id TEXT NOT NULL,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  verifier TEXT NOT NULL,
  result TEXT NOT NULL,
  explanation TEXT NOT NULL,
  timestamp TIMESTAMP NOT NULL DEFAULT NOW()
);

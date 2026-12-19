-- ============================================================================
-- 0001 — Stripe subscription fields (P0-3)
--
-- Why hand-written SQL: drizzle-kit push in this project has no journal, so it
-- prompts for the unique constraint every time (see docs/BILLING.md).
-- This file is IDEMPOTENT: it can be run multiple times.
--
-- Apply (production/test):
--   psql "$DATABASE_URL" -f drizzle/0001_stripe_billing.sql
-- PowerShell:
--   Get-Content drizzle/0001_stripe_billing.sql | psql $env:DATABASE_URL
-- ============================================================================

BEGIN;

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripe_customer_id" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripe_subscription_id" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "subscription_status" TEXT;

-- In Postgres a unique index allows multiple NULLs: users without a customer
-- do not collide, and the same Stripe customer cannot be linked to two accounts.
CREATE UNIQUE INDEX IF NOT EXISTS "users_stripe_customer_id_unique"
  ON "users" ("stripe_customer_id");

COMMIT;

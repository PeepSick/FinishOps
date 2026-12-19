-- ============================================================================
-- 0004 — users profile / plan columns
--
-- schema.ts reads users.email, users.plan and users.plan_expires_at, but the
-- hand-maintained 0000-0003 migrations never created them. A fresh install
-- following the README therefore failed at create-user/login with
-- `column "email" does not exist`. This migration is idempotent and closes
-- that fresh-install gap.
-- ============================================================================

BEGIN;

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "plan" TEXT NOT NULL DEFAULT 'free';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "plan_expires_at" TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS "users_email_unique"
  ON "users" ("email");

COMMIT;

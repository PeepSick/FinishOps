-- ============================================================================
-- 0002 - Oturum surumu (session revocation)
--
-- Neden: imzali oturum cerezi stateless'tir; parola degisse bile eski cerez
-- suresini doldurana kadar gecerlidir. users.session_version alani her parola
-- degisikliginde artar, cerezdeki surum geride kalir ve getSessionUser oturumu
-- reddeder. Idempotent: birden cok kez calistirilabilir.
--
-- Uygulama:
--   psql "$DATABASE_URL" -f drizzle/0002_session_version.sql
-- PowerShell:
--   Get-Content drizzle/0002_session_version.sql | psql $env:DATABASE_URL
-- ============================================================================

BEGIN;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "session_version" INTEGER NOT NULL DEFAULT 0;

COMMIT;

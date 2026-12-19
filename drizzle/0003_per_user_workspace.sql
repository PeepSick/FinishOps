-- ============================================================================
-- 0003 - Kullanici basina calisma alani (per-user workspace)
--
-- Neden: barindirilan surumde tum kullanicilar tek bir "projects" satirini ve
-- tek bir hedef klasoru paylasiyordu. Her kullanici yalnizca kendi projesini
-- gormeli. Bu migration:
--   * projects.user_id  -> proje sahibi (NULL = eski tek kiracili kayit)
--   * jobs.user_id      -> worker isi sahibinin baglaminda calistirir
--   * slug benzersizligi global yerine (user_id, slug) ciftine tasinir
--
-- Idempotent: birden cok kez calistirilabilir.
--
-- Uygulama:
--   psql "$DATABASE_URL" -f drizzle/0003_per_user_workspace.sql
-- PowerShell:
--   Get-Content drizzle/0003_per_user_workspace.sql | psql $env:DATABASE_URL
-- ============================================================================

BEGIN;

ALTER TABLE "projects"
  ADD COLUMN IF NOT EXISTS "user_id" INTEGER REFERENCES "users"("id");

ALTER TABLE "jobs"
  ADD COLUMN IF NOT EXISTS "user_id" INTEGER REFERENCES "users"("id");

-- Eski global UNIQUE(slug) kisiti kaldirilir; iki kullanici ayni paket adini
-- kullanabilsin. Kisit adi drizzle'in urettigi adlardan biri olabilir, bu
-- yuzden slug uzerindeki tum benzersiz kisitlar aranip dusurulur.
DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'projects'::regclass
      AND contype = 'u'
      AND pg_get_constraintdef(oid) = 'UNIQUE (slug)'
  LOOP
    EXECUTE format('ALTER TABLE "projects" DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

DROP INDEX IF EXISTS "projects_slug_unique";
DROP INDEX IF EXISTS "projects_slug_key";

CREATE UNIQUE INDEX IF NOT EXISTS "projects_user_slug_unique"
  ON "projects" ("user_id", "slug");

CREATE INDEX IF NOT EXISTS "projects_user_id_idx" ON "projects" ("user_id");
CREATE INDEX IF NOT EXISTS "jobs_user_id_idx" ON "jobs" ("user_id");

COMMIT;

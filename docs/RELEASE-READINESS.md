# FinishOps OSS v1.1.0 — Release Readiness & Publication Gate

**Version:** `v1.1.0`  
**Repository:** `PeepSick/FinishOps` (private; public visibility, tag and GitHub release require explicit owner approval)  
**Verdict:** **PASS (owner approval pending)** — final local source candidate verified on macOS, Windows and Linux; no public visibility, tag, or release has been created.

## Status

- Single local clean commit `FinishOps v1.1.0`, author/committer `PeepSick <289828394+PeepSick@users.noreply.github.com>`; pre-clean history is preserved only in the external local bundle (never pushed).
- `AGENTS.md` and `docs/tr/**` removed; all documentation is English-only; 10 README language editions are linked from every README; every README links `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md`.
- Community files included: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `.github/ISSUE_TEMPLATE/{bug_report,feature_request,config}.yml`, `.github/PULL_REQUEST_TEMPLATE.md` (setup note `DISCUSSIONS.md` not committed).
- Contacts: `SECURITY.md` uses `security@finishops.app` and GitHub private vulnerability reporting; `CODE_OF_CONDUCT.md` uses `info@finishops.app`.
- `LICENSE` is standard MIT; `THIRD_PARTY_NOTICES.md` and `docs/licenses/` cover sharp/libvips (LGPL-3.0-or-later) and caniuse-lite (CC-BY-4.0).
- Checks: tsc 0, ESLint 0 errors (4 existing warnings), build 0 (41 routes), Vitest 55 files / 862 tests / 0 skipped with `TEST_DATABASE_URL`.
- Final gate (2026-12-19): Windows Node 24.15.0 + PostgreSQL 16 and Linux Node 22.23.3/24.15.0 + PostgreSQL 17.12 full runs passed 55 files / 862 tests / 0 skipped. The OSS credential module, credential test, `.env.example`, and fake-credential fixture were restored to the Free candidate, and Node 22 test isolation was fixed. Full evidence is in the final release-gate report delivered alongside the candidate (not included in the source archive).
- Allowed Turkish exceptions: `src/i18n/locales/tr.json` (and other locale files with their own accents), `README.tr.md` and other translated README editions, functional multilingual keyword/fixture data in `src/lib/scanner-i18n.ts`, `tools/mock-detector.mjs`, `tests/fs-safety.test.ts`, `tests/migration-b2-current-technology.test.ts`, `tests/ops-edge.test.ts`, `tests/scanner-unit.test.ts`.

## Known limitations and remaining findings

- Migration Advisor: MA-B1..B4 are documented in `docs/BACKLOG.md`.
- mock-detector: 76 medium, 23 low advisory findings (0 high).
- npm audit: production 0 vulnerabilities; dev `drizzle-kit`/`esbuild-kit` chain and `semver` have 5 moderate advisories.
- Hosted deployment responsibilities (SSRF egress, network isolation, upload limits, shared rate limiting, CSP/security headers) are documented in `docs/guides/self-hosting.md`.
- **E11 (Resolved in the Free candidate):** `safeCliEnv` now points `GH_CONFIG_DIR` and `GLAB_CONFIG_DIR` at a fresh temporary directory for ordinary user calls, unless the explicit shared server-token opt-in applies. The regression is covered by `tests/security-audit.test.ts`; no operator CLI login is inherited by signed-in users.
- **E10 (Low — licensing audit):** subscription edge cases: a late/replayed `subscription.updated` (active) after `deleted` can restore Pro until period end; `readPlanExpiresAt` failure deliberately keeps the paid plan; `planExpiresAt = null` means no expiry; a private-repo token stored while Pro remains usable after downgrade. Deferred follow-up; webhook should retrieve the current subscription before writing.
- Historical pre-clean commits remain only in the local safety bundle.
- No tag, GitHub release or public visibility change was performed.

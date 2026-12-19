# Changelog

## [1.1.0] - 2026-12-15

### Added
- Migration Advisor — Technology Migration Intelligence (optional, read-only): free-form current/target analysis, evidence-based decision engine, 9 dashboard screens, blueprint/optimization/benchmark plans, Markdown/JSON export, API routes and docs.
- Pre-release security hardening for workspace/target isolation, proxy authentication, upload/symlink/git safety, child-process environment allowlists, credential storage and secret redaction.
- Release readiness documentation: `docs/migration-advisor.md`, `docs/SECURITY-AUDIT.md`, `docs/BACKLOG.md`, `docs/RELEASE-READINESS.md`, README migration sections (EN/TR) and current Migration Advisor screenshots.

### Tests & Quality
- Migration Advisor engine, API, UI, security, correctness, negation, scope-list and release-blocker regression suites.
- Real database integration tests (release, security review persistence, security resolve, worker state cache, Verification Engine) pass with 55 test files / 862 tests / 0 skipped.
- Browser E2E evidence for the 9 Migration Advisor screens, unconnected/first-connect guards and B2 current-technology flow.

### Fixed
- Fresh-install schema gap: added idempotent `drizzle/0004_user_profile_plan.sql` for `users.email`, `users.plan`, `users.plan_expires_at` and the unique email index; login/create-user now work on a clean database.
- `npm run create-user` now loads `.env` (via `dotenv/config`), so the README first-run command works without manually exporting `DATABASE_URL`.

### Release Engineering
- Version synchronized to 1.1.0 (`VERSION`, `package.json`, `package-lock.json`, `RELEASE_MANIFEST.json`).
- Dogfood audit on this repository: Definition of Done 10/10, score 95/100.
- Post-release known limitations recorded in `docs/BACKLOG.md`; no new features after the freeze.

## [1.0.0] - 2026-12-15

### Tests & Quality
- Edge-case tests — empty input, timeouts, concurrency
- Raise unit test coverage above 80%
### Documentation
- Complete README.md — installation, usage, architecture
- docs/api/README and endpoint documentation
- CONTRIBUTING + JSDoc + SPEC items
### Security
- SECURITY.md — disclosure and bounty policy
- USB+ Trust Layer: remove or declare undeclared capabilities/authority (skill/MCP contract)
### Release Engineering
- Generate Release Notes and CHANGELOG.md
- Benchmark run and report
- Multi-stage Dockerfile and HEALTHCHECK
- CI/CD deploy stage
- SemVer v1.0.0 tag and version bump
### Unwired Code
- Connect or remove high-priority unwired code (unwired-detector)
- Fix high-severity mock-detector findings (empty buttons, dead forms, static-data screens)

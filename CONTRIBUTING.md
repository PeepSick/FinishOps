# Contributing to FinishOps

Thank you for helping FinishOps get projects from 90% to 100%.

## Core principle

> No new feature until the current milestone reaches its Definition of Done.

During a finishing milestone we complete what exists. Open an issue or a discussion before starting a new feature.

## Development setup

Requirements: Node.js 22+, PostgreSQL 16+, Git.

```bash
# Fork the repository first, then clone your fork
git clone https://github.com/<your-username>/FinishOps.git
cd FinishOps
npm ci

cp .env.example .env
# Set DATABASE_URL and SESSION_SECRET. Generate a secret with:
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Apply the SQL migrations in order
psql "$DATABASE_URL" -f drizzle/0000_initial/migration.sql
psql "$DATABASE_URL" -f drizzle/0001_stripe_billing.sql
psql "$DATABASE_URL" -f drizzle/0002_session_version.sql
psql "$DATABASE_URL" -f drizzle/0003_per_user_workspace.sql
psql "$DATABASE_URL" -f drizzle/0004_user_profile_plan.sql

npm run create-user admin <strong-password>
npm run dev
# In a second terminal, for queued jobs (audits, security reviews, benchmarks):
npm run worker
```

Open http://localhost:3000.

## Checks

CI runs these on every pull request, so run them locally first:

```bash
npm run typecheck
npm run lint
npm test
npm run test:coverage
npm run build   # needs SESSION_SECRET
```

Database integration tests are skipped unless `TEST_DATABASE_URL` is set. The database name must end in `_test`.

## Branches and commits

- Short-lived branches: `feat/`, `fix/`, `finish/` (docs, tests, completion), `chore/`, `refactor/`
- [Conventional Commits](https://www.conventionalcommits.org/), for example `fix(api): handle timeout error`

## Code guidelines

- TypeScript: explicit types, avoid `any`
- Keep API routes thin; business logic lives in `src/lib/`
- Test behavior and mock external dependencies
- Update `docs/api/README.md` for new endpoints and `docs/guides/` for user-facing changes

## Pull requests

1. Keep the change small and focused, and fill in the PR template.
2. All checks must pass and at least one maintainer review is required.
3. Resolve review comments. We squash and merge.

## Community

- Questions and ideas: [GitHub Discussions](https://github.com/PeepSick/FinishOps/discussions)
- Chat: Discord (TODO: invite link)
- Good first tasks: issues labeled `good first issue`
- Security issues: **never open a public issue.** Use [private vulnerability reporting](https://github.com/PeepSick/FinishOps/security/advisories/new). See [SECURITY.md](SECURITY.md).
- By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
- Forks and branding: see [TRADEMARK.md](TRADEMARK.md).

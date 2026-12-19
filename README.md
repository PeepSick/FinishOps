<div align="center">

# FinishOps — Finish Anything. Ship Everything.

**Every project reaches 90%. FinishOps gets it to 100%.**

*An open-source release operations console for auditing, verifying and shipping software.*

[![Release v1.1.0](https://img.shields.io/badge/release-v1.1.0-blue)](https://github.com/PeepSick/FinishOps/releases/tag/v1.1.0)
[![License MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933)](https://nodejs.org/)
[![Sponsor](https://img.shields.io/badge/sponsor-PeepSick-ea4aaa?logo=githubsponsors)](https://github.com/sponsors/PeepSick)

[**Website**](https://finishops.app) · [**Get started**](#quick-start) · [Features](#features) · [Screenshots](#screenshots) · [API](#api) · [CLI](#cli) · [Planned MCP](#mcp-tools) · [Release v1.1.0](https://github.com/PeepSick/FinishOps/releases/tag/v1.1.0)

**Languages:** English · [Turkish](README.tr.md) · [German](README.de.md) · [French](README.fr.md) · [Spanish](README.es.md) · [Portuguese](README.pt.md) · [Russian](README.ru.md) · [Chinese](README.zh.md) · [Japanese](README.ja.md) · [Arabic](README.ar.md)

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

---

</div>

## What is FinishOps?

You finished coding. 143 commits later — no release, no changelog, README outdated.

FinishOps is a **release operations console** for the last mile: audit a repository, surface unfinished work, check its Definition of Done and prepare a verifiable release. You stay in control of what gets fixed and shipped.

> *"No new feature until current milestone reaches Definition of Done."*

![FinishOps dashboard showing release readiness, category scores and project audit activity](docs/screenshots/dashboard-overview.png)

**The workflow:** Connect a repository → audit missing work → address the Finish Queue → verify the 10-point DoD → prepare a release.

**Self-hosted MIT core:** Next.js + PostgreSQL, Node.js 22+, local Ollama security review and CLI. **Hosted Pro** is separate; see [Free vs Pro](#open-source-core-vs-finishops-pro). MCP tools listed below are *planned*, not shipped.

---

## Features

| Feature | What it does | Status |
|---------|-------------|--------|
| **Finish Timeline™** | Visual journey from repo to release. 7 stages, each turns green when complete. | ✅ Live |
| **Repo Health Badge™** | Dynamic SVG badges for your README (readiness, DoD, tasks, shipped). Public endpoint — embed directly in any repo. | ✅ Live |
| **Ship Doctor™** | Release health check. Commits since last release, missing files, 0-100 score. | ✅ Live |
| **Forgotten Work™** | Scans for forgotten docs, test gaps, release checklist items. | ✅ Live |
| **Audit Engine** | Scans entire repo. Scores across 6 categories. Tracks debt per sprint. | ✅ Live |
| **Finish Queue** | Priority-based task list. Auto-generates missing files. One-click completion. | ✅ Live |
| **Definition of Done** | Hard gate: no release until all 10 checks pass: Feature, Tests, Docs, Benchmark, Security, Security Review, Release Notes, Unwired Code, Skill/MCP Trust (USB+), Verification. | ✅ Live |
| **Release Generator** | SemVer bumping, release notes, changelog, multi-platform publishing. | ✅ Live |
| **Technical Debt Monitor** | Sprint-based debt tracking with visual trend charts. | ✅ Live |
| **Release Trust** | Customer perspective scoring. Signal-based trust calculation. | ✅ Live |
| **Migration Advisor** | Optional, read-only technology migration intelligence: free-form current/target technologies, evidence-based scores, coverage and confidence, `STAY`/optimize/partial/incremental/full/`INSUFFICIENT_EVIDENCE` recommendations, blueprints and Markdown/JSON export. Never a release blocker. | ✅ Live |
| **Security Review** | Multi-model AI security review (local Ollama or cloud reviewers) plus the deterministic USB+ Trust Layer; supports resolving or accepting risk for findings. | ✅ Live |
| **USB+ Trust Layer** | Skill/MCP contract verifier: detects undeclared capability (P101) and analyzes MCP config permissions. Runs deterministically on every security review; also a DoD `skill-trust` check. | ✅ Live |
| **mock-detector** | Finds empty buttons, dead forms, static-data screens, swallowed errors and orphan API endpoints. Feeds the DoD `unwired-code` check (`mock-high` / `mock-medium`), with baseline and SARIF output. | ✅ Live |
| **PDF Report** | Self-contained HTML report with print/PDF mode (`/api/report`, `?format=pdf`, `?download=1`). The browser produces the PDF; the server does not bundle Chromium. | ✅ Live |
| **Project Source** | Point FinishOps at any repository — paste a public Git URL (auto-cloned to `.workspaces/`), **upload a folder from your own computer**, browse & select a **server-local directory** (admin-only; requires `FINISHOPS_LOCAL_ROOTS`), or clone a **private** repo with server-side `GITHUB_TOKEN`/`GITLAB_TOKEN`; saving a GitHub/GitLab token from the dashboard (**Private Repo Access**) is a **Pro** feature. | ✅ Live |
| **10-language UI** | Turkish (default), English, German, French, Spanish, Portuguese, Russian, Chinese, Japanese and Arabic (RTL). Choice is stored in the `fo_lang` cookie; `?lang=` works on first visit. Missing keys fall back to English, then Turkish. | ✅ Live |
| **Account** | In-app password change for the signed-in admin — no CLI required. | ✅ Live |
| **Plan and Billing** | Stripe Pro subscription (Checkout, Billing Portal, status, webhook). The site keeps working on the Free plan without Stripe keys. | ✅ Live |

---

## Migration Advisor

**Don't rewrite what already works. Migrate what actually matters.**

Migration Advisor is an optional, read-only module that helps decide whether a technology migration is necessary, economical, safe and technically feasible — instead of assuming a rewrite is always better.

- **Free-form analysis:** choose any current and target technology (or leave the target blank); supports languages, desktop/mobile, frameworks, databases, runtimes, APIs, architecture and deployment.
- **Evidence-based decision engine:** compares `STAY`, `STAY_AND_OPTIMIZE`, `PARTIAL_MIGRATION`, `INCREMENTAL_MIGRATION` and `FULL_MIGRATION` across 14 weighted criteria; returns `INSUFFICIENT_EVIDENCE` when coverage is too low. Scores expose `discoveryCoverage`, `decisionEvidenceCoverage`, `confidence`, blockers and affected components.
- **Blueprint and benchmark plan:** gives a phased plan, rollback strategy, parity checklist and benchmark/PoC plan when migration is suggested, or an optimization plan when staying. Benchmark execution requires explicit approval and uses the existing safe runner, which measures the FinishOps host itself (not the connected repo or target technology); measured and estimated values stay separate.
- **Outputs:** 9 dashboard screens, Markdown and JSON export (`/api/migration/export?format=...`), a source-backed compatibility table, verification markers and secret redaction.
- **Security boundary:** read-only by default; never edits repository files, installs dependencies, executes repository instructions or sends source code externally. The recommendation is optional and **never a release blocker**.

See [docs/migration-advisor.md](docs/migration-advisor.md) for architecture, scoring weights, API and known limitations.

---

## Screenshots

### Dashboard overview

The first screen shows release readiness, category scores and audit activity.

![Dashboard overview with Release Readiness, Completion Engine and Project Auditor](docs/screenshots/dashboard-overview.png)

### Language and report demo

<details>
<summary>Show the English → Turkish → Arabic (RTL) language switcher and PDF report GIF</summary>

![FinishOps demo: switching interface language and opening the report](docs/screenshots/demo.gif)

*Assembled from real browser screenshots of the running app; it demonstrates RTL layout rather than the full set of supported languages.*

</details>

### Project Source and Repo Health Badge

![Project Source and Repo Health Badge panels](docs/screenshots/project-source.png)

*Connect a Git URL, server directory or uploaded folder; Pro dashboard token storage; copy badge Markdown.*

### Definition of Done

![Finish Queue and the 10-item Definition of Done checklist](docs/screenshots/definition-of-done.png)

*Finish Queue on the left and the 10-item Definition of Done gate on the right.*

### Security Review

![Security Review, Technical Debt Monitor and AI Rules panels](docs/screenshots/security-review.png)

*Security Review with reviewer selection, plus Technical Debt Monitor and AI Rules & Personas.*

### Multilingual UI (10 languages)

FinishOps supports English, Turkish, German, French, Spanish, Portuguese, Russian, Chinese, Japanese and Arabic. The Arabic example below demonstrates the right-to-left layout; untranslated keys may fall back to English.

<details>
<summary>View language-switching and RTL screenshots</summary>

![English, Turkish and Arabic RTL interface comparison](docs/screenshots/language-switcher.png)

</details>

### PDF report preview

![Report preview at /api/report](docs/screenshots/pdf-report.png)

*The report generated by `/api/report`: overall score, category scores, 10-item DoD table and the full audit breakdown. Use the browser print dialog or `?format=pdf` to save it as PDF.*

### Migration Advisor

![Technology Discovery screen in Migration Advisor](docs/screenshots/migration-discovery.png)

![Migration Comparison screen in Migration Advisor](docs/screenshots/migration-comparison.png)

![Final Recommendation screen in Migration Advisor](docs/screenshots/migration-recommendation.png)

*Technology Discovery, Migration Comparison and Final Recommendation from the running app. The remaining screens are in `docs/screenshots/migration-*.png`; details in [docs/migration-advisor.md](docs/migration-advisor.md).*

---

## Quick Start

### Prerequisites

- Node.js 22+
- PostgreSQL 16+
- Git
- Platform CLI (optional): `gh`, `glab`, `bb`, `az`, or `tea`

### Install

```bash
git clone https://github.com/PeepSick/FinishOps.git
cd FinishOps
npm ci

cp .env.example .env
# Edit .env: set DATABASE_URL and SESSION_SECRET (see below)

# Option A — apply the SQL migrations in order (idempotent, recommended):
#   psql "$DATABASE_URL" -f drizzle/0000_initial/migration.sql
#   psql "$DATABASE_URL" -f drizzle/0001_stripe_billing.sql
#   psql "$DATABASE_URL" -f drizzle/0002_session_version.sql
#   psql "$DATABASE_URL" -f drizzle/0003_per_user_workspace.sql
#   psql "$DATABASE_URL" -f drizzle/0004_user_profile_plan.sql

# Option B — let drizzle-kit create the schema:
#   npx drizzle-kit push

npm run create-user admin <password>
npm run dev
# In a second terminal — required for queued jobs (audits, security reviews, benchmarks):
npm run worker
```

Generate a real session secret (the server refuses to start in production with a weak or placeholder value):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Open [http://localhost:3000](http://localhost:3000)

> **Authentication:** FinishOps requires login. Create an admin account before the first run:
> ```bash
> npm run create-user <username> <password>
> ```
>
> **Background worker:** `POST /api/audit` from the console, security reviews and benchmark jobs are queued in PostgreSQL and processed by a separate worker process. Run `npm run worker` in a second terminal with the same `.env`; without it those jobs stay `pending`. (`POST /api/audit?sync=true` is only a local synchronous legacy path.)
>

### CLI Install

```bash
cd cli
npm link

finish audit      # Scan repository
finish doctor     # Health check
finish ship       # Pre-ship validation
finish release    # Create release
finish status     # Project status
```

### Environment Variables

```env
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/finishops
SESSION_SECRET=<64 hex characters>   # required — signs session cookies (generate with the command above)
GITHUB_TOKEN=ghp_xxxxxxxxxxxx    # optional — self-host private GitHub clone fallback
GITLAB_TOKEN=glpat-xxxxxxxxxxxx  # optional — self-host private GitLab clone fallback
# Saving tokens from the dashboard (Project Source → Private Repo Access) is a Pro feature;
# npm run create-user creates a Free account. Pro access comes ONLY from an active server-side
# Stripe subscription or a verified signed FINISHOPS_LICENSE token; environment variables never grant a tier.

# Optional self-host controls
FINISHOPS_LOCAL_ROOTS=/home/me/projects;/srv/repos   # optional — allowlist for server-local folder selection (off when unset)
FINISHOPS_LICENSE=<signed license token>             # optional — signed self-host Pro license (Ed25519); the only non-DB source of Pro
# On self-hosted installs the signed FINISHOPS_LICENSE is instance-wide and also applies to signed-in users.
# On the hosted deployment do NOT set FINISHOPS_LICENSE: Pro comes only from a server-verified Stripe subscription.
# Server GITHUB_TOKEN/GITLAB_TOKEN are never shared with users by default; to allow explicitly listed Pro user IDs:
# FINISHOPS_SHARE_GIT_TOKEN=1
# FINISHOPS_SHARE_GIT_TOKEN_USERS=<comma-separated numeric user IDs>

# Optional Stripe billing (Pro checkout/portal/webhook stay disabled when unset)
STRIPE_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxxxxxxxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxxxxxxxxxxxxx
STRIPE_PRICE_PRO_MONTHLY=price_xxxxxxxxxxxxxxxxxxxxxxxx
APP_URL=http://localhost:3000

# Optional local Ollama security reviewer (cloud reviewers require Pro)
OLLAMA_MODEL=qwen3.5:9b
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_NUM_CTX=65536
OLLAMA_THINK=false
FINISHOPS_REVIEW_TIMEOUT_MS=300000
FINISHOPS_REVIEW_BATCH_CHARS=150000

# Optional Verification Engine integration (separate, independent repo/service).
# If both URL and token are unset, audit jobs never call VE and the DoD "verification" check
# does not block release (see "Verification DoD check" below).
VERIFICATION_ENGINE_URL=http://localhost:8787       # optional
VERIFICATION_ENGINE_TOKEN=<same value as verification-engine's VE_API_TOKEN>
VERIFICATION_ENGINE_TIMEOUT_MS=30000                 # optional, default 30000

# Optional — enables database and Verification Engine integration tests in Vitest
# (database name must end in _test; without it those 5 files are skipped)
TEST_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/finishops_test
```

### USB+ Trust Layer and mock-detector

Two independent checks are wired into the FinishOps audit and Definition of Done gate:

- **USB+ Trust Layer (`src/lib/security/usbplus.ts`)** — [PeepSick/usbplus](https://github.com/PeepSick/usbplus)
  deterministic TypeScript port of the `usb secscan` engine (MIT). It scans
  `.claude/skills/*/SKILL.md`, `skills/**`, `.cursor/rules/*.mdc` and MCP configs
  (`.mcp.json`, `.cursor/mcp.json`, ...) in the repository. It compares declared purpose
  with actual behavior: for example, a skill that claims to "fetch weather" but reads
  `.ssh/id_rsa` produces a **P101 (undeclared capability)** finding. Findings are written
  to `security_findings` with `reportedBy: ["usb-plus"]` and **run automatically on every
  security review** (even without an AI reviewer). Audit item **`skill-trust`** is 100 when
  the repo has no skill/MCP definitions (out of scope, stated in the note), drops on
  violations, and blocks release through the **`skill-trust`** DoD item. It is deterministic
  and free (not Pro).
- **mock-detector (`src/lib/mock-detector.ts` + `tools/mock-detector.mjs`)** — finds
  "written but not wired" code (empty buttons, dead forms, static-data screens, swallowed
  errors, fake behavior, orphan API endpoints, ...). It runs as a child process with
  `--json --all` and maps to two audit items: **`mock-high`** (high severity) and
  **`mock-medium`** (medium/low). It closes the two known blind spots of `unwired-detector`
  (test-only export, client → missing route) while providing broader coverage. The
  `unwired-code` DoD item now also requires `mock-high` >= 100. If the engine fails, the
  item is **0 (no evidence)** and is not silently passed.
  The engine's own CLI supports `--baseline=FILE` / `--write-baseline` (accept known
  findings; only NEW high findings fail `--strict`), `--sarif=FILE` (SARIF 2.1.0 for GitHub
  Code Scanning), `--summary` (`byKind` in JSON). Every finding has a stable `id`
  (fingerprint) independent of line numbers.

---

### Verification DoD check

When `VERIFICATION_ENGINE_URL` + `VERIFICATION_ENGINE_TOKEN` are configured,
`POST /api/audit` (the real "scan" job path — `src/lib/jobs/handlers-scan.ts`)
sends a real `POST /v1/verify` request to the separate, independent
Verification Engine service (its own repository) (`src/lib/verification-client.ts`;
there is no import between the projects, HTTP only). The response (a
`VerificationResult` + `Evidence[]` matching the contract, validated with the
local schema in `src/lib/contract.ts`) is persisted in the `verification_runs`
table (`src/lib/verification-store.ts`) — the existing, never-read
`securityVerifications` table was deliberately not reused (see the comment in
`src/db/schema.ts`: different fields/shape, not wired).

The `verification` check added to Definition of Done (`computeDod`,
`src/lib/ops.ts`) has three states:

- **Not configured** (no env): the check is `done: true` with the note
  "not configured" — it **does not block release** (a deliberate decision so
  existing self-hosted usage keeps working).
- **Configured, last run `passed`:** `done: true`.
- **Configured but never ran / last run not `passed` / VE unreachable or
  timed out:** `done: false` with an explicit error note — it is not silently
  passed and release stays locked.

End-to-end evidence: `tests/verification-engine-integration.test.ts` — starts
the real verification-engine server (`node src/server.ts`) as a separate
process (`child_process.spawn`, real TCP port) and runs the real job path
(`POST /api/audit` → "scan" job → `handlers-scan.ts`) against a real test
Postgres (`TEST_DATABASE_URL`, name must end with `_test`). No mock VE.
Without `TEST_DATABASE_URL` the suite is explicitly skipped with `[SKIP]`
(same pattern as `release-db-integration.test.ts`).

---

## Architecture

FinishOps is a Next.js 16 App Router application backed by PostgreSQL through Drizzle ORM.

- **Server routes** (`src/app/api/**`) handle repository scans, project binding, jobs, reports, security review, billing and GitHub/GitLab operations. Scans are persisted as a snapshot and served to the dashboard through `/api/state`.
- **Scanner** (`src/lib/scanner.ts`, `scanner-i18n.ts`) evaluates documentation, tests, security, release, architecture and unwired-code items. Documentation checks are multilingual (10 locales) and documentation keyword requirements remain matched by both English and Turkish terms.
- **Definition of Done** (`computeDod`, `src/lib/ops.ts`) gates `/api/release` on 10 checks; optional Verification Engine and USB+ Trust Layer checks are wired in without breaking self-hosted use.
- **Worker and jobs** (`src/worker.ts`, `src/lib/jobs/**`) process long-running scans, security reviews and benchmarks. Per-user workspace isolation keeps targets, clones and credentials separate.
- **Frontend** (`src/components/**`) renders the console, queue, DoD checklist, security panel, reports and language switcher. The report renderer (`src/lib/report.ts`) produces a self-contained HTML document; PDF is created by the browser's print dialog, not a server-side Chromium.
- **i18n** (`src/i18n/`) is dependency-free: JSON dictionaries under `src/i18n/locales/`, a server-side `cookies()` reader for `<html lang dir>`, and a client provider that updates the document language/direction and the `fo_lang` cookie without a page reload.
- **MCP is not implemented yet** — there is no `@modelcontextprotocol` dependency or MCP server registration in `src`/`cli`; see [MCP Tools](#mcp-tools) below.

---

## Dashboard

| Panel | Description |
|-------|-------------|
| **Release Readiness™** | Circular dial showing overall completion %. Target: 100%. |
| **Completion Engine** | Bar chart across 6 categories: Architecture (15%), Tests (20%), Documentation (15%), Security (15%), Release (15%), Unwired Code (20%). |
| **Project Auditor** | Terminal-style log showing scan results in real time. |
| **Next Action Board™** | Most impactful tasks to complete next. |
| **Finish Queue™** | Full task list with priority badges (Critical → Low), one-click completion and auto-generated missing files. |
| **Definition of Done™** | 10-item checklist gating releases: Feature, Tests, Docs, Benchmark, Security, Security Review, Release Notes, Unwired Code, Skill/MCP Trust (USB+), Verification. |
| **Release Generator** | Locked / Unlocked / Shipped status, SemVer bump, release notes, changelog and version bump. |
| **Git Platform** | Branch status, commit, push, issues, releases — all supported platforms. |
| **Project Source** | Connect a repo by URL, server path or uploaded folder; dashboard private repo token storage is Pro (env tokens are the self-host fallback); retargets the scan. |
| **Repo Health Badge™** | Live SVG badges and copy-ready Markdown. |
| **Security Review™** | Multi-model AI review (Ollama local, cloud reviewers when configured), USB+ Trust Layer findings, resolve or accept risk. |
| **Technical Debt Monitor™** | Sprint-based debt trend and open debt target. |
| **Ship Doctor™ / Forgotten Work™** | Release health checks and forgotten-work detection. |
| **PDF Report** | Open/download a self-contained report via `/api/report`. |
| **Migration Advisor** | Optional read-only technology migration analysis: 9 screens (Technology Discovery → Migration Blueprint), evidence inspector, Markdown/JSON export and benchmark/PoC plan. |
| **AI Rules & Personas** | Agent permission matrix, customer rules, builder request simulator. |
| **Language switcher** | Header dropdown for 10 locales; updates the UI live and sets `fo_lang`. |
| **Account** | Change the admin password. |
| **Plan and Billing** | Current plan, upgrade to Pro, Stripe portal, subscription status. |

---

## API

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/state` | Full project snapshot |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/audit` | Scan repository |
| `POST` | `/api/finish` | Complete next or selected task |
| `GET` | `/api/readiness` | Readiness score and DoD |
| `GET` | `/api/technical-debt` | Debt trend data |
| `GET` | `/api/release` | Release status |
| `POST` | `/api/release` | Create release (DoD required) |
| `GET` | `/api/report` | Self-contained HTML report (`?format=pdf`, `?download=1`; session required) |
| `POST` | `/api/deny` | Record scope rejection |
| `POST` | `/api/reset` | Reset workspace |
| `GET` | `/api/github` | Git status + platform detection |
| `POST` | `/api/github` | Git/platform operations |
| `POST` | `/api/ship-doctor` | Release health check |
| `POST` | `/api/forgotten` | Forgotten-work scan |
| `POST` | `/api/auth/login` | Authenticate, set session cookie |
| `POST` | `/api/auth/register` | Create a Free account |
| `POST` | `/api/auth/logout` | Clear session |
| `POST` | `/api/auth/change-password` | Change password (requires session) |
| `GET` | `/api/project` | Current scan target root |
| `POST` | `/api/project` | Set scan target — Git URL (cloned) or local path |
| `GET` | `/api/project/ls` | List subdirectories of a server path (session required) |
| `POST` | `/api/project/upload` | Upload a project folder from the browser |
| `POST` | `/api/project/token` | Store GitHub/GitLab token for private repos (Pro write; `GET` status stays free) |
| `GET` | `/api/badge` | Repo Health Badge SVG (public, no auth). Types: `readiness`, `dod`, `tasks`, `shipped` |
| `GET` / `POST` | `/api/jobs`, `/api/jobs/poll`, `/api/jobs/[id]` | Background job queue and status |
| `GET` | `/api/migration/discovery` | Migration Advisor repository intelligence (read-only, session required) |
| `POST` / `GET` | `/api/migration/analyze` | Run Migration Advisor decision analysis (JSON body or query parameters) |
| `POST` / `GET` | `/api/migration/export` | Export Migration Advisor analysis as JSON or Markdown (`?format=json\|markdown`) |
| `POST` | `/api/migration/benchmark` | Queue the existing safe benchmark job only when the body has `approve: true` |
| `GET` | `/api/security` | Security review state and findings |
| `POST` | `/api/security/review` | Run security review |
| `POST` | `/api/security/verify` | Cross-check a finding with a configured reviewer |
| `POST` | `/api/security/resolve`, `/api/security/accept-risk` | Resolve or accept risk for a finding |
| `POST` | `/api/billing/checkout`, `/api/billing/portal` | Start Stripe Checkout or Billing Portal (session required) |
| `GET` | `/api/billing/status` | Billing status (session required) |
| `POST` | `/api/billing/webhook` | Stripe webhook (public, signature verified) |

### POST /api/github

Unified API for all git platforms.

```json
{
  "action": "commit-and-push",
  "message": "fix: resolve timeout issue",
  "platform": "github"
}
```

**Actions:** `status`, `commit`, `push`, `commit-and-push`, `create-issue`, `list-issues`, `create-release`, `list-releases`, `add-tag`, `detect-platform`, `list-platforms`

**Platforms:** `github`, `gitlab`, `bitbucket`, `azure`, `gitea`, `forgejo`

---

## CLI

```bash
finish audit      # Scan repository structure
finish doctor     # Health check with diagnosis
finish ship       # Pre-ship validation
finish release    # Create release (requires DoD)
finish status     # Show project status
```

---

## MCP Tools

> **Honesty note (FO-1):** The table below does **not** describe a real MCP
> (Model Context Protocol) server yet — there is no `@modelcontextprotocol`
> dependency and no MCP server registration in `src`/`cli` (nor in
> `package.json`). These tools are **planned**; today equivalent functionality
> is available through the REST API and CLI (see [API](#api) and [CLI](#cli) —
> `finish audit`, `finish release`, `/api/github`, `/api/ship-doctor`, etc.).
> Until an MCP server is added, this table is **not callable** as an
> "AI agent integration" interface.

FinishOps plans to expose tools via MCP (Model Context Protocol) for AI agent integration — not implemented yet, see the note above:

| Tool (planned) | Description |
|------|-------------|
| `audit_repository()` | Scan repo, list missing items |
| `finish_project()` | Complete all queued tasks |
| `check_definition_of_done()` | Report milestone DoD status |
| `technical_debt()` | Sprint-based debt measurement |
| `generate_release()` | Generate Release Notes + Changelog |
| `prepare_v1()` | Prepare v1.0.0 release candidate |
| `git_status()` | Branch, dirty state, staged/modified files |
| `git_commit_push()` | Commit and push all changes |
| `platform_create_issue()` | Create issue on detected platform |
| `platform_create_release()` | Create release on detected platform |

---

## Platform Support

| Platform | CLI | Status | Issues | Releases |
|----------|-----|--------|--------|----------|
| GitHub | `gh` | ✅ Full | ✅ | ✅ |
| GitLab | `glab` | ✅ Full | ✅ | ✅ |
| Bitbucket | `bb` | ⚠️ Partial | ✅ | ❌ |
| Azure DevOps | `az` | ⚠️ Partial | ✅ | ❌ |
| Gitea | `tea` | ✅ Full | ✅ | ✅ |
| Forgejo | `tea` | ✅ Full | ✅ | ✅ |

Platform auto-detected from remote URL. Manual selection available.

---

## Testing

```bash
npm run test          # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```

A fresh `npx vitest run` with `TEST_DATABASE_URL` set reports **55 passed files (55)** and **862 passed tests (862), 0 skipped** — this includes the real database and Verification Engine integration suites. A fresh `npx vitest run` **without** `TEST_DATABASE_URL` reports **50 passed files, 5 skipped (55)** and **853 passed tests, 12 skipped (865)**; the 5 skipped files are the database/Verification Engine integration suites. Coverage includes business logic, edge cases, trust scoring, file generation, platform clients, scanning, health checks, forgotten-work detection, session-secret fail-closed behavior, encrypted git-credential storage, git-command-injection resistance, workspace isolation, billing, PDF reports, USB+ Trust Layer, mock-detector, i18n dictionaries and the Migration Advisor engine, API, UI and acceptance scenarios. Browser E2E coverage is recorded in the release readiness report.

---

## Project Structure

```
finishops/
├── src/
│   ├── app/                  # App Router pages and API routes
│   │   ├── api/              # audit, finish, report, security, billing, ...
│   │   ├── layout.tsx        # Locale-aware <html lang dir>
│   │   └── page.tsx
│   ├── components/           # UI panels, console, queue, charts, language switcher
│   ├── db/                   # PostgreSQL schema + connection
│   ├── i18n/                 # config, server/client helpers, locales/*.json
│   └── lib/                  # scanner, ops, trust, platform, report, jobs, security
├── cli/                      # CLI tool
├── tools/                    # mock-detector and helper tools
├── docs/                     # English docs, screenshots and licenses
├── tests/                    # Vitest suite
├── drizzle/                  # SQL migrations
├── scripts/                  # create-user and helper scripts
├── drizzle.config.ts
├── next.config.ts
└── package.json
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 16, React 19, Tailwind CSS 4 |
| Backend | Next.js API Routes |
| Database | PostgreSQL 16, Drizzle ORM |
| Git | Platform-specific CLIs (`gh`, `glab`, `bb`, `az`, `tea`) |
| Language | TypeScript 5.9 |
| i18n | Dependency-free JSON dictionaries (`src/i18n/locales/*.json`) with cookie/query locale selection and RTL support |
| Testing | Vitest |

---

## Scripts

```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run start        # Start production server
npm run worker       # Run background job worker
npm run create-user  # Create an admin user
npm run lint         # Run ESLint
npm run typecheck    # Type check

npx drizzle-kit push      # Push schema changes
npx drizzle-kit generate  # Generate migrations
npx drizzle-kit studio    # Open Drizzle Studio
```

---

## Documentation

Documentation:

- [docs/BILLING.md](docs/BILLING.md) — Stripe subscription infrastructure
- [docs/migration-advisor.md](docs/migration-advisor.md) — Migration Advisor architecture, scoring, API and known limitations
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — third-party package licenses and attribution
- [docs/RELEASE-READINESS.md](docs/RELEASE-READINESS.md) — release candidate test, security and dogfood evidence
- [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) — pre-release security audit and remaining risks
- [docs/BACKLOG.md](docs/BACKLOG.md) — documented post-1.1.0 backlog
- [docs/LICENSING.md](docs/LICENSING.md) — license and revenue model decision
- [docs/FEATURES-AUDIT.md](docs/FEATURES-AUDIT.md) — feature audit snapshot
- [docs/api/README.md](docs/api/README.md) — API reference
- [docs/guides/](docs/guides/) — installation, self-hosting, troubleshooting
- [docs/examples/](docs/examples/) — API/CLI/report request examples
- [docs/adr/](docs/adr/), [docs/rfc/](docs/rfc/), [docs/spec/](docs/spec/) — architecture decisions, RFCs and specs

README translations are linked at the top. All other documentation is English-only.

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## Security

See [SECURITY.md](SECURITY.md) for vulnerability reporting.

## Open Source core vs FinishOps Pro

This repository is the **MIT-licensed core**: audit engine, Definition of Done, finish queue, local release generator, Ship Doctor, forgotten work, technical-debt tracking, repo health badge, PDF report, USB+ Trust Layer, mock-detector, 10-language UI, CLI and the local **Ollama** security reviewer.

**FinishOps Pro** ($15/month, hosted) adds the cloud side that is not in this repo: hosted and scheduled scans, cloud AI reviewers (Claude, Codex, Gemini, OpenRouter, OpenAI-compatible), managed verification, dashboard-managed private-repo token storage and priority support. Server-side `GITHUB_TOKEN`/`GITLAB_TOKEN` env vars remain available for self-host private cloning. See [docs/LICENSING.md](docs/LICENSING.md) and [docs/BILLING.md](docs/BILLING.md).

## License

The code is **MIT** — use it, self-host it, change it. See [LICENSE](LICENSE) and [NOTICE](NOTICE) for the attribution terms, and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party licenses (including sharp/libvips LGPL and caniuse-lite CC-BY-4.0).

The **name and brand are not part of the MIT grant**. Forks must ship under a different name, may say "based on FinishOps" with a link, and must not imply endorsement. See [TRADEMARK.md](TRADEMARK.md).

Business model and the public/private repo split: [docs/LICENSING.md](docs/LICENSING.md).

---

<div align="center">

**Built with care by FinishOps**

*"Ideas are optional. Releases are mandatory."*

</div>

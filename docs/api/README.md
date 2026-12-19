# API Reference

All routes are served by the FinishOps App Router.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /api/health | Runtime health check |
| GET | /api/state | Full project snapshot |
| POST | /api/audit | Scan repository and persist findings |
| POST | /api/finish | Complete the next or selected queue item |
| GET | /api/readiness | Readiness score and Definition of Done |
| GET | /api/technical-debt | Debt trend and current value |
| GET | /api/release | Release gate status |
| POST | /api/release | Ship when Definition of Done is complete |
| POST | /api/deny | Record a rejected scope expansion |
| POST | /api/reset | Reset local project data |
| POST | /api/auth/login | Authenticate admin, set session cookie |
| POST | /api/auth/logout | Clear session |
| POST | /api/auth/change-password | Change password (requires session) |
| GET | /api/project | Current scan target root |
| POST | /api/project | Set scan target — git URL (cloned) or local path |
| GET | /api/project/ls | List subdirectories of a server path (session required) |
| GET | /api/project/token | Current Git token presence (session required) |
| POST | /api/project/token | Save GitHub/GitLab tokens for private cloning (session required) |
| GET | /api/badge | Repo Health Badge SVG (public, no auth). Types: `readiness`, `dod`, `tasks`, `shipped` |
| GET | /api/migration/discovery | Read-only Migration Advisor repository intelligence |
| POST | /api/migration/analyze | Run Migration Advisor decision analysis for the active workspace target |
| GET | /api/migration/analyze | Same analysis via query parameters (`targetTechnology`, `currentTechnology`, `targetCategory`, `analysisDepth`) |
| POST | /api/migration/export?format=json\|markdown | Export analysis as JSON or Markdown attachment (body: migration request) |
| GET | /api/migration/export?format=json\|markdown | Export analysis via query parameters |
| POST | /api/migration/benchmark | Queue the existing safe benchmark job only when body has `approve: true` |

## Authentication

FinishOps uses session-cookie auth. `POST /api/auth/login` issues an `httpOnly` session cookie; `POST /api/auth/logout` clears it; `POST /api/auth/change-password` rotates the password for the signed-in admin. All `/api/*` routes except `/api/auth/login`, `/api/auth/logout`, `/api/health`, and `/api/badge` require a valid session. The badge endpoint is intentionally public so its SVG can be embedded in any README.

## Migration Advisor

All `/api/migration/*` routes require a valid session and operate only on the active workspace target; a client-supplied repository root is never accepted. Analysis is read-only: it never edits files, installs dependencies, executes repository instructions or sends code externally. `POST /api/migration/benchmark` rejects missing approval with HTTP 400 and queues the existing safe benchmark job with HTTP 202 only for `{ "approve": true }`. `POST /api/migration/export?format=json|markdown` returns an attachment; an invalid format returns HTTP 400. See [docs/migration-advisor.md](../migration-advisor.md) for scoring weights, the source-backed compatibility table, request/response shapes and security boundaries.

## Errors

A blocked release returns HTTP 403 until all Definition of Done checks pass.

## Project availability and job limits

Routes that need the project directory return HTTP 409 `{ "code": "TARGET_UNAVAILABLE" }` when it is missing or no project is connected (dashboard reads stay empty for unconnected accounts). `POST /api/jobs` and `POST /api/audit` share a limit of 10 jobs per minute per user (HTTP 429 with `Retry-After`).

# Self-Hosting FinishOps

## Prerequisites

- Node.js 22 or newer
- PostgreSQL 16 or newer
- Git, for cloning projects by URL
- Optional platform CLIs (`gh`, `glab`, `bb`, `az`, `tea`) for git operations

## Local Installation

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env`.
3. Set `DATABASE_URL` and generate a strong `SESSION_SECRET`.
4. Apply the database schema with the idempotent migrations in filename order:
   `drizzle/0000_initial/migration.sql`, `0001_stripe_billing.sql`,
   `0002_session_version.sql`, `0003_per_user_workspace.sql`,
   `0004_user_profile_plan.sql` (for example `psql "$DATABASE_URL" -f <file>`
   for each file), or use `npx drizzle-kit push` on a fresh local database.
5. Create the first account with `npm run create-user <username> <password>`.
   `create-user` creates a Free account; Pro features need an active server-side
   Stripe subscription or a verified signed `FINISHOPS_LICENSE`. On a self-hosted
   install the instance-wide signed license also applies to signed-in users; a hosted
   deployment must not set a license, and there Pro comes only from Stripe.
6. Start the web server with `npm run dev` (or build and `npm run start`) and
   start the job worker with `npm run worker` in a second terminal using the
   same `.env` and database. Console audits (`POST /api/audit`), security
   reviews and benchmarks are queued and stay `pending` without the worker.

The application fails closed in production when `SESSION_SECRET` is missing or
weak. The same database stores projects, audit items, jobs, releases and
security reviews per user workspace.

## Docker

Build and run the production image with the included `Dockerfile`:

```bash
docker build -t finishops .
docker run --env-file .env -p 3000:3000 finishops
```

The image runs the Next.js build on port 3000 and declares a healthcheck
against `/api/health`. Stripe and git platform tokens are optional at startup;
features that need them return explicit errors until configured.

Before connecting the web container to a new database, apply the same SQL
migrations from `drizzle/` in filename order (`0000_initial` through
`0004_user_profile_plan`) and create the first user with
`docker run --rm --env-file .env finishops npm run create-user <username> <password>`.

**Background worker in Docker:** the image's default command only starts the
Next.js web server (`npx next start`). The worker is a separate long-running
process that polls the same PostgreSQL job queue and must share the same
`DATABASE_URL`/environment. Start it alongside the web container:

```bash
docker run -d --name finishops-worker --env-file .env finishops npm run worker
```

Without this worker, console audits, security reviews and benchmark jobs stay
`pending`.

## Environment Reference

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | Session cookie signing key |
| `FINISHOPS_LOCAL_ROOTS` | Optional allowlist for server-local folder selection |
| `FINISHOPS_LICENSE` | Optional signed self-host Pro license (Ed25519); instance-wide on self-host, including signed-in users; not for hosted deployments |
| `FINISHOPS_SHARE_GIT_TOKEN` | Set to `1` to let explicitly listed Pro user IDs use server `GITHUB_TOKEN`/`GITLAB_TOKEN` (off by default) |
| `FINISHOPS_SHARE_GIT_TOKEN_USERS` | Comma-separated numeric user IDs allowed to use the shared server git token when `FINISHOPS_SHARE_GIT_TOKEN=1` |
| `STRIPE_SECRET_KEY` | Stripe API access for Pro checkout and portal |
| `STRIPE_WEBHOOK_SECRET` | Signature verification for `/api/billing/webhook` |
| `STRIPE_PRICE_PRO_MONTHLY` | Stripe price id for the Pro monthly plan |
| `APP_URL` | Base URL for Stripe return URLs |
| `OLLAMA_MODEL` | Local Ollama security reviewer model name |
| `OLLAMA_BASE_URL` | Ollama API base URL (default `http://127.0.0.1:11434`) |
| `OLLAMA_NUM_CTX` | Optional Ollama context window |
| `OLLAMA_THINK` | Optional `true` / `false` thinking mode |
| `VERIFICATION_ENGINE_URL` | Optional Verification Engine base URL |
| `VERIFICATION_ENGINE_TOKEN` | Optional Verification Engine bearer token |
| `TEST_DATABASE_URL` | Optional `_test` database URL for Vitest integration tests |

## Hosted Deployment Requirements

For an internet-facing or multi-tenant hosted deployment, combine the controls enforced by
the application with the operator controls below. The application is safe to self-host on a
trusted network, but it is not a complete hardened multi-tenant SaaS gateway by itself.

| Area | Enforced by the application | Operator responsibility |
| --- | --- | --- |
| **SSRF / outbound network** | Repository URLs accept only `https://` or `git@host:path`; embedded userinfo, `file://`, `ext::`, `ssh://`, `http://`, leading `-` and control characters are rejected. Git child processes use `shell:false`, an allowlisted environment and safe Git config. | Add egress firewall/host allowlist and private-IP/link-local/metadata deny rules; do not allow arbitrary outbound network. Review repo URLs before allowing clones in a multi-tenant setup. |
| **Network isolation** | GitHub/GitLab tokens are passed only via an environment-supplied `extraheader`; secrets are redacted from logs/responses; benchmark runner uses a fixed script and allowlisted environment; workspaces are per user. | Run web, worker and PostgreSQL on isolated networks/containers; keep the database port private; do not co-locate untrusted workloads; terminate TLS at the proxy; restrict `FINISHOPS_LOCAL_ROOTS` or leave it empty. |
| **Upload limits** | `POST /api/project/upload` enforces 5,000 files / 250 MB total in its handler and rejects `.git`, traversal, symlink/junction paths. In practice Next.js's proxy body buffer defaults to 10 MiB per request (`experimental.proxyClientMaxBodySize`), so only the first 10 MiB reaches the handler; an upload above 10 MiB (including multipart overhead) currently fails with HTTP 400 `{"error":"File could not be loaded"}`. Only the Migration Advisor JSON endpoints enforce a 16 KiB body limit (`src/lib/migration/http.ts`); other JSON APIs have no generic application-level body-size limit. | Keep reverse-proxy body limits at or below 10 MiB (`client_max_body_size`), request timeouts and disk quotas; uploads are buffered by the proxy and again by `formData()`, so raising `experimental.proxyClientMaxBodySize` increases per-request memory use. |
| **Rate limiting** | In-process per-IP/user limits: login 20 req/min + 5 failures/5 min, register 20 req/min + 3/10 min per IP/user, password change 5/5 min, job/audit creation 10/min per user, token writes 20/min, Migration Advisor analyze 30/min and benchmark 5/10 min (see `src/lib/rate-limit.ts` and migration guard). | Use a single instance or move limits to Redis/edge for multi-replica deployments; configure the reverse proxy to overwrite `X-Forwarded-For` so IP buckets cannot be spoofed; add login/WAF rate limits at the edge. |
| **Security headers** | Session cookies are `httpOnly`, `SameSite=Lax`, `secure` in production; failed webhook/session checks fail closed; report HTML escapes user data; no `dangerouslySetInnerHTML`. | The app does not set CSP/HSTS/frame/referrer/permissions headers globally. Add at the reverse proxy: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` / `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy`; enforce HTTPS and secure cookie forwarding. |
| **Secrets & keys** | `SESSION_SECRET` fails closed in production when weak/missing; credential file/key permissions are `0600`; API keys come only from env; Stripe webhook signatures are verified on raw body; private license key is absent. | Store env secrets in a secret manager, rotate `FINISHOPS_SECRET_KEY`/`SESSION_SECRET` deliberately, back up `data/` securely, restrict DB privileges and enable database TLS/backups. |
| **Jobs & worker** | Audits, security reviews and benchmarks are queued in PostgreSQL and executed by a separate worker; unconnected accounts receive 409; targets are server-side per-user files. | Run at least one worker with the same env/DB, monitor queue depth/failures, isolate worker network/filesystem, bound repository size and scan concurrency. |

## Operations

Run `npm run test:coverage` in CI to produce `coverage/lcov.info`, which the
audit scanner reads for the coverage item. Back up PostgreSQL and the
`data/` directory together so user targets and project rows stay aligned. The
`.workspaces/` directory can be recreated from the connected repositories.

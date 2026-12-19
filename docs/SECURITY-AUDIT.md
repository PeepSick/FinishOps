# FinishOps OSS — Pre-Release Security Audit

**Date:** 15 December 2026  
**Source:** `23cf193` (FinishOps OSS v0.1.0) + working tree during the audit  
**Scope:** Private repo tokens, server file access, Git commands and the general API/session surface  
**Method:** Source-code review plus unit and route tests with real temporary directories/repositories. No live system, real network or real user data was used.

> This report is based on independent source verification, not on README claims.
> All high/medium findings were fixed and regression tests were added. Remaining risks are at the end of the report.

## Summary

| Severity | Finding | Status |
|---|---|---|
| Critical | Random server file execution through benchmark jobs + server secrets leaking into the child process | Fixed |
| High | Proxy forwarded a spoofed `x-finishops-user-id` header on public/page requests (identity spoofing) | Fixed |
| High | Upload allowed `.git` writes and escaping the root through symlink/junction paths | Fixed |
| High | Git hook/config execution (`core.hooksPath`, `fsmonitor`, `sshCommand`, `credential.helper`) | Fixed |
| High | Repo URL token was passed in argv and written to `.git/config` | Fixed |
| Medium | Token file permissions/atomic writes/key permissions and per-user cache | Fixed |
| Medium | No input validation or rate limit on the token-write endpoint | Fixed |
| Medium | Git commands accepted `-`-prefixed file/remote/branch and `..` paths | Fixed |
| Medium | Symlink file reads (leak into the review model) and finishers writing outside the root through a symlink | Fixed |
| Medium | Token, Authorization, URL userinfo, server path and stack-trace leaks in error/log responses | Fixed |
| Low | Extra session-token segments accepted, logout cookie flags, auth body type errors | Fixed |
| — | Report HTML XSS escaping and React output escaping | No issue found |

`npm audit --omit=dev`: **0 vulnerabilities** (production dependencies). Five moderate advisories remain in dev dependencies (`drizzle-kit`/`esbuild-kit` chain and `semver`, local tooling only).

## Findings and fixes

### 1. Critical — Random code execution and secret leakage through benchmark jobs

**Finding:** For `type: "benchmark"` in a `POST /api/jobs` body, `input.script` was executed directly with `path.join(process.cwd(), script)` (`npx tsx`). A signed-in user could upload a `.ts` file under `.workspaces/u<id>/...` as the script, execute code on the server, and because of `env: { ...process.env }`, read secrets such as `DATABASE_URL`, `SESSION_SECRET` and `FINISHOPS_SECRET_KEY`. The same path allowed a `scan` job `root` to scan an arbitrary server directory.

**Fix:**
- `src/app/api/jobs/route.ts:42-69` — client input is ignored completely for `scan` and `benchmark`; `security_review` accepts only a valid `mode` and string `reviewers`.
- `src/lib/jobs/handlers-benchmark.ts:13-29,39-46` — only the fixed regular file `bench/run.ts` runs; the child environment is the `safeGitEnv()` allowlist (no DB/session/encryption secrets).
- `src/lib/jobs/handlers-scan.ts:17-21` — the `root` input is removed; the session owner's `targetRoot()` is always scanned.
- `src/lib/git-safety.ts:80-100` — the safe environment allowlist is used for every child process.

**Regression:** `tests/security-audit-routes.test.ts` — benchmark `script` and scan `root` injection are ignored; `createJob` receives clean input.

### 2. High — Proxy `x-finishops-user-id` header spoofing

**Finding:** `src/proxy.ts` forwarded the client-supplied `x-finishops-user-id` header on public API endpoints (`/api/auth/*`, `/api/badge`, `/api/billing/webhook`, `/api/health`) and page requests without stripping it. Handlers trusted this header via `bindSessionWorkspace()` / `requireWorkspaceUserId()`, allowing an attacker to reach another user's workspace on public endpoints and page server components.

**Fix:** `src/proxy.ts:33-44,53,69,75,99` — `cleanRequestHeaders()` removes the client header on all request paths; only after signature + DB `session_version` verification is the authenticated user ID written. On DB failure the proxy returns 503 (fail-closed).

**Regression:** `tests/proxy-auth.test.ts` — header is stripped on public/page requests; verified sessions get the token user instead of a spoofed header; version mismatch returns 401 and DB failure returns 503.

### 3. High — Upload `.git` writes and symlink/junction escape

**Finding:** `src/lib/fs-safety.ts` only checked `..` syntactically; writing through an existing symlink/junction intermediate component could escape `base`. `.git/hooks/*` or `.git/config` could also be uploaded and later run malicious hooks/config on Git commands. Multi-file uploads skipped invalid paths silently and made partial writes; there was no body-size check before `req.formData()`.

**Fix:**
- `src/lib/fs-safety.ts:93-146` — reject `.`/`..`, control characters, `:`, trailing dot/space (Windows normalization), `.git`/`.git.`/`.git ` and device names such as `CON/NUL/COM1` in every segment; every existing intermediate component must not be a symlink (checked with `lstat`); reject a base that is a symlink or non-directory.
- `src/app/api/project/upload/route.ts:33-41,90-133` — Content-Length limit returns 413 before parsing; validate all paths before touching disk, reject the whole request with 400 on any invalid path; if base is a symlink, remove only the link (never recursively delete the target); verify the parent's `realpath` stays inside base after writing.
- `src/lib/fs-safety.ts:148-164` + `src/app/api/project/ls/route.ts:47-55` — directory listing returns only real subdirectories and hides symlinks/junctions.
- `tests/security-audit.test.ts` + `tests/security-audit-routes.test.ts` — `../`, symlink/junction, `.git`, Windows forms, no partial write for mixed invalid requests, Content-Length 413, `/ls` symlink hiding.

### 4. High — Git hook and config injection

**Finding:** `git commit`/`push`/`status`/`pull` calls used repository `.git/hooks/pre-commit`, `post-commit`, etc. and repo `.git/config` settings such as `core.hooksPath`, `core.fsmonitor`, `core.sshCommand` and `credential.helper`. An uploaded or cloned malicious repo could execute code on the server.

**Fix:**
- `src/lib/git-safety.ts:103-121` — `GIT_SAFETY_ARGS`: `-c core.hooksPath=` (no hooks), `core.fsmonitor=false`, `credential.helper=`, `core.sshCommand=ssh`, `submodule.recurse=false`, `protocol.ext.allow=never`, `protocol.file.allow=never`.
- `src/lib/platform.server.ts:163,270,289,310` — all Git invocations use the safety args + `--no-verify` and `safeGitEnv()`.
- `src/app/api/project/route.ts:87-96`, `src/lib/github.ts:51`, `src/lib/ship-doctor.ts:15`, `src/lib/forgotten.ts:120` — same safety args and clean environment.
- Upload blocks `.git` writes (item 3), so repo config cannot be supplied by a client.

**Regression:** `tests/security-audit.test.ts` — place `pre-commit`/`post-commit` hooks in a real repo, run `platform.server.commit()`, and verify no marker file is created.

### 5. High — Embedded URL token leaking into argv/.git/config

**Finding:** `/api/project` accepted `https://user:token@host/repo` and wrote it in plain text into `git clone` argv and `.git/config` via `git remote set-url origin <source>`. `platform.server` error messages and `/api/github` logs also printed raw Git stderr/errors.

**Fix:**
- `src/lib/git-safety.ts:143-203` — accept only HTTPS (no userinfo/password/token) and safe `git@host:path`; reject `file://`, `ext::`, `ssh://`, `http://`, leading `-`, `--upload-pack` and control characters.
- `src/app/api/project/route.ts:49-73,152-207` — validation, clean remote; token goes only through `buildGitEnv()` in an environment-backed `http.<host>.extraheader` header, never argv/config; `spawn` uses `shell:false`, a 120 s timeout and a 64 KB stderr limit; error messages are cleaned with `redactSecrets` and path scrubbing.
- `src/lib/git-safety.ts:205-241,243-266` — token only goes to the relevant GitHub/GitLab host; error/log redaction masks URL userinfo, `Authorization`, known token formats and known token values.
- `src/app/api/github/route.ts:128-131`, `src/lib/platform.server.ts:93-97`, `src/lib/jobs/handlers.ts:45-51` — logs/errors are redacted; job error responses contain no stack trace.

**Regression:** `tests/security-audit.test.ts` (`classifyRepoSource`, `buildGitEnv` stored token, `redactSecrets`), `tests/security-audit-routes.test.ts` (dangerous sources return 400, token never appears in responses).

### 6. Medium — Token file permissions, atomic writes and user isolation

**Finding:** `data/git-credentials.json(.u<id>)` was written with default permissions (umask-dependent, usually 0644) and directly; existing `secret.key` loose permissions were not tightened. Cache timestamps were global, so one user's read could keep another user's stale token for more than 5 seconds.

**Fix:**
- `src/lib/credentials.ts:82-89,404-430` — existing key files are also `chmod 0600`; credentials are written to a same-directory `0600` temp file and atomically renamed; temp is cleaned on error.
- `src/lib/credentials.ts:277-330` — cache is keyed per user as `{ creds, at }`; reads return a copy.
- Existing safe behaviour is preserved: AES-256-GCM, random IV, refusal to write with `CredentialsLockedError` on wrong key/corrupt file, and a single warning without the token on read.

**Regression:** `tests/security-audit.test.ts` — `0600` permissions (POSIX), no leftover atomic temp, user 1/2 file isolation, no token in error messages; `tests/credentials.test.ts` existing lock/data-loss tests.

### 7. Medium — Token write endpoint validation and rate limit

**Finding:** `POST /api/project/token` did not validate that body values were strings or check token format (`123` / `{...}` caused `.trim()` errors and 500); there was no per-user write limit. Tokens containing CRLF could enter extraheader/config values.

**Fix:** `src/app/api/project/token/route.ts:14-31,47-55,62-83` — per-user budget of 20 writes/min (429 + `Retry-After`), object-body check, string requirement, `[A-Za-z0-9._~+/=-]{1,4096}` token format; GET/POST return only booleans, never the token value.

**Regression:** `tests/security-audit-routes.test.ts` — valid token write, no token in GET/POST responses, rejection of CRLF/whitespace/object, 429 + `Retry-After` on the 21st request.

### 8. Medium — Git argument validation (file, remote, branch)

**Finding:** `platform.server` and `github.ts` accepted leading `-` and `..` in file paths (`git add --all` / `-A` / `../`); remote validation only blocked a leading `--`, allowing single-dash options such as `-f`; push did not validate `status.branch`.

**Fix:**
- `src/lib/platform.server.ts:47-90,261,270,283-310` — `validatePathspec` (reject leading `-`, absolute paths, `..` segments, control characters), `validateRemote` / `validateBranch` with safe-name regex, `--` pathspec separator, `--no-verify`; derived branch is validated too.
- `src/lib/github.ts:142-174` (file path) and `push` validation.

**Regression:** `tests/security-audit.test.ts` — `--all`, `-A`, `../outside.txt`, `-f`, `ext::sh` and `--delete` are rejected; normal commit still works.

### 9. Medium — Symlink read/write escape

**Finding:**
- The `src/lib/security/index.ts` file collection loop read everything except `entry.isDirectory()` (including symlinks) with `fs.stat`/`readFile`, so a repo symlink `leak.ts -> /etc/...` could send target content to the review model.
- `src/lib/unwired-detector.ts` walkers listed symlink files.
- `src/lib/finishers.ts` wrote fixed relative paths (`README.md`, `docs/api/README.md`, `bench/run.ts`, ...) with `path.join(targetRoot(), ...)`; if the repo had a `docs -> /outside` symlink, writes could escape the root.

**Fix:**
- `src/lib/security/index.ts:418-433` — read only regular `entry.isFile()` files.
- `src/lib/unwired-detector.ts:87-96,375-385` — walkers accept only `e.isFile()`.
- `src/lib/fs-safety.ts:167-218` — `safePathInsideRoot(root, rel)`: reject symlinks in existing intermediate components and ensure the real path stays inside the root; `src/lib/finishers.ts:10-17` uses this resolver for every write path.

**Regression:** `tests/security-audit.test.ts` — symlink files are not read/listed by `collectSourceFiles` and `walkCodeFiles`; a repo with a `docs -> outside` symlink causes finishers to refuse writing and no outside file is created.

### 10. Medium — Error/log leaks and stack traces

**Finding:** `platform.server` logged raw errors, `/api/github` catch printed raw errors, job error logs included `err.stack`, and project clone errors could return Git stderr and an absolute working path.

**Fix:** `git-safety.ts` `redactSecrets` + `project/route.ts:101,152-160` path scrubbing + `platform.server.ts:93-97` + `github/route.ts:128-131` + `jobs/handlers.ts:45-51` (redacted message only, no stack).

**Regression:** `tests/security-audit.test.ts` — token, Authorization Basic, URL userinfo and custom token are masked; `tests/security-audit-routes.test.ts` — no token in 400 responses.

### 11. Low — Session/logout and auth body validation

- `src/lib/session.ts:164-168` — token must be exactly `payload.signature` (two parts); extra dots/parts are rejected.
- `src/app/api/auth/logout/route.ts:4-8` — same `httpOnly/sameSite/secure/path` flags as `SESSION_COOKIE_OPTIONS` plus `Cache-Control: no-store`.
- `src/app/api/auth/login/route.ts:27-42`, `register/route.ts:34-56`, `change-password/route.ts:33-55` — body must be an object and fields must be strings; numeric/object bodies return 400 instead of 500.
- Rate limits (login/register/password change) exist and are tested (`tests/rate-limit.test.ts`, `tests/session.test.ts`).

**Regression:** `tests/security-audit.test.ts` — extra token segments are rejected, logout `Cache-Control: no-store` and clearing cookie flags.

## Verification

```bash
npx tsc --noEmit
npx vitest run
npx eslint .
npm audit --omit=dev --json
```

- **TypeScript:** clean (final v1.1.0 candidate: `npx tsc --noEmit` 0 errors).
- **Vitest:** on the final candidate with `TEST_DATABASE_URL`: **55 test files / 862 tests / 0 skipped**; without `TEST_DATABASE_URL`, 50 files passed and 5 DB/Verification files were skipped (853 tests passed, 12 skipped entries). Details: `docs/RELEASE-READINESS.md`.
- **ESLint:** `npx eslint .` 0 errors, 4 existing warnings (`Console.tsx`, `Intro.tsx`).
- **Production dependencies:** `npm audit --omit=dev` 0 vulnerabilities. Dev dependencies have 5 moderate advisories (`drizzle-kit`/`esbuild-kit` chain and `semver`, not in production).
- **Hosted deployment note:** code-enforced controls and operator responsibilities for SSRF/egress, network isolation, upload limits, rate limits and security headers are detailed in `docs/guides/self-hosting.md` (Hosted Deployment Requirements) and `docs/RELEASE-READINESS.md`.
- **XSS:** `renderReportHtml` / `escapeHtml` escape all user/DB fields; React has no `dangerouslySetInnerHTML`. Existing `tests/report.test.ts` and `tests/edge-cases.test.ts` coverage is preserved.

## Remaining Risks and Operational Notes

| Risk | Description / recommendation |
|---|---|
| `X-Forwarded-For` trust | The rate-limit IP bucket can be bypassed with a forged header if the reverse proxy does not overwrite it from the client. Overwrite it at Nginx/Cloudflare; add a trusted-proxy config if possible. |
| In-memory rate limits | Multi-instance/PM2 deployments multiply limits by instance count and reset on restart. Move to Redis for horizontal scaling. |
| Outbound network (SSRF) | External HTTPS/SSH hosts are allowed as repo addresses; use an egress firewall / host allowlist to block internal services. |
| Upload memory use | `Content-Length` returns early 413, but a headerless/chunked body can be buffered by `req.formData()` up to the platform request limit. Set `client_max_body_size` at the proxy and consider streaming multipart parsing. |
| Private repo push authentication | Clone/pull tokens use an environment-backed `extraheader` safely. `/api/github` push relies on SSH/agent or server Git config because `credential.helper=` is disabled for safety; for HTTPS push pass the token through `buildGitEnv(remoteUrl)`. |
| `FINISHOPS_LOCAL_ROOTS` | Off by default; when enabled, read/write under allowed roots is intentional. Keep roots narrow and do not include `.workspaces` or the data directory. |
| Key rotation | Changing `FINISHOPS_SECRET_KEY` / `secret.key` makes the existing encrypted file "locked" and writes are safely refused. Rotate by reading with the old key and re-encrypting, or back up the file and re-enter credentials; env changes require a process restart. |
| CSP | Report HTML is escaped, but responses have no Content-Security-Policy header; add one via reverse proxy/Next headers for defence in depth. |

## Migration Advisor Audit (pre-release)

Scope: `src/lib/migration/*`, `src/app/api/migration/*`, related UI. Tests: `tests/migration-security.test.ts`.

| # | Severity | Finding | Location | Fix | Test |
|---|---|---|---|---|---|
| M1 | Critical | `analyze` and `export` set the workspace context inside a helper async function; because `enterWith` did not propagate to the caller, the analysis used the shared/legacy target or server directory instead of the session owner's target. Existing tests mocked the context and missed it. | `api/migration/analyze/route.ts`, `export/route.ts` | `enterWorkspace` in the handler body | real workspace user isolation |
| M2 | High | `analyze`/`discovery` responses returned secrets from `package.json` scripts and version text without masking; quoted/JSON `password`, `--token x`, JWT and PEM forms also leaked into exports. | `lib/migration/intelligence.ts` (return), `redact.ts` | `redactDeep` over all repo output, expanded rules | secret scan on every endpoint |
| M3 | Medium | An unconnected user got the server's own directory analysed. | `lib/migration/guard.ts` | 409 | unconnected user |
| M4 | Medium | No rate limit on expensive scan and benchmark queues. | `guard.ts` | per-user 30/min analysis, 5/10 min benchmark | 429 tests |
| M5 | Low | Intermediate directory junction check was missing in defence in depth (the browser already does not follow symlinks). | `intelligence.ts` `safeReadText` | `safePathInsideRoot` | junction test |
| M6 | Low | No POST body size limit or required JSON type. | `lib/migration/http.ts` | 16 KB, `application/json` required | body tests |
| M7 | Low | Responses/reports contained the server's absolute path; repository-sourced HTML/line injection into Markdown was possible. | `intelligence.ts`, `export.ts` | folder name only; neutralize `<` and newlines | path-leak check |

Verified boundaries: client-supplied `root` is not accepted; benchmark goes to the existing job only with `approve === true` and **empty input** (fixed `bench/run.ts`, clean environment), with no arbitrary command path; the module writes no files, installs no dependencies and sends no code externally; repository instructions are treated as data.

Remaining risks: masking is pattern-based (unknown secret formats can slip through); scanning is synchronous in a child process and blocks the event loop, with unbounded file count; rate counters are in-memory; benchmark measures FinishOps itself, not the connected repo.

### Additional hardening (pre-release)

| Severity | Finding | Fix | Test |
|---|---|---|---|
| High | When the project directory was deleted/missing or an account had no project connected, `targetRoot()` fell back to the server's own directory; read/write operations (finish, release, git) could run there. | `TargetUnavailableError`, `guardTarget` (409) on endpoints. `process.cwd()` only for unauthenticated self-host with no selection. | `tests/target-hardening.test.ts` |
| Medium | If the directory temporarily disappeared, `ensureProject` thought identity changed and could delete project records. | Resolve root outside `try`; throw before deleting. | same |
| Medium | `POST /api/jobs` had no rate limit. | Per-user 10/min shared with `/api/audit`. | same |

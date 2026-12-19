# Troubleshooting FinishOps

## Server Will Not Start

Check `SESSION_SECRET` first. Production mode rejects a missing, short or
repeated-character secret with a startup error. Confirm `DATABASE_URL` points
to a running PostgreSQL instance and that the migrations under `drizzle/` have
been applied in order. If port 3000 is busy, set `PORT` to another value.

## Scan Finds No Files or Shows Disconnected

Open the Project Source panel and verify the active target. The scanner skips
`.git`, `.next`, `.workspaces`, `node_modules`, `dist`, `build` and `.turbo`,
so a repository containing only ignored directories intentionally scans as
empty. For server-local folders, ensure the chosen path is inside
`FINISHOPS_LOCAL_ROOTS` and that the server process can read it. Per-user
targets are stored under `data/targets/<userId>.json`; a missing project row
is created on the next audit when the target is connected.

## Release Is Blocked

The Definition of Done panel lists the exact failing item. Common causes:

- Documentation items below 80 because required concepts are missing; the
  audit detail names the missing sections.
- `unwired-code` blocked by `mock-high`, `unwired-modules` or `orphan-routes`.
  Fix swallowed errors, unused exports or client fetches to missing routes.
- `skill-trust` below 80 due to critical or high contract violations.
- `security-review` has not completed, or an unresolved critical finding is
  still present. Medium and low advisory notes do not block the release by
  themselves.

The PDF report in the Project Source panel captures the same state for review.

## Security Panel Cannot Load

When `/api/security` fails, the Security panel shows a dismissible-style error
banner with a **Retry** button and logs the underlying failure in the browser
console and server logs. Check that the server is running and that the session
cookie is still valid, then press Retry. A failed review start shows the error
above the panel instead of silently leaving the button idle.

## Verification Returns 500

`POST /api/security/verify` returns an explicit 500 with an error message when
the connected project root or one of its TypeScript source files cannot be
read. Check the target path permissions and the server log. Verification does
not fall back to an empty source context.

## Coverage or Benchmark Missing

Run `npm run test:coverage` from the repository root; the scanner reads
`coverage/lcov.info` even though `coverage/` is listed in `.gitignore`, because
the audit operates on the live filesystem. For the benchmark item, run
`npx tsx bench/run.ts` and keep both `bench/run.ts` and `bench/report.md` in the
repository. The benchmark job uses the same script and reports its output in
the job log.

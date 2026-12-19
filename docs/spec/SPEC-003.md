# SPEC-003: Background Jobs and Benchmark Execution

- Version: 1.0
- Status: Implemented
- Sources: `src/app/api/jobs/route.ts`, `src/app/api/jobs/[id]/route.ts`,
  `src/lib/jobs/handlers-benchmark.ts`

## Purpose

Long-running work such as repository scans, security reviews and benchmarks is
queued as a job row and executed by the worker. This document describes the
HTTP surface and the benchmark handler contract.

## Job API

- `GET /api/jobs` returns up to 50 recent jobs for the authenticated user.
- `POST /api/jobs` accepts `{ "type": "scan" | "security_review" | "benchmark",
  "input": { ... } }` and responds `202` with `{ id, status: "pending" }`.
  Missing or unknown types return `400`.
- `GET /api/jobs/:id` returns the job row or `404` when the job does not belong
  to the caller's workspace. Non-numeric ids return `400`.

A job row tracks status, logs, retry counters, timestamps, input and output.
Only the job owner's workspace is used when handlers read project files.

## Benchmark Handler

The `benchmark` handler runs `bench/run.ts` by default, or a script path
provided in `input.script`, through `npx tsx` with a 120-second timeout. It
collects stdout, stderr, elapsed milliseconds and the optional report path
`bench/report.md`.

The script prints a JSON summary to stdout. `bench/run.ts` measures a real
repository scan with the same scanner used by the audit route and reports:

- `scanMs`: elapsed scan time in milliseconds.
- `fileCount`: number of present files found by the scanner.
- `findings`: number of audit findings returned.
- `healthcheckMs`: optional health endpoint latency when a benchmark URL is
  configured, otherwise omitted.

## Error Handling

A missing script or failed benchmark execution is recorded on the job rather
than crashing the worker. Outputs are truncated in job logs while the full
report stays in `bench/report.md`. The benchmark files are also checked by the
audit as the `benchmark-report` release item.

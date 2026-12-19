# FinishOps Scanner Benchmark

## Method

Measured from the repository root with:

```bash
npx tsx bench/run.ts
```

The script calls `scanRepository(process.cwd())`, the same scanner path used
by `POST /api/audit`, and times the full scan with `performance.now()`. The
measurement includes repository walking, file reads, documentation scoring,
unwired detection and the mock-detector subprocess.

## Result

| Metric | Value |
| --- | --- |
| Date | 2026-12-15 |
| Node.js | v24.15.0 |
| Scan time | 539.39 ms |
| Present files scanned | 377 |
| Audit findings | 33 |
| `mock-high` completeness | 100 |

The run completed without a mock-detector error and with zero high-severity
mock findings. Timings vary with disk cache, CPU load and file count; rerun
the command locally before comparing changes.

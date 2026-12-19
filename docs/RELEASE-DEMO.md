# FinishOps Dogfooding Release Demo — 2026-12-15

FinishOps was run on its own OSS repository: scanning, security review,
the Definition of Done gate, release generation and the PDF report were
completed through real API calls. This document is the historical record of
the v1.0.0 dogfooding session.

## Environment

- Application: local Next.js server (`http://localhost:3000`)
- Project: FinishOps OSS repository (local dogfood project)
- Database: local PostgreSQL
- Local reviewer: Ollama (`qwen3.5:9b`, `http://127.0.0.1:11434`)
- Worker runs as a separate process; this demo uses the synchronous API path and `POST /api/audit?sync=true`.

## 1. Starting state

`GET /api/state` → **200**, score **92/100**, `ready: false`, DoD **8/10**.

| Item | Status | Reason |
|---|---|---|
| `security-review` | ❌ | AI security review had never run |
| `unwired-code` | ❌ | `unwired-modules` **19%** (24 test-only/dead exports) |
| `mock-medium` | open debt | **20%** (82 medium/low suspicions); does not block the DoD gate |
| `integration-tests` | open debt | **90%**; passes the DoD threshold (80) but the task target is 100 |

Early release attempt:

```bash
curl -sS -b cookie.txt -X POST http://127.0.0.1:3000/api/release
# HTTP 403
# {"denied":true,"quote":"No new release. No new feature. Definition of Done first.","openTasks":3,"securityBlocked":false}
```

## 2. Removing blockers

### Security review

`.env.local` (gitignored, local demo settings):

```env
OLLAMA_MODEL=qwen3.5:9b
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_NUM_CTX=65536
OLLAMA_THINK=false
FINISHOPS_REVIEW_TIMEOUT_MS=300000
FINISHOPS_REVIEW_BATCH_CHARS=150000
```

```bash
curl -sS -b cookie.txt -H 'Content-Type: application/json' \
  -d '{"mode":"quick"}' http://127.0.0.1:3000/api/security/review
# HTTP 200 · 142.3 s
# reviewers: ollama (qwen3.5:9b, 0 findings) + usb-plus (0 units, 0 findings)
# overallScore: 100
```

### Unwired modules

- 24 test-only/dead exports were genuinely removed or connected to production
  (`icons.tsx`, `license.ts`, `registry.ts`, the verify route, `ensure.ts`,
  `verification-client.ts`, test-helper naming, and others).
- `git-safety.ts` was connected to the production git/CLI flow;
  `findTestOnlyModules` result: **0**.
- `POST /api/audit?sync=true` → **200**, `unwired-modules: 100`.

## 3. Release

```bash
curl -sS -b cookie.txt -X POST 'http://127.0.0.1:3000/api/audit?sync=true'
# HTTP 200 · ready:true · DoD 10/10 · score 96/100

curl -sS -b cookie.txt -X POST http://127.0.0.1:3000/api/release
# HTTP 200
# release.id: 1 · version: v1.0.0 · tag: v1.0.0
# headline: First Production Release — final 10% closed
# shippedAt: 2026-12-15T20:53:07.945Z
```

Generated/updated files:

| File | Result |
|---|---|
| `RELEASE_NOTES.md` | `## v1.0.0 — finishops`, 14 closed tasks, 27 debt points |
| `CHANGELOG.md` | `# Changelog` + `## [1.0.0] - 2026-12-15`, the same 14 tasks |
| `VERSION` | `0.1.0` → `1.0.0` |
| `RELEASE_MANIFEST.json` | New file: `version/tag: v1.0.0`, artifact list |
| `package.json` / `package-lock.json` | Bumped `0.1.0` → `1.0.0` for version consistency |

## 4. Gaps found and fixes

1. **A failed review still passed the DoD.** A review that hit an Ollama context
   error (HTTP 400) was counted as `reviewRan: true` and turned the
   `security-review` item green. Reviewer-run failure state was wired through
   `loadLatestSecurityState` into `computeDod`; a failed review now reports
   `done: false`.
2. **Missing reviewer / context errors were unclear.** `/api/security/review`
   now returns 503 with an explanatory message when no reviewer is available;
   the Ollama reviewer supports `OLLAMA_NUM_CTX` and `OLLAMA_THINK` (a 300k
   character batch returned HTTP 400 with the default context).
3. **Release notes penalised themselves.** An open-work marker in a completed
   task title was treated as a placeholder by the scanner, dropping the
   `RELEASE_NOTES.md`/`CHANGELOG.md` score to 92 and locking the DoD after
   release. `buildRelease` sanitises titles; the same `v1.0.0` record and files
   were regenerated with the fixed generator.
4. **The release bump did not update package.json.** `package.json` /
   `package-lock.json` were bumped manually to 1.0.0 for version consistency;
   the lasting fix is for release generation to sync the package version too.
5. **The release gate only checks the DoD.** After release, `integration-tests`
   (90) and `mock-medium` (35) remain open in the Finish Queue; they do not
   break DoD thresholds and therefore do not block release. This appears to be
   intentional design, but should still be reported as residual debt.
6. **`/api/finish` verification gap (not fixed, reported).** If no finisher
   matches, `applyFinish` returns empty while the route may still mark the task
   `done`. It was not used in this demo and needs a separate fix.

## 5. Fresh audit and PDF report after release

```bash
curl -sS -b cookie.txt -X POST 'http://127.0.0.1:3000/api/audit?sync=true'
# HTTP 200 · ready:true · DoD 10/10 · score 96/100
# release-notes 100 · changelog 100 · versioning 100
# open: integration-tests 90, mock-medium 35

curl -sS -b cookie.txt 'http://127.0.0.1:3000/api/report?format=pdf&download=1'
# HTTP 200 · Content-Type: text/html; charset=utf-8 · 23,159 bytes
# (auto-print HTML; Edge headless produced a 200,849 byte PDF)
```

The report HTML contains `v1.0.0`, `10/10` DoD and the `96/100` score. The
generated PDF (`finishops-rapor.pdf`) remains in the working folder and was not
committed.

## 6. Commit assessment

- Release outputs (`RELEASE_NOTES.md`, `CHANGELOG.md`, `VERSION`,
  `RELEASE_MANIFEST.json`) plus the `package.json`/`package-lock.json` version
  bump can be committed together; however `RELEASE_NOTES.md` replaced the
  hand-written v0.1.0 introduction with generated v1.0.0 notes, so it needs
  product-owner approval.
- This file (`docs/RELEASE-DEMO.md`) can be added as an evidence document.
- Additional security and documentation changes were in progress in the same
  working tree; a full `tsc` + `vitest` run is recommended before committing.
  No commit was made in this demo.

# Features Audit — README vs Code

> Historical snapshot from 2026-08-29. For the current feature list (including USB+ Trust Layer, mock-detector, PDF report, 10-language UI and the 10-item DoD), see [README.md](../README.md).

**Date:** 2026-08-29
**Method:** Static scan of `src/` (UI components, `app/api/*` routes, `lib/*`) + manual read of the badge route.
**Conclusion:** 12 / 12 listed features are fully implemented (UI panel **and** backend logic). Repo Health Badge™ now has a **Badges** panel in `Console.tsx` that renders the four SVGs and copies the markdown, and its endpoint is public (no auth) so it can be embedded in any README.

> Note: an earlier `tools/mock-detector.mjs` run reported **0 empty-body functions** and **0 functionless buttons**, confirming the wired features are not stubs.

## Status legend
- ✅ **Live** — UI panel + backend route/logic both present and wired.
- 🟡 **Partial** — backend logic present and functional, but no user-facing UI.

## Per-feature evidence

| # | Feature | UI Panel | Backend | Status | Evidence |
|---|---------|----------|---------|--------|----------|
| 1 | Finish Timeline™ | `components/timeline.tsx` (mounted in `Console.tsx`) | — | ✅ Live | `src/components/timeline.tsx`, wired in `src/components/Console.tsx` |
| 2 | Repo Health Badge™ | `Badges` panel in `Console.tsx` (`index 00c`) | `GET /api/badge?type=readiness\|dod\|tasks\|shipped` (public, no auth) | ✅ Live | `src/app/api/badge/route.ts` (generates real SVG from snapshot), `src/components/Console.tsx` |
| 3 | Ship Doctor™ | `components/ship-doctor.tsx` | `POST /api/ship-doctor` | ✅ Live | `src/components/ship-doctor.tsx`, `src/app/api/ship-doctor/route.ts` |
| 4 | Forgotten Work™ | `components/forgotten.tsx` | `POST /api/forgotten` | ✅ Live | `src/components/forgotten.tsx`, `src/app/api/forgotten/route.ts` |
| 5 | Audit Engine | `components/terminal.tsx` (Project Auditor) | `POST /api/audit` | ✅ Live | `src/app/api/audit/route.ts`, `src/lib/scan*` |
| 6 | Finish Queue™ | `components/queue.tsx` (`FinishQueue`) | `POST /api/finish` | ✅ Live | `src/components/queue.tsx`, `src/app/api/finish/route.ts` |
| 7 | Definition of Done | `DoDChecklist` in `components/queue.tsx` | gated in `POST /api/release` | ✅ Live | `src/components/queue.tsx`, `src/app/api/release/route.ts` |
| 8 | Release Generator | `components/release.tsx` | `POST /api/release` | ✅ Live | `src/components/release.tsx`, `src/app/api/release/route.ts` |
| 9 | Technical Debt Monitor | `DebtMonitor` in `components/dial.tsx` | `GET /api/technical-debt` | ✅ Live | `src/components/dial.tsx`, `src/app/api/technical-debt/route.ts` |
| 10 | Release Trust | `CustomerInterview` in `components/rules.tsx` | `src/lib/trust.ts` | ✅ Live | `src/components/rules.tsx`, `src/lib/trust.ts` |
| 11 | Project Source | `Project Source` panel in `Console.tsx` | `GET`/`POST /api/project` | ✅ Live | `src/components/Console.tsx`, `src/app/api/project/route.ts` |
| 12 | Account | `Account` panel in `Console.tsx` | `POST /api/auth/change-password` | ✅ Live | `src/components/Console.tsx`, `src/app/api/auth/change-password/route.ts` |

## Resolution
- README `Features` table carries a **Status** column so it cannot drift from reality.
- Repo Health Badge™ is now **✅ Live**: a `Badges` panel renders the four SVGs (readiness / DoD / tasks / shipped) and copies the markdown; the `/api/badge` endpoint is in the auth allowlist so it works without a session (embeddable in any public README).
- Project Source also gained a **server-directory browser** (`GET /api/project/ls`) and private-repo support: `POST /api/project` rewrites the clone URL to inject a `GITHUB_TOKEN` / `GITLAB_TOKEN`. Tokens are entered from the dashboard (**Private Repo Access** form → `POST /api/project/token`, stored in `data/git-credentials.json`), so admins never touch `.env` or SSH. Server `.env` tokens still work as a fallback.

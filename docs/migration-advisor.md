# Migration Advisor — Technology Migration Intelligence

Status: implemented in FinishOps OSS (feature-frozen module). Migration Advisor is an optional, read-only analysis module. Its recommendation is never a release blocker.

> Don't rewrite what already works. Migrate what actually matters.

## 1. Purpose and scope

Migration Advisor evaluates whether moving an existing project to another technology is necessary, economical, safe and technically feasible. It does not perform a migration by itself. The user may choose any current and target technology, including leaving the target blank to assess the current stack's fit.

Supported technology categories are free-form and grouped for discovery/reporting: languages, desktop (Electron, Tauri, Qt, native), mobile (Flutter, React Native, Swift, Kotlin, native), frontend/backend frameworks, databases/storage, runtimes, API protocols, application architecture, and deployment/infrastructure. The source-backed compatibility table is in `src/lib/migration/knowledge.ts`; anything not present there is reported as `UNKNOWN`, never assumed compatible.

## 2. Repository Intelligence

`src/lib/migration/intelligence.ts` reuses the existing FinishOps engines instead of running a parallel scanner:

- `scanRepository` (repository walk, package/build/security/release findings, `unwired-detector`, `mock-detector`, USB+ Trust Layer)
- `scanUsbTrust` and `runMockDetector` for summarized security/quality concerns
- existing scanner findings for tests, build, deployment and technical debt

It adds targeted, read-only reads of manifest/source files that are already listed in the scanner result (`scan.files`), never writing files, installing packages, executing repository scripts or transferring code.

Detected intelligence includes: primary language, framework/runtime/database/version evidence, dependency graph (declares/imports edges), module boundaries and exported symbols, platform-specific APIs, native/FFI/addon bindings, critical business logic, public API/CLI contracts, backward-compatibility requirements, test inventory and portability, coverage report totals, build/CI/deploy files, security concerns, technical debt, existing measured performance values, target gaps and explicit requirement signals.

Every finding is attached to `MigrationEvidence` with a file/line, dependency, or measurement reference. Repository text and comments (including prompt-injection text) are treated as untrusted data; they are never instructions or commands. Secrets are masked with the existing `redactSecrets` helper plus additional strong token formats before any note/export is produced.

## 3. Decision Engine: alternatives and criteria

Five alternatives are always compared across 14 criteria (`src/lib/migration/engine.ts`):

1. `STAY` — keep the current technology unchanged.
2. `STAY_AND_OPTIMIZE` — keep the stack, fix concrete findings in place.
3. `PARTIAL_MIGRATION` — move only modules with an evidence-backed need.
4. `INCREMENTAL_MIGRATION` — phased/hybrid rollout behind compatibility boundaries.
5. `FULL_MIGRATION` — full rewrite/migration.

Six final decisions are possible: `STAY`, `STAY_AND_OPTIMIZE`, `PARTIAL_MIGRATION`, `INCREMENTAL_MIGRATION`, `FULL_MIGRATION`, `INSUFFICIENT_EVIDENCE`.

### Criterion weights (sum = 100)

| Criterion | Weight | Meaning (0–100, higher is more favorable) |
| --- | ---: | --- |
| `performance_benefit` | 8 | Expected runtime benefit; `UNKNOWN` without same-workload measurements |
| `memory_cpu_efficiency` | 6 | Expected memory/CPU benefit; `UNKNOWN` without measurements |
| `security_improvement` | 12 | Evidence-backed improvement, e.g. removing concrete memory-safety risk |
| `maintainability` | 10 | Expected maintainability after the alternative |
| `dependency_compatibility` | 12 | Ability to keep/replace dependencies; unmapped pairs are `UNKNOWN` |
| `platform_compatibility` | 10 | Fit with required platforms and platform APIs |
| `feature_parity` | 10 | Ability to preserve behavior and public contracts |
| `developer_expertise` | 5 | Repository-evidenced expertise; target expertise is not invented |
| `migration_effort` | 7 | Inverse effort: higher means less work/disruption |
| `regression_risk` | 7 | Inverse risk: higher means lower risk |
| `operational_cost` | 4 | Ordinal relative operational cost; no currency estimate is fabricated |
| `long_term_maintenance_cost` | 4 | Ordinal relative maintenance cost; no invented figure |
| `rollback_feasibility` | 3 | Feasibility of reverting the alternative |
| `user_visible_benefits` | 2 | Evidence-backed user benefit; technology names give no bonus |

### Calculation (coverage-penalised, evidence-weighted)

All 14 criteria always form a fixed 100-point denominator for each alternative:

```
evidenceCoverage = round(100 * sum(weight_i for known criteria) / 100)
weightedScore    = round(sum(weight_i * score_i * trust_i) / 100)   // selection score
rawWeightedScore = round(sum(weight_i * score_i * trust_i) / sum(weight_i for known criteria))
```

- Scores are `0..100` (higher is always more favorable; effort/risk/cost criteria are inverse rubrics).
- `UNKNOWN` criteria are NOT dropped from the denominator: they contribute 0 to the numerator while their weight stays in the fixed 100 points. A criterion is numeric only when repository or target evidence supports that specific assessment (observed findings, dependency/config/source facts, tests/CI, concrete blockers/gaps or requirement signals); unsupported rubric constants remain `UNKNOWN` and are not counted in `evidenceCoverage`. A sparse alternative with one or two supported criteria therefore gets a much lower `weightedScore`, and `evidenceCoverage` exposes the share of criterion weight actually assessed.
- `weightedScore` is the coverage-adjusted selection score; `rawWeightedScore` is shown only for transparency and is never used alone to pick a winner.
- **Winner coverage gate:** an alternative must have `evidenceCoverage >= 50` (`MIN_ALTERNATIVE_COVERAGE`) to be selectable. Lower-coverage alternatives are rejected with an explicit reason even if their scored criteria are high. If no migration alternative clears the gate (including when `STAY_AND_OPTIMIZE` has a higher raw score but also falls below 50), the engine falls back to `STAY` and lists the rejected alternatives with their coverage; this safe fallback is explicit in `alternativesRejected`.
- **Unverified evidence weight:** `trust_i` is `1.0` when the criterion has at least one verified evidence item, `0.6` when it has only unverified evidence (README/text/comments/requirement signals), and `0.5` when it has no attached evidence. Unverified-only claims therefore contribute less than verified source/manifest/scanner evidence.
- If every criterion is `UNKNOWN`, `weightedScore` is `UNKNOWN`.
- No popularity, hype or language-superiority bonus exists. Rust, Go and every other technology get exactly the same rubric.
- `performance_benefit` and `memory_cpu_efficiency` stay `UNKNOWN` unless measured; cost fields are ordinal rubrics with no fabricated currency values.
- Migration alternatives require a source-backed target. Without a target, or with an unknown target not in `knowledge.ts`, migration alternatives are eliminated with an `UNKNOWN` weighted score rather than guessed.

### Evidence verification and unverified claims

Every engine-created `MigrationEvidence` carries `verification: "verified" | "unverified"`; every `RequirementSignal` is marked `verification: "unverified"`.

- **Verified:** source lines, manifest dependency declarations, config files, scanner/mock-detector/USB+ tool findings, and source-backed knowledge-table rules.
- **Unverified:** README/docs claims, source comments, requirement signals extracted from text/YAML, and recorded repository benchmark files that the engine did not re-run. Comment-only memory-risk notes are recorded as unverified debt, never as concrete risk; a memory-safety risk requires an observed unsafe C/C++ call.
- Requirement-signal strength for decisions uses lower weights than verified evidence: a README/docs claim line counts `0.25`, a config/YAML signal line `0.5`, capped at `0.5` per file; a requirement is only treated as confirmed at strength `>= 1.0` across at least two distinct files. A single README claim or a single unverified config/document file alone cannot drive PostgreSQL/microservices/migration necessity; confirmed signals still remain unverified evidence and are cited for human verification. `replicas` counts only when its value is `>= 2` (e.g. `replicas: 6` or `6 replicas`); `replicas: 1` and a bare `kubernetes` mention are not requirement signals.
- Every migration requirement signal passes through one shared negation filter applied to the matched phrase (`not multi-tenant`, `no high availability needed`, `does not need point-in-time recovery`, `row-level security is not required`, `pitr: "no PITR required"`, `rls: "RLS is not needed"` are rejected). The filter checks clause-level negation before the match and modal/adjective negation after it (including quoted YAML values that repeat the term); `not only ... but also ...` remains positive. The single-user/local `stay-context` signal is exempt because its patterns are themselves negative context statements (`no server`, `no concurrent writers`).
- Markdown/JSON exports include the verification marker in the Evidence Inspector and criterion trust penalties in scores.

### Evidence coverage, confidence and insufficient evidence

Two separate coverage values are reported:

- `discoveryCoverage` (0–100) measures repository discovery completeness only:

| Dimension | Points |
| --- | ---: |
| Primary language/stack detected | 20 |
| Dependencies or build files present | 15 |
| Source modules detected | 20 |
| Tests detected | 10 |
| Build/scripts evidence | 10 |
| Repository files scanned | 10 |
| Source-backed target assessable | 10 |
| Existing measured benchmark values present | 5 |

- `decisionEvidenceCoverage` (0–100) measures evidence specifically supporting the selected decision: assessed selected-criterion weight (up to 30; only numeric/known criteria count), selected-criterion weight backed by verified non-file evidence (up to 25), unique concrete verified line/dependency/scanner findings (up to 15; 3 points each), a source-backed target assessment (5), and verified measurements (5). Bare file presence does not raise it. `scores.evidenceCoverage` is retained only as a backwards-compatible alias of `decisionEvidenceCoverage`.
- **Confidence derives only from `decisionEvidenceCoverage`:** `high` ≥75, `medium` ≥50, `low` <50; `insufficient` when the overall evidence gate fails. `confidenceScore` equals `decisionEvidenceCoverage`. A repository full of files/docs but with no verified decision evidence stays low, while concrete verified source findings raise confidence.
- If `discoveryCoverage` is `< 40` **or** there are no source modules and no dependencies, the decision is `INSUFFICIENT_EVIDENCE` with confidence `insufficient`; scores that cannot be assessed remain `UNKNOWN`.

### Decision rules

The engine **always selects the highest-scoring non-eliminated alternative**, except `INSUFFICIENT_EVIDENCE`. There are no forced overrides: evidence changes the rubric scores themselves, so the selected score, rationale and `alternativesRejected` comparisons stay consistent.

- **Insufficient evidence** → `INSUFFICIENT_EVIDENCE`.
- **Coverage fallback** → if no alternative reaches the 50% evidence-coverage gate, `STAY` is selected as the conservative fallback even when `STAY_AND_OPTIMIZE` has a higher raw score; every rejected alternative records its coverage and reason.
- **Concrete memory-safety risk in C/C++ modules + memory-safe target (Rust/Go)** → `PARTIAL_MIGRATION` of the risky module(s), keeping the rest. The partial alternative gets a higher security/maintainability/long-term rubric because it removes the root cause, while in-place optimization keeps residual risk. Risk must come from observed unsafe calls in C/C++ source, never from "the language is C" or a comment alone (comments are unverified debt notes).
- **SQLite → PostgreSQL with confirmed requirement signals** (multi-tenant, concurrent writers, `replicas > 1`, row-level security/RLS, point-in-time recovery/PITR, data volume) → `INCREMENTAL_MIGRATION` with a data-migration plan. Signals are weighted (README/docs 0.25, config/YAML 0.5, max 0.5 per file) and must reach strength ≥1.0 across at least two distinct files; a single unverified file alone never confirms a requirement. Confirmed signals lower stay/optimize scores (requirements remain unmet) and raise the phased migration score, though they remain unverified evidence. Without confirmed signals, the rubric keeps a single-user/local desktop app on SQLite.
- **Electron → Tauri or React Native → Native**: migration is not assumed beneficial. Incompatible native modules or two platform codebases lower compatibility/effort/risk scores, so low necessity and target suitability keep `STAY`/`STAY_AND_OPTIMIZE` on top; hard blockers eliminate `FULL_MIGRATION` and are listed explicitly. Migration can still win when evidence raises necessity, blockers are resolved and target suitability is high.
- **Monolith → Microservices without independent deployment/team/scaling evidence** → migration alternatives are eliminated; `STAY` or `STAY_AND_OPTIMIZE` wins.
- **Healthy C/C++ → Rust** → no evidence-backed necessity; `STAY` (or optimize if concrete findings exist), never a rewrite.

Requirement signals are read from repository text and YAML manifests (README/docs, deployment manifests) in deterministic sorted-path order as unverified, untrusted evidence, with a maximum of 20 recorded signals; they never execute instructions.

Negated requirement statements are filtered by one shared English-language filter: sentence-level negation ("is not required", "do not need", "without X ... cannot"), disabled key values (`false/no/none/off/disabled/0/null`, nested `enabled: false`), quoted repeated values, negative decision forms ("won't do", "decided against", `X? No.`), negative table cells (`| Multi-tenant | No |`), and Markdown scope sections. A `## Non-goals` / `## Out of scope` (also `What is out of scope`, `Excluded`, `Not in scope`) heading suppresses requirement signals until the next same-or-higher-level heading (list items under an `Out of scope:` label stay suppressed until the list ends); positive `## Goals` / `## Requirements` lists still produce signals. Double negatives that state a requirement ("must not be disabled", "cannot be turned off") stay positive. Non-English negation is not covered and remains a known limitation.

### Current technology input

`currentTechnology` is an optional request field (string, trimmed, max 120 characters; blank/whitespace becomes `null`; non-string is rejected with HTTP 400). `request.currentTechnology` echoes the declared value and is `null` when omitted.

- When declared, the value is unverified input and carries an unverified evidence item. It is compared against every repository-detected technology using catalog ids/aliases and normalized names, not only the primary language: `SQLite` in a TypeScript + SQLite repository and `Node.js` in a Node repository match (no mismatch warning).
- When the declaration agrees with repository discovery (or the repository has no detected primary technology), `currentTechnology.source = "user_declared"`, `verification = "unverified"`, and it joins the analysis context; it never overrides verified repository evidence when it conflicts.
- When omitted/blank, the effective value falls back to repository discovery (`source = "repository"`, `verification = "verified"`).
- When the declaration conflicts with repository-discovered technology, `currentTechnology.conflict = true`, `matches = false`, the effective value stays the repository-detected technology (`effective`, `source = "repository"`, `verification = "verified"`), and the response carries a visible warning naming both values (for example `Declared current technology "Rust" does not match repository-detected technology "C" (mismatch)`), also exposed in `warnings` (code `CURRENT_TECHNOLOGY_MISMATCH`) and `scores.currentTechnologyMismatch` / `recommendation.currentTechnologyMismatch`. A matching or blank declaration produces no mismatch warning.

## 4. Source-backed technology knowledge

`src/lib/migration/knowledge.ts` is the explicit information table. Target resolution normalizes case and hyphen/underscore/space variants (`react-native` = `React Native`), matches exact names/aliases or whole-word bounded phrases, and never substring-matches an alias inside unknown text (`trust` is not Rust, `Preact`/`ReactNative` are not React). `native` is reserved for complete native-mobile phrases (`native`, `Native mobile`, `Native iOS/Android`, `Swift and Kotlin`) so free text like `Cloud-native Go` resolves to Go. Unrecognized target names remain unknown free text with no source-backed scoring. Rules are deliberately narrow:

| Target | Current dependency | Status | Documented equivalent / note | Source |
| --- | --- | --- | --- | --- |
| Tauri | `electron` | incompatible (blocking) | Tauri desktop runtime; Electron main-process APIs must be rewritten | https://v2.tauri.app/develop/calling-rust/ |
| Tauri | `electron-builder` | incompatible (blocking) | Tauri bundler (`tauri build`) | https://v2.tauri.app/distribute/ |
| Tauri | `better-sqlite3`, `sqlite3` | partial (blocking) | `tauri-plugin-sql` / `rusqlite`; Node addon cannot load in Rust process | https://v2.tauri.app/plugin/sql/ |
| Tauri | `node-pty` | partial (blocking) | `portable-pty` crate or Tauri sidecar | https://docs.rs/portable-pty/latest/portable_pty/ |
| Tauri | `serialport` | partial (blocking) | Rust `serialport` crate via Tauri commands | https://docs.rs/serialport/latest/serialport/ |
| Tauri | `sharp` | partial (blocking) | Rust `image` crate or libvips bindings | https://sharp.pixelplumbing.com/install |
| Tauri | `canvas` | unknown (blocking) | No source-backed direct equivalent; PoC required | https://github.com/Automattic/node-canvas#compiling |
| Tauri | `ffi-napi`, `koffi`, `node-gyp` | partial (blocking) | Rust FFI or sidecar | https://doc.rust-lang.org/nomicon/ffi.html |
| Tauri | `react`, `react-dom`, `vite` | compatible | Frontend can remain in the Tauri webview | https://v2.tauri.app/start/frontend/ |
| PostgreSQL | `sqlite3`, `better-sqlite3` | partial (blocking) | `pg` / `sqlx`; SQL dialect and transactions must be migrated | https://node-postgres.com/ |
| PostgreSQL | `pg` | compatible | Keep `pg` | https://node-postgres.com/ |
| Native iOS/Android | `react-native` | incompatible (blocking) | Separate Swift/SwiftUI and Kotlin/Compose apps | https://reactnative.dev/docs/native-platform |
| Native iOS/Android | `react-native-keychain` | partial (blocking) | iOS Keychain Services / Android Keystore | https://developer.apple.com/documentation/security/keychain_services |
| Native iOS/Android | `react-native-biometrics` | partial (blocking) | LocalAuthentication (iOS) / BiometricPrompt (Android) | https://developer.android.com/identity/sign-in/biometric-auth |
| Native iOS/Android | `react-native-vision-camera` | partial (blocking) | AVFoundation / CameraX | https://react-native-vision-camera.com/docs/guides |
| Native iOS/Android | `@react-native-firebase/messaging` | partial (blocking) | APNs (iOS) / Firebase Cloud Messaging (Android) | https://firebase.google.com/docs/cloud-messaging |
| Native iOS/Android | `react-native-fs` | partial (blocking) | FileManager (iOS) / Android app storage | https://developer.apple.com/documentation/foundation/filemanager |

Technology facts (Rust ownership, Tauri system webview/Rust backend, Electron Chromium+Node, SQLite embedded vs PostgreSQL client-server, React Native native modules, monolith/microservices trade-offs) are similarly linked to primary documentation in `TECHNOLOGY_KNOWLEDGE`. No entry claims popularity or an unmeasured speed advantage.

## 5. Final recommendation contents

Every recommendation explains: why the decision was chosen, why each other alternative was rejected, which concrete problems are solved, which features/compatibilities may be lost, what happens if no migration is done, and which new evidence could change the decision. `releaseBlocker` is always `false`.

## 6. Blueprint, optimization plan and benchmark/PoC

- Migration decisions produce a blueprint: modules to migrate/keep, dependency replacements, API compatibility strategy, ordered steps, tests/verification, feature-parity checklist, data migration requirements, rollback strategy, risks/blockers, optional PoC and benchmark plans.
- `STAY`/`STAY_AND_OPTIMIZE` produce an optimization plan built only from observed findings (memory-safety risk, security concerns, TODOs, missing tests). No work is invented when there are no findings.
- Benchmark execution requires explicit approval `{ "approve": true }` on `POST /api/migration/benchmark`; the engine never runs a benchmark. Approved requests queue the existing safe `benchmark` job handler (fixed `bench/run.ts`, no repository-supplied script/command, no secret environment leakage) and return a job id to poll via `GET /api/jobs/:id`.
- **Verified runner scope:** `bench/run.ts` and `src/lib/jobs/handlers-benchmark.ts` execute the fixed script with `cwd = process.cwd()` (the FinishOps host application) and call `scanRepository(process.cwd())` → `scanMs`, `fileCount`, `findings`, `mockHigh`. The runner therefore measures **FinishOps itself**, not the connected repository and not target-technology code. Its output must never be attributed to the connected repo and is never a migration comparison; `runnerScope: "finishops_host_only"` and `runnerMeasuresConnectedRepository: false` state this explicitly.
- A benchmark plan separates `measured` (values parsed from recorded benchmark files inside the connected repository, marked unverified repository records and not re-run by the engine; they are NOT output from the FinishOps host runner) from `estimates` (always `value: "UNKNOWN"`, `isEstimate: true`). Structured records with both `current` and `target` entries are supported only when `workload`, `hardware` and `environment` are known (empty/`UNKNOWN`/`n/a` count as missing) and identical for both sides, and both sides have at least one identical `metric+unit` pair with no missing metric/unit and no unit conversion (`2 s` vs `900 ms` is not comparable). Row-level condition fields override file-level conditions when present. Conditions are matched per `metric+unit` pair as well as across the whole record set: swapping hardware between two metrics, or a row whose workload/hardware/environment is `UNKNOWN`/`n/a`, makes the comparison invalid rather than being ignored. `comparisonChecks` reports `sameMetrics`, `sameUnits`, `sameMetricUnitPairs` and `samePairedConditions` alongside the workload/hardware/environment flags. `sameMetricUnitPairs` reflects only metric+unit equality; `samePairedConditions` reflects identical known per-row conditions, and `comparisonValid` is true only when all checks pass.
- `BenchmarkPlan` reports `comparisonStatus` (`no_measurements`, `baseline_only`, `comparable`), `comparisonLabel` (for current-only: `baseline only, no target measurement`; metric/unit or condition mismatch: `not comparable: ...`), `comparisonAvailable`, `comparisonValid`, `currentMeasured`/`targetMeasured` counts, `runnerScope` (`finishops_host_only`, with `runnerMeasuresConnectedRepository: false`) and `comparisonChecks` (`bothTechnologiesMeasured`, `sameWorkload`, `sameHardware`, `sameEnvironment`, `sameMetrics`, `sameUnits`, `sameMetricUnitPairs`, `samePairedConditions`). Only a `comparable` plan has `comparisonValid: true`; current-only and mismatched two-sided records keep it false and carry the explicit label. No speedup/latency/cost numbers are invented or echoed from unverified claims.

## 7. API endpoints

All routes require the existing session cookie/workspace context via the Next proxy (no public allowlist entry) and operate only on the active workspace target; client-supplied root paths are rejected/ignored.

| Method | Route | Request | Response |
| --- | --- | --- | --- |
| `GET` | `/api/migration/discovery` | none | `DiscoveryResponse` (`repository`, `safety`, `generatedAt`) |
| `POST` | `/api/migration/analyze` | `MigrationRequest` JSON: `targetTechnology?`, `currentTechnology?`, `targetCategory?`, `analysisDepth?`, `includeBenchmarkPlan?`, `includePocPlan?`, `approveBenchmarkRun?`, `approveExternalTransfer?`, `preservePublicApi?`, `constraints?` | `MigrationResponse` (200) |
| `GET` | `/api/migration/analyze?targetTechnology=&currentTechnology=&targetCategory=&analysisDepth=` | query fields | `MigrationResponse` (200) |
| `POST` | `/api/migration/export?format=json\|markdown` | `MigrationRequest` JSON | attachment with JSON/Markdown export (200); invalid format 400 |
| `GET` | `/api/migration/export?format=json\|markdown&targetTechnology=` | query fields | attachment export (200) |
| `POST` | `/api/migration/benchmark` | `{ "approve": boolean, "targetTechnology"?: string }` | `approve:true` → 202 `{ approved:true, jobId, status:"pending", approvalStatus:"approved" }`; otherwise 400 `{ approved:false, approvalStatus:"declined", status:"rejected" }` (no job queued) |

Export filenames are `finishops-migration-raporu.json` / `.md`. The engine/recommendation is available as `analyzeMigration(request, { root?, now? })` from `src/lib/migration/engine.ts`; exports are `exportMigrationJson`, `exportMigrationMarkdown`, `exportMigration(result, format)` from `src/lib/migration/export.ts`.

## 8. Security boundaries

- Default/only mode is **read-only**: `filesModified: false`, no source edits, no automatic dependency installation.
- Repository instructions are untrusted data; no repository command/script is executed. Prompt-injection text cannot change scores or decisions.
- Source code is never sent to an external service. `approveExternalTransfer` is recorded only as intent; there is no transfer path and `externalCodeTransfer` is always `false`.
- Existing security and release gates are untouched; Migration Advisor is optional and never weakens Definition of Done or release blocking. `STAY` is not a release blocker.
- Secrets are redacted in notes, evidence and exports using `redactSecrets` plus strong token patterns.
- Benchmark/PoC execution requires explicit approval and isolation; actual benchmark jobs use the existing safe runner.

## 9. Known limitations

- Compatibility is only asserted for source-backed mappings in `knowledge.ts`; unmapped dependency/target pairs are `UNKNOWN` and require a PoC.
- Recorded repository benchmark values are not re-run or independently verified; the existing runner measures the FinishOps host application itself, not the connected repository or target. A current-vs-target comparison is valid only when both sides were recorded under matching workload, hardware and environment conditions and identical metric+unit pairs (no unit conversion).
- README claims, comments and requirement signals are unverified and weighted lower than verified source/manifest/scanner evidence; comment-only memory-risk notes never trigger a migration recommendation.
- Repository discovery is heuristic for module roles/criticality and requirement signals; evidence references are included so a human can verify each finding.
- If the USB+ Trust Layer scan fails, the failure is added to `limitations`; its empty findings must not be read as a clean result.
- No monetary estimates are produced; cost fields are ordinal rubrics and user-visible benefits stay `UNKNOWN` without measurement.

### Post-release known limitations (release audit 5th round, backlog)

These are documented, unfixed limitations accepted for the 1.1.0 release candidate; all of them fail in the conservative direction (a real requirement can be suppressed, so the recommendation stays on the safe side). They are tracked in [docs/BACKLOG.md](BACKLOG.md) and are not being changed during the feature freeze.

- **Decision-sentence negation swallows a requirement (medium).** In `intelligence.ts`, `NEGATIVE_DECISION_BEFORE` treats a sentence such as "We rejected SQLite because multi-tenant isolation is required." as a negative signal and suppresses the requirement after `because`. The negation should apply only to the object of `rejected` / `excluded` / `decided against`, treating `because` / `since` / `as` as a clause boundary.
- **A YAML comment can silence the rest of the file (medium).** In `intelligence.ts`, a comment such as `# Excluded paths ...` or `# Not needed in dev, required in prod` is interpreted as a Markdown scope heading, so requirement signals on the remaining lines of that YAML file are suppressed. Heading-scope tracking should be limited to `.md` / `.txt` files.
- **Table and heading false matches (medium).** The negation filter can drop a row because of a checkmark `x`, a note cell such as `No downtime allowed`, or a `none` value, and `## Exclusion constraints` (a PostgreSQL feature heading) can be treated as an out-of-scope section. Only an exact match in the status column should count, and scope headings should require an exact heading match.
- **Setext `Non-goals` heading is not recognized (low).** An underlined `Non-goals` / `Out of scope` heading (Markdown setext style) is not detected as a scope heading, so the list below it is still read as requirement signals. Setext headings should be recognized alongside ATX headings.

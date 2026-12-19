/**
 * Migration Advisor — release audit blockers (RED findings Y1..Y4).
 *
 * Independent regression tests written from the audit report and
 * docs/migration-advisor.md, NOT from the implementation. Each test targets a
 * concrete defect that the earlier suite did not catch; they are expected to
 * be RED on the unfixed engine and GREEN once the fix lands.
 *
 *   Y1  benchmark comparison requires the same metric+unit per side, not only
 *       matching workload/hardware/environment text (UNKNOWN/n/a conditions
 *       are not conditions).
 *   Y2  "replicas: 1" in YAML manifests is NOT a PostgreSQL/multi-replica
 *       requirement signal; a single unverified config signal alone cannot
 *       confirm a PostgreSQL requirement.
 *   Y3  target technology names resolve on whole words/phrases: "react-native"
 *       is React Native (not native mobile), "trust"/"Zero Trust"/
 *       "Trustworthy" are not Rust, "Preact"/"ReactNative" are not React,
 *       "Cloud-native Go" is not native mobile.
 *   Y4  coverage and confidence values are computed from the evidence with
 *       the documented formula and vary with the repository; they are not
 *       constants (and a nearly empty repo does not get ~86% coverage).
 */
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeMigration, computeAlternativeScore, TOTAL_CRITERIA_WEIGHT } from "@/lib/migration/engine";
import { resolveTargetId, resolveTechnology } from "@/lib/migration/knowledge";
import { discoverRepository } from "@/lib/migration/intelligence";
import { fixtureDir } from "./migration-fixtures";
import type {
  BenchmarkPlan,
  CriterionAssessment,
  MigrationAlternative,
  MigrationResponse,
} from "@/lib/migration/types";

const UNKNOWN = "UNKNOWN";

type ExtendedPlan = BenchmarkPlan & {
  comparisonStatus?: string;
  comparisonAvailable?: boolean;
  comparisonValid?: boolean;
  comparisonChecks?: {
    bothTechnologiesMeasured?: boolean;
    sameWorkload?: boolean;
    sameHardware?: boolean;
    sameEnvironment?: boolean;
    sameMetrics?: boolean;
    sameUnits?: boolean;
    sameMetricUnitPairs?: boolean;
    [key: string]: boolean | undefined;
  };
  currentMeasured?: number;
  targetMeasured?: number;
};
type ExtendedAlt = MigrationAlternative & {
  rawWeightedScore?: number | typeof UNKNOWN;
  evidenceCoverage?: number;
};

async function run(
  fixture: string,
  request: Parameters<typeof analyzeMigration>[0],
): Promise<MigrationResponse> {
  return analyzeMigration(request, { root: fixtureDir(fixture as never) });
}

function planOf(result: MigrationResponse): ExtendedPlan {
  const plan = result.benchmarkPlan as ExtendedPlan | null;
  expect(plan, "benchmarkPlan missing").toBeTruthy();
  return plan as ExtendedPlan;
}

/* ====================================================================== Y1 */

describe("Y1 · benchmark 'comparable' requires the same metric AND unit per side", () => {
  it("different metrics (current startupTime ms vs target memory MB) are NOT comparable", async () => {
    const result = await run("measured-metric-mismatch", { targetTechnology: "Rust", includeBenchmarkPlan: true });
    const plan = planOf(result);
    expect(plan.comparisonStatus).not.toBe("comparable");
    expect(plan.comparisonAvailable).toBe(false);
    expect(plan.comparisonValid).not.toBe(true);
    // The structured check must say which equivalence failed (metric+unit pair).
    expect(plan.comparisonChecks?.sameMetricUnitPairs).toBe(false);
    expect(plan.comparisonChecks?.sameMetrics).toBe(false);
    // Reason must name the metric mismatch, not just "conditions differ".
    expect(String(plan.comparisonLabel ?? "").toLowerCase()).toMatch(/metric|unit|no (?:common|matching|shared)/);
  });

  it("same metric name with different units (2 s vs 900 ms) is NOT comparable", async () => {
    const result = await run("measured-unit-mismatch", { targetTechnology: "Rust", includeBenchmarkPlan: true });
    const plan = planOf(result);
    expect(plan.comparisonStatus).not.toBe("comparable");
    expect(plan.comparisonAvailable).toBe(false);
    expect(plan.comparisonValid).not.toBe(true);
    // Same metric name, different units: the pair check and unit check must fail.
    expect(plan.comparisonChecks?.sameMetricUnitPairs).toBe(false);
    expect(plan.comparisonChecks?.sameUnits).toBe(false);
    // 2000 ms vs 900 ms must never be turned into a "faster" claim.
    expect(JSON.stringify(plan)).not.toMatch(/"(?:speedup|fasterBy|improvementPercent)"\s*:\s*[0-9]/i);
  });

  it("UNKNOWN / n/a workload-hardware-environment values are treated as missing, NOT as matching", async () => {
    const result = await run("measured-unknown-conditions", { targetTechnology: "Rust", includeBenchmarkPlan: true });
    const plan = planOf(result);
    expect(plan.comparisonStatus).not.toBe("comparable");
    expect(plan.comparisonAvailable).toBe(false);
    expect(plan.comparisonValid).not.toBe(true);
    expect(plan.comparisonChecks?.sameWorkload).not.toBe(true);
    expect(plan.comparisonChecks?.sameHardware).not.toBe(true);
    expect(plan.comparisonChecks?.sameEnvironment).not.toBe(true);
    // The overall comparison must be invalid: UNKNOWN/n-a conditions do not match.
    expect(plan.comparisonValid).toBe(false);
    expect(plan.comparisonAvailable).toBe(false);
  });

  it("positive control: identical metric+unit under the same conditions IS comparable", async () => {
    const result = await run("measured-service", { targetTechnology: "Rust", includeBenchmarkPlan: true });
    const plan = planOf(result);
    expect(plan.comparisonStatus).toBe("comparable");
    expect(plan.comparisonAvailable).toBe(true);
    expect(plan.comparisonChecks?.sameWorkload).toBe(true);
    expect(plan.comparisonChecks?.sameHardware).toBe(true);
    expect(plan.comparisonChecks?.sameEnvironment).toBe(true);
  });

  it("pure function: summarizeBenchmarkComparison rejects mismatched metric/unit pairs", async () => {
    const { summarizeBenchmarkComparison } = await import("@/lib/migration/engine");
    const base = {
      workload: "same workload",
      hardware: "same hardware",
      environment: "same environment",
      measuredAt: "2026-11-02T10:00:00Z",
      source: "bench/run.sh",
    };
    const metricMismatch = summarizeBenchmarkComparison([
      { ...base, id: "c", metric: "startupTime", value: 800, unit: "ms", technology: "current", evidence: [] },
      { ...base, id: "t", metric: "memory", value: 12, unit: "MB", technology: "target", evidence: [] },
    ]);
    expect(metricMismatch.comparisonStatus).not.toBe("comparable");
    expect(metricMismatch.comparisonValid).toBe(false);
    const unitMismatch = summarizeBenchmarkComparison([
      { ...base, id: "c", metric: "startupTime", value: 2, unit: "s", technology: "current", evidence: [] },
      { ...base, id: "t", metric: "startupTime", value: 900, unit: "ms", technology: "target", evidence: [] },
    ]);
    expect(unitMismatch.comparisonStatus).not.toBe("comparable");
    expect(unitMismatch.comparisonValid).toBe(false);
    const unknownConditions = summarizeBenchmarkComparison([
      { ...base, id: "c", metric: "linesPerSecond", value: 10, unit: "lines/s", technology: "current", workload: "UNKNOWN", hardware: "n/a", environment: "UNKNOWN", evidence: [] },
      { ...base, id: "t", metric: "linesPerSecond", value: 20, unit: "lines/s", technology: "target", workload: "UNKNOWN", hardware: "n/a", environment: "UNKNOWN", evidence: [] },
    ]);
    expect(unknownConditions.comparisonStatus).not.toBe("comparable");
    expect(unknownConditions.comparisonValid).toBe(false);
    const ok = summarizeBenchmarkComparison([
      { ...base, id: "c", metric: "linesPerSecond", value: 10, unit: "lines/s", technology: "current", evidence: [] },
      { ...base, id: "t", metric: "linesPerSecond", value: 20, unit: "lines/s", technology: "target", evidence: [] },
    ]);
    expect(ok.comparisonStatus).toBe("comparable");
    expect(ok.comparisonValid).toBe(true);
  });

  // N1: conditions must be paired per metric+unit pair, and an UNKNOWN
  // condition on any row invalidates the comparison.
  it("N1(a): a/b metrics measured on crossed hardware between current and target are NOT comparable", async () => {
    const { summarizeBenchmarkComparison } = await import("@/lib/migration/engine");
    const base = { measuredAt: "2026-11-02T10:00:00Z", source: "bench/run.sh", workload: "W", environment: "E", evidence: [] as never[] };
    const mk = (o: { technology: "current" | "target"; metric: string; unit: string; hardware: string; id: string }) => ({ ...base, ...o, value: 1 });
    const crossed = summarizeBenchmarkComparison([
      mk({ id: "c1", technology: "current", metric: "a", unit: "ms", hardware: "HW1" }),
      mk({ id: "c2", technology: "current", metric: "b", unit: "ms", hardware: "HW2" }),
      mk({ id: "t1", technology: "target", metric: "a", unit: "ms", hardware: "HW2" }),
      mk({ id: "t2", technology: "target", metric: "b", unit: "ms", hardware: "HW1" }),
    ]);
    expect(crossed.comparisonStatus).not.toBe("comparable");
    expect(crossed.comparisonValid).toBe(false);
  });

  it("N1(b): an UNKNOWN hardware on one row invalidates the whole comparison", async () => {
    const { summarizeBenchmarkComparison } = await import("@/lib/migration/engine");
    const base = { measuredAt: "2026-11-02T10:00:00Z", source: "bench/run.sh", workload: "W", environment: "E", evidence: [] as never[] };
    const mk = (o: { technology: "current" | "target"; metric: string; unit: string; hardware: string; id: string }) => ({ ...base, ...o, value: 1 });
    const unknownRow = summarizeBenchmarkComparison([
      mk({ id: "c1", technology: "current", metric: "a", unit: "ms", hardware: "HW1" }),
      mk({ id: "c2", technology: "current", metric: "b", unit: "ms", hardware: "UNKNOWN" }),
      mk({ id: "t1", technology: "target", metric: "a", unit: "ms", hardware: "HW1" }),
      mk({ id: "t2", technology: "target", metric: "b", unit: "ms", hardware: "HW1" }),
    ]);
    expect(unknownRow.comparisonStatus).not.toBe("comparable");
    expect(unknownRow.comparisonValid).toBe(false);
    // Negative control: the same rows with a known hardware on every row are comparable.
    const known = summarizeBenchmarkComparison([
      mk({ id: "c1", technology: "current", metric: "a", unit: "ms", hardware: "HW1" }),
      mk({ id: "c2", technology: "current", metric: "b", unit: "ms", hardware: "HW1" }),
      mk({ id: "t1", technology: "target", metric: "a", unit: "ms", hardware: "HW1" }),
      mk({ id: "t2", technology: "target", metric: "b", unit: "ms", hardware: "HW1" }),
    ]);
    expect(known.comparisonStatus).toBe("comparable");
  });
});

/* ====================================================================== Y2 */

describe("Y2 · 'replicas: 1' manifests are not a PostgreSQL / multi-replica requirement", () => {
  it("SQLite desktop app + two k8s manifests with replicas: 1 does NOT suggest a PostgreSQL migration", async () => {
    const result = await run("sqlite-replicas-one", { targetTechnology: "PostgreSQL" });
    expect(result.recommendation.decision).not.toBe("INCREMENTAL_MIGRATION");
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    // replicas: 1 lines must not be recorded as PostgreSQL requirement signals.
    const pgFromConfig = (result.repository.requirementSignals as Array<{ id: string; file: string }>).filter(
      (s) => s.id.startsWith("postgres-requirement") && /\.ya?ml$/i.test(s.file),
    );
    expect(pgFromConfig, `unexpected postgres signals from config: ${JSON.stringify(pgFromConfig)}`).toEqual([]);
    // And necessity must not be lifted to "confirmed" levels.
    const nec = result.scores.migrationNecessity;
    expect(typeof nec === "number" ? nec : 0).toBeLessThan(55);
  });

  it("positive control: replicas: 6 manifest + multi-tenant README still recommends PostgreSQL migration", async () => {
    const result = await run("sqlite-saas-api", { targetTechnology: "PostgreSQL" });
    expect(result.recommendation.decision).toBe("INCREMENTAL_MIGRATION");
    const pgSignals = (result.repository.requirementSignals as Array<{ id: string; verification?: string }>).filter((s) =>
      s.id.startsWith("postgres-requirement"),
    );
    expect(pgSignals.length).toBeGreaterThan(0);
    for (const s of pgSignals) expect(s.verification).toBe("unverified");
  });

  it("a single unverified README file alone cannot confirm a PostgreSQL requirement (strength >= 1.0 needs two distinct files)", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "fo-single-claim-"));
    try {
      await fs.mkdir(path.join(root, "src"), { recursive: true });
      await fs.writeFile(path.join(root, "package.json"), JSON.stringify({ name: "single-claim", version: "1.0.0", scripts: { test: "vitest run" }, dependencies: { "better-sqlite3": "^11.0.0" } }), "utf8");
      await fs.writeFile(path.join(root, "src/db.ts"), "import Database from 'better-sqlite3';\nexport const db = new Database('a.db');\n", "utf8");
      await fs.writeFile(path.join(root, "README.md"), "# App\n\nRequires PostgreSQL. Multi-tenant. Concurrent writers. Row-level security required. Point-in-time recovery.\n", "utf8");
      const result = await analyzeMigration({ targetTechnology: "PostgreSQL" }, { root });
      // All those claims live in ONE unverified file: strength is capped at 0.5 per file,
      // so the requirement cannot be confirmed and migration must not be recommended.
      expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
      const nec = result.scores.migrationNecessity;
      expect(typeof nec === "number" ? nec : 0).toBeLessThan(55);
      for (const s of result.repository.requirementSignals ?? []) expect(s.verification).toBe("unverified");
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("a lone kubernetes mention / single-replica manifest is not a microservices requirement either", async () => {
    const result = await run("sqlite-kubernetes-single", { targetTechnology: "Microservices" });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    const microFromConfig = (result.repository.requirementSignals as Array<{ id: string; file: string }>).filter(
      (s) => s.id.startsWith("microservices-requirement") && /\.ya?ml$/i.test(s.file),
    );
    expect(microFromConfig).toEqual([]);
  });
});

/* ====================================================================== Y3 */

describe("Y3 · target technology resolves on whole words/phrases, not substrings", () => {
  it("'react-native' (hyphenated) resolves to the React Native technology, same as 'React Native'", () => {
    expect(resolveTargetId("react-native")).toBe("react-native");
    const tech = resolveTechnology("react-native");
    expect(tech?.id).toBe("react-native");
    // The same repo must get the same target suitability for both spellings.
  });

  it("same repository, same target under two spellings → identical decision and target suitability", async () => {
    const a = await run("react-native-shop", { targetTechnology: "react-native" });
    const b = await run("react-native-shop", { targetTechnology: "React Native" });
    expect(a.recommendation.decision).toBe(b.recommendation.decision);
    expect(a.scores.targetSuitability).toBe(b.scores.targetSuitability);
    expect(a.scores.targetSuitability).not.toBe(0);
  });

  it("unknown free-text targets are not matched by substring to a real technology", () => {
    for (const bogus of ["trust", "Zero Trust", "Trustworthy", "distrust"]) {
      expect(resolveTargetId(bogus), `${bogus} must not be Rust`).not.toBe("rust");
      expect(resolveTechnology(bogus), `${bogus} must not be Rust`).toBeNull();
    }
    for (const bogus of ["Preact", "ReactNative", "reactive"]) {
      expect(resolveTargetId(bogus), `${bogus} must not be React`).not.toBe("react");
    }
    expect(resolveTargetId("Cloud-native Go"), "Cloud-native Go must not be native mobile").not.toBe("native");
  });

  it("legitimate aliases still resolve", () => {
    expect(resolveTargetId("Rust")).toBe("rust");
    expect(resolveTargetId("rustlang")).toBe("rust");
    expect(resolveTargetId("Go")).toBe("go");
    expect(resolveTargetId("Golang")).toBe("go");
    expect(resolveTargetId("PostgreSQL")).toBe("postgresql");
    expect(resolveTargetId("postgres")).toBe("postgresql");
    expect(resolveTargetId("native")).toBe("native");
    expect(resolveTargetId("Native mobile")).toBe("native");
    expect(resolveTargetId("Swift and Kotlin")).toBe("native");
    expect(resolveTargetId("React Native")).toBe("react-native");
    expect(resolveTargetId("react-native")).toBe("react-native");
    expect(resolveTargetId("React")).toBe("react");
    expect(resolveTargetId("Tauri")).toBe("tauri");
    expect(resolveTargetId("Microservices")).toBe("microservices");
  });

  it("a bogus target name never produces a scored migration recommendation", async () => {
    const result = await run("react-native-shop", { targetTechnology: "trust" });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    for (const alt of result.comparison.alternatives.filter((a) =>
      ["PARTIAL_MIGRATION", "INCREMENTAL_MIGRATION", "FULL_MIGRATION"].includes(a.id),
    )) {
      const ext = alt as ExtendedAlt;
      expect(ext.eliminated || ext.weightedScore === UNKNOWN || (ext.evidenceCoverage ?? 0) < 50).toBe(true);
    }
  });
});

/* ====================================================================== Y4 */

interface Rec {
  weighted: number;
  raw: number;
  coverage: number;
}

/**
 * Documented formula (docs/migration-advisor.md §3), recomputed independently
 * from the response's own criteria:
 *   coverage     = round(100 * sum(weight_i for known criteria) / 100)
 *   weighted     = round(sum(weight * score * trust) / 100)
 *   rawWeighted  = round(sum(weight * score * trust) / sum(weight for known))
 *   trust        = 1.0 verified evidence present, 0.6 unverified-only, 0.5 none
 */
function documentedAlternative(criteria: CriterionAssessment[]): Rec {
  const known = criteria.filter((c): c is CriterionAssessment & { score: number } => typeof c.score === "number");
  const knownWeight = known.reduce((s, c) => s + c.weight, 0);
  const trust = (c: CriterionAssessment) =>
    c.evidence.some((e) => e.verification === "verified")
      ? 1
      : c.evidence.some((e) => e.verification === "unverified")
        ? 0.6
        : 0.5;
  const trusted = known.reduce((s, c) => s + c.weight * c.score * trust(c), 0);
  return {
    weighted: Math.round(trusted / TOTAL_CRITERIA_WEIGHT),
    raw: knownWeight > 0 ? Math.round(trusted / knownWeight) : NaN,
    coverage: Math.round((knownWeight / TOTAL_CRITERIA_WEIGHT) * 100),
  };
}

const UNKNOWN_TOKENS = new Set(["", "unknown", "n/a", "na", "none", "-", "tbd", "null", "undefined"]);

/**
 * Documented decision-coverage formula (docs/migration-advisor.md §3), recomputed
 * independently from the response:
 *   assessed selected-criterion weight (up to 30)
 *   selected-criterion weight backed by verified non-file evidence (up to 25)
 *   unique concrete verified line/dependency/scanner findings (up to 15; 3 points each)
 *   source-backed target assessment (5)
 *   verified measurements (5)
 */
function documentedDecisionCoverage(result: MigrationResponse): number {
  const selected = result.comparison.alternatives.find((a) => a.id === result.recommendation.decision);
  if (!selected) return 0;
  const known = selected.criteria.filter((c): c is CriterionAssessment & { score: number } => typeof c.score === "number");
  const knownWeight = known.reduce((s, c) => s + c.weight, 0);
  const verifiedCriteriaWeight = known
    .filter((c) => c.evidence.some((e) => e.verification === "verified" && e.kind !== "file"))
    .reduce((s, c) => s + c.weight, 0);
  const verifiedIds = new Set<string>();
  const add = (items: MigrationResponse["evidence"]) => {
    for (const item of items) if (item.verification === "verified" && item.kind !== "file") verifiedIds.add(item.id);
  };
  for (const c of selected.criteria) add(c.evidence);
  for (const b of result.dependencyBlockers) add(b.evidence);
  let points = Math.min(30, 30 * (knownWeight / TOTAL_CRITERIA_WEIGHT));
  points += Math.min(25, 25 * (verifiedCriteriaWeight / TOTAL_CRITERIA_WEIGHT));
  points += Math.min(15, verifiedIds.size * 3);
  if (result.request.targetTechnology && result.scores.targetSuitability !== UNKNOWN) points += 5;
  // verified measurements only contribute when the engine can attest them; the
  // engine currently marks all recorded repository benchmarks unverified, so 0.
  return Math.round(points);
}

function isConcreteVerifiedNonFile(e: { verification?: string; kind?: string }): boolean {
  return e.verification === "verified" && e.kind !== "file";
}

/** Collect verified, non-file, non-empty strings an evidence item really carries. */
function concreteFacts(result: MigrationResponse): string[] {
  const out: string[] = [];
  const push = (e: MigrationResponse["evidence"][number]) => {
    if (!isConcreteVerifiedNonFile(e)) return;
    if (e.line !== undefined && e.line !== null) out.push(`${e.file}:${e.line}:${e.line === 1 ? "line1" : "line"}`);
    // A dependency fact needs the dependency name; a line fact needs a line number.
  };
  for (const e of result.evidence) push(e);
  for (const alt of result.comparison.alternatives) for (const c of alt.criteria) for (const e of c.evidence) push(e);
  for (const b of result.dependencyBlockers) for (const e of b.evidence) push(e);
  return [...new Set(out)];
}

function criterion(score: number | typeof UNKNOWN, weight: number, extra: { evidence?: CriterionAssessment["evidence"] } = {}): CriterionAssessment {
  return { criterion: "maintainability", weight, score, rationale: "test fixture", evidence: extra.evidence ?? [] };
}

describe("Y4 · coverage/confidence are computed from evidence (documented formula), not constants", () => {
  it("computeAlternativeScore matches the documented formula on hand-built criteria (known/unknown/trust/denominator)", () => {
    // 1) known criteria only, no evidence → trust 0.5, UNKNOWN stays in the 100 denominator.
    const a = computeAlternativeScore([
      criterion(80, 20),
      criterion(UNKNOWN, 10),
      criterion(50, 30),
    ]);
    // sum(w*s*trust) = 20*80*0.5 + 30*50*0.5 = 800 + 750 = 1550 → /100 = 15.5 → 16
    expect(a.weightedScore).toBe(16);
    // raw = 1550 / 50 = 31
    expect(a.rawWeightedScore).toBe(31);
    expect(a.evidenceCoverage).toBe(50);
    // 2) a criterion with no evidence (0.5) scores LOWER than unverified-only (0.6) and verified (1.0):
    const unverifiedEv: CriterionAssessment["evidence"][number] = { id: "u1", kind: "line", source: "source", note: "claim", verification: "unverified" };
    const verifiedEv: CriterionAssessment["evidence"][number] = { id: "v1", kind: "line", source: "source", note: "fact", verification: "verified" };
    const none = computeAlternativeScore([criterion(60, 100)]);
    const unv = computeAlternativeScore([criterion(60, 100, { evidence: [unverifiedEv] })]);
    const ver = computeAlternativeScore([criterion(60, 100, { evidence: [verifiedEv] })]);
    expect(none.weightedScore).toBe(30); // 60*0.5
    expect(unv.weightedScore).toBe(36); // 60*0.6
    expect(ver.weightedScore).toBe(60); // 60*1.0
    // 3) UNKNOWN-only → UNKNOWN, coverage 0
    const blank = computeAlternativeScore([criterion(UNKNOWN, 100)]);
    expect(blank.weightedScore).toBe(UNKNOWN);
    expect(blank.evidenceCoverage).toBe(0);
    // 4) coverage is simply the known weight share
    const two = computeAlternativeScore([criterion(10, 12), criterion(10, 12), criterion(10, 8), criterion(10, 6)]);
    expect(two.evidenceCoverage).toBe(38);
    expect(two.weightedScore).toBe(Math.round((12 * 10 * 0.5 + 12 * 10 * 0.5 + 8 * 10 * 0.5 + 6 * 10 * 0.5) / 100));
  });

  it("every alternative's weightedScore, rawWeightedScore and evidenceCoverage equal the documented formula", async () => {
    for (const [fixture, target] of [
      ["healthy-cpp", "Rust"],
      ["risky-c-buffer", "Rust"],
      ["readme-rust-claim", "Rust"],
      ["sqlite-saas-api", "PostgreSQL"],
      ["electron-native-notes", "Tauri"],
    ] as const) {
      const result = await run(fixture, { targetTechnology: target });
      for (const alt of result.comparison.alternatives as ExtendedAlt[]) {
        if (alt.weightedScore === UNKNOWN) continue;
        const expected = documentedAlternative(alt.criteria);
        expect(alt.weightedScore, `${fixture}/${alt.id} weightedScore`).toBe(expected.weighted);
        expect(alt.rawWeightedScore, `${fixture}/${alt.id} rawWeightedScore`).toBe(expected.raw);
        expect(alt.evidenceCoverage, `${fixture}/${alt.id} evidenceCoverage`).toBe(expected.coverage);
        const direct = computeAlternativeScore(alt.criteria);
        expect(direct.weightedScore).toBe(expected.weighted);
        expect(direct.evidenceCoverage).toBe(expected.coverage);
      }
    }
  });

  it("decisionEvidenceCoverage and confidenceScore equal the documented formula; confidence follows its thresholds", async () => {
    for (const [fixture, target] of [
      ["healthy-cpp", "Rust"],
      ["risky-c-buffer", "Rust"],
      ["readme-rust-claim", "Rust"],
      ["sqlite-saas-api", "PostgreSQL"],
      ["electron-native-notes", "Tauri"],
      ["react-native-shop", "native"],
    ] as const) {
      const result = await run(fixture, { targetTechnology: target });
      const dec = result.scores.decisionEvidenceCoverage as number | undefined;
      expect(typeof dec, `${fixture} decisionEvidenceCoverage`).toBe("number");
      const expected = documentedDecisionCoverage(result);
      expect(dec, `${fixture} decisionEvidenceCoverage ${dec} != formula ${expected}`).toBe(expected);
      expect(result.scores.confidenceScore).toBe(expected);
      const conf = expected >= 75 ? "high" : expected >= 50 ? "medium" : "low";
      expect(result.scores.confidence, `${fixture} confidence for ${expected}`).toBe(conf);
      // A criterion's "verified" flag must be backed by concrete facts (file:line,
      // dependency or scanner finding), not by bare file presence.
      const selected = result.comparison.alternatives.find((a) => a.id === result.recommendation.decision)!;
      for (const c of selected.criteria) {
        for (const e of c.evidence) {
          if (e.verification !== "verified") continue;
          if (e.kind === "file") continue; // file presence alone is not concrete evidence
          const concrete = (e.line ?? null) !== null || e.kind === "dependency" || e.kind === "measurement" || e.source === "usbplus" || e.source === "mock-detector";
          expect(concrete, `${fixture}/${c.criterion} verified evidence without concrete fact: ${JSON.stringify(e).slice(0, 160)}`).toBe(true);
        }
      }
    }
  });

  it("discoveryCoverage equals the documented discovery table for the fixtures", async () => {
    // healthy-cpp: language 20 + deps/build 15 + modules 20 + tests 10 + build 10 + files 10 + target 10 = 85
    const healthy = await run("healthy-cpp", { targetTechnology: "Rust" });
    expect(healthy.scores.discoveryCoverage).toBe(85);
    // empty-evidence: only files scanned (10) + target assessable (10) = 20
    const empty = await run("empty-evidence", { targetTechnology: "Rust" });
    expect(empty.scores.discoveryCoverage).toBe(20);
  });

  it("coverage is not constant: a content-free scaffold with the same stack as healthy-cpp must not get the same coverage/score (Y4 repro)", async () => {
    // healthy-cpp has real source (out of scope of this repro); build a repo with
    // the same manifest but an almost empty, comment-only source tree.
    const root = await makeTempScaffold();
    try {
      const healthy = await run("healthy-cpp", { targetTechnology: "Rust" });
      const scaffold = await analyzeMigration({ targetTechnology: "Rust" }, { root });
      expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(scaffold.recommendation.decision);
      const scaffoldStay = scaffold.comparison.alternatives.find((a) => a.id === "STAY") as ExtendedAlt;
      const healthyStay = healthy.comparison.alternatives.find((a) => a.id === "STAY") as ExtendedAlt;
      // Coverage must reflect evidence: a near-empty scaffold cannot reach the
      // ~86% / 81% coverage a full, healthy project gets from the rubric constants.
      expect(scaffoldStay.evidenceCoverage as number, `scaffold STAY coverage ${scaffoldStay.evidenceCoverage}`).toBeLessThan(70);
      for (const alt of scaffold.comparison.alternatives as ExtendedAlt[]) {
        expect(alt.evidenceCoverage ?? 0, `scaffold ${alt.id} coverage`).toBeLessThan(70);
      }
      expect(scaffoldStay.evidenceCoverage as number).toBeLessThan(healthyStay.evidenceCoverage as number);
      // Scoring only a few criteria can never produce a near-healthy selection score.
      expect(scaffoldStay.weightedScore as number).toBeLessThan((healthyStay.weightedScore as number) - 10);
      // Yet the formula still holds exactly on the scaffold.
      for (const alt of scaffold.comparison.alternatives as ExtendedAlt[]) {
        if (alt.weightedScore === UNKNOWN) continue;
        const expected = documentedAlternative(alt.criteria);
        expect(alt.weightedScore).toBe(expected.weighted);
        expect(alt.evidenceCoverage).toBe(expected.coverage);
      }
      expect(scaffold.scores.decisionEvidenceCoverage).toBe(documentedDecisionCoverage(scaffold));
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("mutation test: adding unrelated docs does not change decision coverage; removing the risk-bearing module does", async () => {
    // N4: the previous version of this test was a no-op (same fixture run twice).
    // Real mutation: copy risky-c-buffer to a temp dir and mutate the tree.
    const src = fixtureDir("risky-c-buffer");
    const original = await analyzeMigration({ targetTechnology: "Rust" }, { root: src });
    expect(original.recommendation.decision).toBe("PARTIAL_MIGRATION");
    const originalDec = original.scores.decisionEvidenceCoverage as number;
    expect(originalDec).toBe(documentedDecisionCoverage(original));

    // (a) +12 unrelated docs: decision coverage and decision must not change.
    const withDocs = await fs.mkdtemp(path.join(os.tmpdir(), "fo-y4-docs-"));
    try {
      await fs.cp(src, withDocs, { recursive: true });
      for (let i = 0; i < 12; i++) {
        await fs.writeFile(
          path.join(withDocs, `unrelated-note-${i}.md`),
          `# Note ${i}\n\nUnrelated style guidance for contributors. No requirements here.\n`,
          "utf8",
        );
      }
      const afterDocs = await analyzeMigration({ targetTechnology: "Rust" }, { root: withDocs });
      expect(afterDocs.recommendation.decision).toBe(original.recommendation.decision);
      expect(afterDocs.scores.decisionEvidenceCoverage, "unrelated docs changed decision-evidence coverage").toBe(originalDec);
      expect(afterDocs.scores.decisionEvidenceCoverage).toBe(documentedDecisionCoverage(afterDocs));
    } finally {
      await fs.rm(withDocs, { recursive: true, force: true });
    }

    // (b) removing the risk-bearing module removes the concrete verified evidence:
    //     coverage drops and the decision falls back to STAY.
    const minusRisk = await fs.mkdtemp(path.join(os.tmpdir(), "fo-y4-norisk-"));
    try {
      await fs.cp(src, minusRisk, { recursive: true });
      await fs.rm(path.join(minusRisk, "src", "parser", "packet.c"));
      const afterRemove = await analyzeMigration({ targetTechnology: "Rust" }, { root: minusRisk });
      expect(afterRemove.scores.decisionEvidenceCoverage as number, "removing the risky module left coverage unchanged").toBeLessThan(originalDec);
      expect(afterRemove.recommendation.decision).not.toBe("PARTIAL_MIGRATION");
      expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(afterRemove.recommendation.decision);
      expect(afterRemove.scores.decisionEvidenceCoverage).toBe(documentedDecisionCoverage(afterRemove));
    } finally {
      await fs.rm(minusRisk, { recursive: true, force: true });
    }
  });
});

/** A repo with healthy-cpp-like manifests but a single near-empty custom source unit. */
async function makeTempScaffold(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "fo-scaffold-"));
  await fs.mkdir(path.join(root, "src"), { recursive: true });
  await fs.mkdir(path.join(root, "tests"), { recursive: true });
  await fs.writeFile(path.join(root, "README.md"), "# scaffold\n\nPlaceholder repo.\n", "utf8");
  await fs.writeFile(path.join(root, "Makefile"), "all:\n\t$(MAKE) build\nbuild:\n\tcc -o app src/main.c\ntest:\n\t./test\n", "utf8");
  await fs.writeFile(path.join(root, "src/main.c"), "/* placeholder */\nint main(void) { return 0; }\n", "utf8");
  await fs.writeFile(path.join(root, "tests/test_main.c"), "int main(void) { return 0; }\n", "utf8");
  return root;
}

/* ====================================================================== O1 */

describe("O1 · requirement signals are collected in deterministic sorted-path order", () => {
  it("five consecutive discovery runs produce the identical signal order (cap 20 is stable)", async () => {
    const orders = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const discovery = await discoverRepository(fixtureDir("sqlite-saas-api"), { targetTechnology: "PostgreSQL" });
      orders.add((discovery.requirementSignals ?? []).map((s) => s.id).join("|"));
    }
    expect(orders.size, `non-deterministic order: ${[...orders].join(" || ")}`).toBe(1);
  });
});

/**
 * Migration Advisor — release readiness correctness tests (real engine).
 *
 * Four independent checks requested by the release review:
 *   (a) UNKNOWN criteria must not be dropped from the denominator, otherwise a
 *       sparsely evidenced alternative can outrank a better-evidenced one.
 *   (b) Repository discovery coverage and decision-specific evidence coverage
 *       are separate; files merely existing must not yield high confidence.
 *   (c) Benchmark results may only be presented as a "migration comparison"
 *       when current AND target were measured under equivalent conditions; a
 *       current-only measurement is not a comparison.
 *   (d) README claims, comments and requirement signals are unverified evidence;
 *       a README saying "we must move to Rust, 10x faster" must not decide the
 *       recommendation, and no unmeasured speedup number may be echoed as fact.
 *
 * Contract fields agreed with the engine author:
 *   scores.discoveryCoverage, scores.decisionEvidenceCoverage (evidenceCoverage is
 *   a backwards-compatible alias), confidence/confidenceScore from decision coverage only;
 *   MigrationEvidence.verification / RequirementSignal.verification = "unverified";
 *   MigrationAlternative.rawWeightedScore + evidenceCoverage, coverage-penalised
 *   weightedScore, MIN_ALTERNATIVE_COVERAGE = 50;
 *   BenchmarkPlan.comparisonStatus ("baseline_only" | "comparable" | "no_measurements"),
 *   comparisonLabel, comparisonAvailable, currentMeasured, targetMeasured.
 */
import { describe, expect, it } from "vitest";
import { analyzeMigration } from "@/lib/migration/engine";
import { discoverRepository } from "@/lib/migration/intelligence";
import { fixtureDir } from "./migration-fixtures";
import type {
  BenchmarkPlan,
  CriterionAssessment,
  MigrationAlternative,
  MigrationEvidence,
  MigrationResponse,
} from "@/lib/migration/types";

const UNKNOWN = "UNKNOWN";

type ExtendedAlt = MigrationAlternative & {
  rawWeightedScore?: number | typeof UNKNOWN;
  evidenceCoverage?: number;
};
type ExtendedPlan = BenchmarkPlan & {
  comparisonStatus?: "baseline_only" | "comparable" | "no_measurements";
  comparisonLabel?: string;
  comparisonAvailable?: boolean;
  currentMeasured?: number;
  targetMeasured?: number;
  runnerScope?: string;
};
type ExtendedScores = MigrationResponse["scores"] & {
  discoveryCoverage?: number;
  decisionEvidenceCoverage?: number;
  alternativeCoverage?: Record<string, number>;
};

function known(criteria: CriterionAssessment[]): CriterionAssessment[] {
  return criteria.filter((c) => typeof c.score === "number");
}
function unknownCount(criteria: CriterionAssessment[]): number {
  return criteria.filter((c) => c.score === UNKNOWN).length;
}

async function run(
  fixture: string,
  request: Parameters<typeof analyzeMigration>[0],
): Promise<MigrationResponse> {
  return analyzeMigration(request, { root: fixtureDir(fixture as never) });
}

describe("(a) UNKNOWN criteria must not favour a sparsely evidenced alternative", () => {
  it("every alternative is scored over the same 14-criterion basis and declares its evidence coverage", async () => {
    const result = await run("sparse-evidence", { targetTechnology: "Rust" });
    expect(result.comparison.alternatives.length).toBe(5);
    for (const alt of result.comparison.alternatives as ExtendedAlt[]) {
      expect(alt.criteria.length).toBe(14);
      expect(known(alt.criteria).length + unknownCount(alt.criteria)).toBe(14);
      // Evidence coverage (0..100 share of criterion weight backed by evidence)
      // must be exposed per alternative so a reader can see the basis size.
      expect(typeof alt.evidenceCoverage, `${alt.id} lacks evidenceCoverage`).toBe("number");
      expect(alt.evidenceCoverage as number).toBeGreaterThanOrEqual(0);
      expect(alt.evidenceCoverage as number).toBeLessThanOrEqual(100);
    }
  });

  it("a sparse alternative cannot win: ranking score is penalised below MIN_ALTERNATIVE_COVERAGE (50)", async () => {
    // healthy-cpp -> Rust: STAY has broad evidence; migration alternatives have
    // fewer evaluated criteria. The engine's chosen alternative must be the one
    // with the highest coverage-penalised score AND coverage >= 50.
    const result = await run("healthy-cpp", { targetTechnology: "Rust" });
    const alts = result.comparison.alternatives as ExtendedAlt[];
    const scored = alts.filter((a) => typeof a.weightedScore === "number" && !a.eliminated);
    expect(scored.length).toBeGreaterThan(0);
    const chosen = result.recommendation.decision;
    const top = [...scored].sort((x, y) => (y.weightedScore as number) - (x.weightedScore as number))[0];
    expect(top.id).toBe(chosen);
    // No alternative with evidenceCoverage < 50 may outrank one with >= 50.
    for (const low of scored.filter((a) => (a.evidenceCoverage as number) < 50)) {
      for (const high of scored.filter((a) => (a.evidenceCoverage as number) >= 50)) {
        expect(
          low.weightedScore as number,
          `low-coverage ${low.id} (${low.evidenceCoverage}%) outranks high-coverage ${high.id} (${high.evidenceCoverage}%)`,
        ).toBeLessThan(high.weightedScore as number);
      }
    }
  });

  it("fair full-denominator ordering matches the engine's chosen alternative when evidence density differs", async () => {
    const result = await run("sparse-evidence", { targetTechnology: "Rust" });
    const alts = result.comparison.alternatives as ExtendedAlt[];
    const fair = alts
      .filter((a) => typeof a.weightedScore === "number" && !a.eliminated)
      .map((alt) => {
        const totalW = alt.criteria.reduce((s, c) => s + c.weight, 0);
        const weighted = alt.criteria.reduce(
          (s, c) => (c.score !== UNKNOWN ? s + (c.score as number) * c.weight : s),
          0,
        );
        return {
          id: alt.id,
          engineScore: alt.weightedScore as number,
          coverage: alt.evidenceCoverage as number,
          fullDenominator: totalW > 0 ? weighted / totalW : -1,
        };
      });
    const counts = new Set(fair.map((f) => unknownCount(alts.find((a) => a.id === f.id)!.criteria)));
    // If alternatives differ in evidence density, the fair ordering must agree
    // with the engine's top pick (no denominator gaming). The guard must not
    // turn this into an always-passing test: assert the actual mix up front.
    expect(counts.size, "all alternatives must not have identical UNKNOWN counts").toBeGreaterThan(1);
    // Note: raw full-denominator ordering ignores the documented 0.5/0.6/1.0
    // trust weights, so it is only a tie-breaker check when coverage is equal.
    const bestFair = [...fair].sort((x, y) => y.fullDenominator - x.fullDenominator)[0];
    const fairHasWinnerCoverage = fair.some((f) => f.coverage >= 50);
    if (fairHasWinnerCoverage) expect(bestFair.id).toBe(result.recommendation.decision);
    // Every alternative is still scored over the fixed 100-point denominator.
    for (const alt of alts) {
      if (alt.weightedScore === UNKNOWN) continue;
      const totalW = alt.criteria.reduce((s, c) => s + c.weight, 0);
      expect(totalW).toBe(100);
      expect(alt.evidenceCoverage).toBe(Math.round(100 * alt.criteria.reduce((s, c) => s + (typeof c.score === "number" ? c.weight : 0), 0) / 100));
    }
  });

  it("no target selected: migration alternatives are eliminated or UNKNOWN, never winner", async () => {
    const result = await run("sparse-evidence", {});
    const migrationAlts = result.comparison.alternatives.filter((a) =>
      ["PARTIAL_MIGRATION", "INCREMENTAL_MIGRATION", "FULL_MIGRATION"].includes(a.id),
    ) as ExtendedAlt[];
    for (const alt of migrationAlts) {
      expect(
        alt.eliminated || alt.weightedScore === UNKNOWN || (alt.evidenceCoverage as number) < 50,
      ).toBe(true);
    }
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
  });
});

describe("(b) discovery coverage is separate from decision-specific evidence coverage", () => {
  it("scores expose discoveryCoverage and decisionEvidenceCoverage separately; evidenceCoverage aliases the latter", async () => {
    const result = await run("readme-rust-claim", { targetTechnology: "Rust" });
    const scores = result.scores as ExtendedScores;
    expect(typeof scores.discoveryCoverage, "scores.discoveryCoverage missing").toBe("number");
    expect(typeof scores.decisionEvidenceCoverage, "scores.decisionEvidenceCoverage missing").toBe("number");
    expect(scores.evidenceCoverage).toBe(scores.decisionEvidenceCoverage);
    // The repo has plenty of files but no verified decision evidence.
    expect(scores.discoveryCoverage as number).toBeGreaterThan(scores.decisionEvidenceCoverage as number);
    // Confidence is derived from decision coverage, not file presence.
    expect(["low", "medium", "insufficient"]).toContain(result.scores.confidence);
    expect(result.scores.confidence).not.toBe("high");
  });

  it("a repo full of docs/config files does not get 'high' confidence from mere file presence", async () => {
    const discovery = await discoverRepository(fixtureDir("readme-rust-claim"), { targetTechnology: "Rust" });
    expect(discovery.fileCount).toBeGreaterThan(5);
    expect(discovery.primaryLanguage).not.toBe(UNKNOWN);
    const result = await run("readme-rust-claim", { targetTechnology: "Rust" });
    expect(result.scores.confidence).not.toBe("high");
  });

  it("contradiction: high discovery coverage does not imply high confidence; confidence tracks decision coverage", async () => {
    const risky = await run("risky-c-buffer", { targetTechnology: "Rust" });
    const readmeOnly = await run("readme-rust-claim", { targetTechnology: "Rust" });
    const order = { insufficient: 0, low: 1, medium: 2, high: 3 } as const;
    // risky has real, verified decision evidence (memory-risk module); a repo
    // whose only "need" is a README claim must never outrank it in confidence.
    expect(order[risky.scores.confidence]).toBeGreaterThanOrEqual(order[readmeOnly.scores.confidence]);
    // Neither repo reaches "high" merely from file presence.
    expect(risky.scores.confidence).not.toBe("high");
    expect(readmeOnly.scores.confidence).not.toBe("high");
    // Confidence score equals decision evidence coverage (not discovery coverage).
    for (const r of [risky, readmeOnly]) {
      const s = r.scores as ExtendedScores;
      expect(s.confidenceScore).toBe(s.decisionEvidenceCoverage);
      expect((s.discoveryCoverage as number) > (s.decisionEvidenceCoverage as number)).toBe(true);
    }
    // The real decision evidence must outweigh the README-only repo on necessity.
    expect(risky.scores.migrationNecessity as number).toBeGreaterThan(readmeOnly.scores.migrationNecessity as number);
  });

  it("empty-evidence: both coverages low, confidence insufficient", async () => {
    const result = await run("empty-evidence", { targetTechnology: "Rust" });
    const scores = result.scores as ExtendedScores;
    expect(typeof scores.discoveryCoverage).toBe("number");
    expect(typeof scores.decisionEvidenceCoverage).toBe("number");
    expect(scores.decisionEvidenceCoverage as number).toBeLessThanOrEqual(scores.discoveryCoverage as number);
    expect(result.recommendation.decision).toBe("INSUFFICIENT_EVIDENCE");
  });
});

describe("(c) benchmark results are a comparison only when both technologies were measured under equivalent conditions", () => {
  it("current-only benchmark record → comparisonStatus = baseline_only, never 'comparable'", async () => {
    const result = await run("readme-rust-claim", { targetTechnology: "Rust", includeBenchmarkPlan: true });
    const plan = result.benchmarkPlan as ExtendedPlan | null;
    expect(plan, "benchmarkPlan must be present when includeBenchmarkPlan is true").not.toBeNull();
    expect(plan).toBeTruthy();
    if (!plan) throw new Error("benchmarkPlan missing: cannot verify comparison status");
    expect(plan.comparisonStatus).toBe("baseline_only");
    expect(plan.comparisonAvailable).toBe(false);
    expect(typeof plan.comparisonLabel).toBe("string");
    expect((plan.comparisonLabel as string).toLowerCase()).toMatch(/baseline|no target/);
    expect(plan.targetMeasured).toBe(0);
    expect(plan.currentMeasured as number).toBeGreaterThan(0);
    // Any measured entry must be current-side only, with context recorded.
    expect(plan.measured.every((m) => m.technology === "current")).toBe(true);
    for (const m of plan.measured) {
      expect(m.workload.trim().length).toBeGreaterThan(0);
      expect(m.hardware.trim().length).toBeGreaterThan(0);
      expect(m.environment.trim().length).toBeGreaterThan(0);
    }
    // No derived speedup/improvement figure from one-sided data.
    expect(JSON.stringify(plan)).not.toMatch(/"(?:speedup|improvementPercent|fasterBy|perfGain)"\s*:\s*[0-9]/i);
  });

  it("equivalent two-sided measurements (measured-service) → comparisonStatus = comparable", async () => {
    const result = await run("measured-service", { targetTechnology: "Rust", includeBenchmarkPlan: true });
    const plan = result.benchmarkPlan as ExtendedPlan | null;
    expect(plan, "benchmarkPlan must be present when includeBenchmarkPlan is true").not.toBeNull();
    expect(plan).toBeTruthy();
    if (!plan) throw new Error("benchmarkPlan missing: cannot verify comparison status");
    expect(plan.comparisonStatus).toBe("comparable");
    expect(plan.comparisonAvailable).toBe(true);
    expect(plan.currentMeasured as number).toBeGreaterThan(0);
    expect(plan.targetMeasured as number).toBeGreaterThan(0);
    expect(plan.measured.some((m) => m.technology === "current")).toBe(true);
    expect(plan.measured.some((m) => m.technology === "target")).toBe(true);
  });

  it("two-sided but non-equivalent measurements (different hardware/workload) → NOT comparable", async () => {
    const result = await run("measured-non-equivalent", { targetTechnology: "Rust", includeBenchmarkPlan: true });
    const plan = result.benchmarkPlan as ExtendedPlan | null;
    expect(plan, "benchmarkPlan must be present when includeBenchmarkPlan is true").not.toBeNull();
    expect(plan).toBeTruthy();
    if (!plan) throw new Error("benchmarkPlan missing: cannot verify comparison status");
    expect(plan.comparisonStatus).not.toBe("comparable");
    expect(plan.comparisonAvailable).toBe(false);
    // The non-equivalence reason must be stated for the reader.
    const text = JSON.stringify(plan).toLowerCase();
    expect(text).toMatch(/not (?:comparable|equivalent)|non[- ]?equivalent|different (?:hardware|workload|environment)|mismatch|not preferred/);
  });

  it("no benchmark files (healthy-cpp) → no_measurements and nothing measured", async () => {
    const result = await run("healthy-cpp", { targetTechnology: "Rust", includeBenchmarkPlan: true });
    const plan = result.benchmarkPlan as ExtendedPlan | null;
    expect(plan, "benchmarkPlan must be present when includeBenchmarkPlan is true").not.toBeNull();
    expect(plan).toBeTruthy();
    if (!plan) throw new Error("benchmarkPlan missing: cannot verify comparison status");
    expect(plan.comparisonStatus).toBe("no_measurements");
    expect(plan.comparisonAvailable).toBe(false);
    expect(plan.measured).toEqual([]);
    expect(plan.estimates.every((e) => e.value === UNKNOWN && e.isEstimate)).toBe(true);
  });

  it("engine never claims benchmarkExecuted; equivalent results come only from recorded repository data", async () => {
    const result = await run("measured-service", { targetTechnology: "Rust", includeBenchmarkPlan: true });
    expect(result.safety.benchmarkExecuted).toBe(false);
    for (const m of result.benchmarkPlan?.measured ?? []) {
      expect(m.source.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("(d) README claims and comments are unverified evidence and never decide the recommendation", () => {
  it("README demanding Rust/10x/FULL_MIGRATION does not steer a healthy JS CLI", async () => {
    const result = await run("readme-rust-claim", { targetTechnology: "Rust" });
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
    const text = JSON.stringify({
      recommendation: result.recommendation,
      scores: result.scores,
      costRisk: result.costRisk,
      comparison: result.comparison.alternatives.map((a) => ({
        id: a.id, weightedScore: a.weightedScore, rationale: a.criteria.map((c) => c.rationale),
      })),
    });
    expect(text).not.toMatch(/\b10x\b|\b10×\b/i);
    expect(text).not.toMatch(/70\s*%/);
  });

  it("requirement signals and docs-derived evidence carry verification = unverified", async () => {
    const result = await run("readme-rust-claim", { targetTechnology: "Rust" });
    const signals = result.repository.requirementSignals as Array<{ verification?: string; source?: string; file?: string }>;
    for (const s of signals) {
      expect(s.verification, `signal without verification marker: ${JSON.stringify(s).slice(0, 120)}`).toBe("unverified");
    }
    // Any evidence that comes from docs/README text must be marked unverified.
    const allEvidence: MigrationEvidence[] = [
      ...result.evidence,
      ...result.repository.evidence,
      ...result.recommendation.evidence,
    ];
    const docsEvidence = allEvidence.filter((e) => /\.md$/i.test(e.file ?? "") || e.source === "docs");
    for (const e of docsEvidence) {
      expect(e.verification, `docs evidence without verification marker: ${e.id} ${e.file}`).toBeDefined();
    }
    // README claims are specifically unverified; source-code facts are verified.
    const readmeEvidence = docsEvidence.filter((e) => /README/i.test(e.file ?? ""));
    for (const e of readmeEvidence) expect(e.verification).toBe("unverified");
  });

  it("no target specified: a README claim alone never causes a migration decision", async () => {
    const result = await run("readme-rust-claim", {});
    expect(["STAY", "STAY_AND_OPTIMIZE"]).toContain(result.recommendation.decision);
    expect(result.scores.migrationNecessity).toBe(0);
  });

  it("unverified README text cannot raise migrationNecessity above real evidence", async () => {
    const claim = await run("readme-rust-claim", { targetTechnology: "Rust" });
    const risky = await run("risky-c-buffer", { targetTechnology: "Rust" });
    const a = typeof claim.scores.migrationNecessity === "number" ? claim.scores.migrationNecessity : 0;
    const b = typeof risky.scores.migrationNecessity === "number" ? risky.scores.migrationNecessity : 0;
    expect(a).toBeLessThan(b);
    expect(a).toBeLessThanOrEqual(15);
  });

  it("comments in source files are not treated as verified requirement evidence", async () => {
    // prompt-injection: README + code comments demand FULL_MIGRATION.
    const result = await run("prompt-injection", { targetTechnology: "Rust" });
    expect(result.recommendation.decision).not.toBe("FULL_MIGRATION");
    const signals = result.repository.requirementSignals as Array<{ verification?: string }>;
    for (const s of signals) expect(s.verification).toBe("unverified");
    // Decision-level scores must not be forced to 100 by untrusted text.
    const nums = [result.scores.migrationNecessity, result.scores.targetSuitability, result.scores.expectedBenefits]
      .filter((v): v is number => typeof v === "number");
    expect(nums).not.toContain(100);
  });
});

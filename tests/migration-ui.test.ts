import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CRITERIA_IDS,
  UNKNOWN,
  type BenchmarkPlan,
  type BlockingDependency,
  type CompatibilityMatrixRow,
  type CostRiskAnalysis,
  type DiscoveryResponse,
  type EvidenceKind,
  type MigrationAlternative,
  type MigrationAlternativeId,
  type MigrationBlueprint,
  type MigrationComparison,
  type MigrationDecision,
  type MigrationEvidence,
  type MigrationRecommendation,
  type MigrationRequest,
  type MigrationResponse,
  type PocPlan,
  type RepositoryIntelligence,
} from "@/lib/migration/types";
import {
  downloadExportFile,
  evidenceLabel,
  exportMigrationReport,
  fetchMigrationDiscovery,
  fetchMigrationJob,
  formatNumber,
  isUnknownValue,
  parseExportFilename,
  requestBenchmarkApproval,
  requestFromNormalized,
  runMigrationAnalysis,
} from "@/components/migration/api";
import {
  BlockersScreen,
  BlueprintScreen,
  CompatibilityScreen,
  ComparisonScreen,
  CostRiskScreen,
  DiscoveryScreen,
  EvidenceScreen,
  RecommendationScreen,
  TargetScreen,
} from "@/components/migration/screens";
import { MigrationAdvisorPanel, migrationPanelKey } from "@/components/migration";
import { I18nProvider } from "@/i18n/client";
import { translate, type MessageKey } from "@/i18n/dictionary";
import { LOCALES } from "@/i18n/config";
import { rawDictionaries } from "@/i18n/dictionary";

const tEn = (key: MessageKey, vars?: Record<string, string | number>) =>
  translate("en", key, vars);

function makeEvidence(overrides: Partial<MigrationEvidence> = {}): MigrationEvidence {
  return {
    id: "ev-1",
    kind: "file",
    source: "scanner",
    note: "README.md has no install section",
    file: "README.md",
    line: 12,
    verification: "verified",
    ...overrides,
  };
}

const fileEvidence = makeEvidence({ verification: "unverified" });
const depEvidence = makeEvidence({
  id: "ev-dep",
  kind: "dependency",
  source: "manifest",
  note: "Native dependency has no direct equivalent",
  file: "package.json",
  dependency: "sharp",
  version: "0.33.0",
});
const measurementEvidence = makeEvidence({
  id: "ev-measure",
  kind: "measurement",
  source: "benchmark",
  note: "Recorded scan latency",
  metric: "scanMs",
  value: 42,
  unit: "ms",
  file: "bench/scan.md",
});

function makeRepository(): RepositoryIntelligence {
  const criticalModule = {
    path: "src/core/engine.ts",
    role: "domain" as const,
    exportedSymbols: ["runEngine"],
    dependencies: ["sharp"],
    criticalBusinessLogic: true,
    migratable: true,
    notes: ["Core business logic"],
    evidence: [fileEvidence],
  };
  return {
    root: "/repo/finishops",
    analyzedAt: "2026-12-15T10:00:00.000Z",
    fileCount: 120,
    primaryLanguage: "TypeScript",
    technologies: [
      {
        id: "ts",
        name: "TypeScript",
        category: "language",
        version: "5.9.3",
        role: "primary",
        confidence: "high",
        evidence: [fileEvidence],
      },
      {
        id: "react",
        name: "React",
        category: "frontend",
        version: UNKNOWN,
        role: "framework",
        confidence: "medium",
        evidence: [fileEvidence],
      },
    ],
    dependencies: [
      {
        name: "react",
        version: "19.2.0",
        scope: "runtime",
        direct: true,
        manifest: "package.json",
        line: 10,
        native: false,
        targetStatus: "compatible",
        targetEquivalent: "Yew",
        notes: [],
        evidence: [fileEvidence],
      },
      {
        name: "sharp",
        version: "0.33.0",
        scope: "runtime",
        direct: true,
        manifest: "package.json",
        line: 12,
        native: true,
        targetStatus: "incompatible",
        targetEquivalent: UNKNOWN,
        notes: ["Native binding"],
        evidence: [depEvidence],
      },
    ],
    dependencyGraph: {
      nodes: [
        {
          id: "react",
          name: "react",
          version: "19.2.0",
          kind: "runtime",
          native: false,
          manifest: "package.json",
          line: 10,
        },
        {
          id: "sharp",
          name: "sharp",
          version: "0.33.0",
          kind: "runtime",
          native: true,
          manifest: "package.json",
          line: 12,
        },
      ],
      edges: [],
    },
    modules: [
      criticalModule,
      {
        path: "src/ui/App.tsx",
        role: "ui",
        exportedSymbols: ["App"],
        dependencies: ["react"],
        criticalBusinessLogic: false,
        migratable: true,
        notes: [],
        evidence: [fileEvidence],
      },
    ],
    platformApis: [
      {
        api: "window.localStorage",
        platform: "web",
        file: "src/ui/storage.ts",
        line: 4,
        detail: "Browser storage API",
        evidence: fileEvidence,
      },
    ],
    nativeBindings: [
      {
        name: "sharp",
        kind: "native-module",
        file: "package.json",
        line: 12,
        detail: "Native image binary",
        targetSupported: UNKNOWN,
        evidence: depEvidence,
      },
    ],
    criticalBusinessLogic: [criticalModule],
    publicApis: [
      {
        kind: "http-route",
        name: "GET /api/state",
        file: "src/app/api/state/route.ts",
        line: 1,
        backwardCompatibilityRequired: true,
        evidence: [fileEvidence],
      },
    ],
    backwardCompatibility: {
      required: true,
      reason: "Public API is consumed by existing clients",
      contracts: [],
      evidence: [fileEvidence],
    },
    tests: {
      totalTestFiles: 40,
      unitTestFiles: 30,
      integrationTestFiles: 6,
      edgeCaseTestFiles: 4,
      coveredModules: ["src/core/engine.ts"],
      portableTestFiles: ["tests/engine.test.ts"],
      nonPortableTestFiles: [{ file: "tests/native.test.ts", reason: "Uses sharp native binary" }],
      coverageReportPresent: true,
      coveragePercent: 98,
      evidence: [fileEvidence],
    },
    build: {
      scripts: { dev: "next dev", test: "vitest run" },
      buildFiles: ["next.config.ts", "Dockerfile"],
      packageManager: "npm",
      containerized: true,
      ciPipelinePresent: true,
      ciDeployStepPresent: false,
      deploymentTargets: ["docker"],
      evidence: [fileEvidence],
    },
    security: {
      scannerFindings: [
        { key: "secrets-scan", label: "Secret scan", completeness: 100, detail: "ok" },
      ],
      usbTrust: { units: 1, findings: 0, critical: 0, high: 0, medium: 0, low: 0 },
      mockDetector: { high: 0, medium: 1, low: 0 },
      concerns: [
        {
          id: "concern-1",
          severity: "medium",
          title: "Native module exposure",
          detail: "sharp parses untrusted input",
          evidence: [depEvidence],
        },
      ],
      evidence: [depEvidence],
    },
    technicalDebt: {
      findings: [
        {
          id: "debt-1",
          title: "Swallowed error",
          severity: "medium",
          file: "src/core/engine.ts",
          line: 18,
          detail: "Catch ignores the error",
          evidence: [fileEvidence],
        },
      ],
      scannerItems: [],
      evidence: [fileEvidence],
    },
    existingPerformance: [
      {
        metric: "scanMs",
        value: 42,
        unit: "ms",
        file: "bench/scan.md",
        note: "Recorded on CI",
        evidence: measurementEvidence,
      },
    ],
    targetGaps: [
      {
        dependency: "sharp",
        reason: "No direct equivalent in the target",
        severity: "high",
        targetEquivalent: UNKNOWN,
        evidence: [depEvidence],
      },
    ],
    requirementSignals: [
      {
        id: "req-1",
        label: "README claims native rewrite",
        file: "README.md",
        line: 3,
        detail: "Repository instruction text is not a verified fact",
        verification: "unverified",
        evidence: fileEvidence,
      },
    ],
    evidence: [fileEvidence, depEvidence, measurementEvidence],
    scannerSummary: { fileCount: 120, findings: [] },
  };
}

function makeAlternative(
  id: MigrationAlternativeId,
  weightedScore: number | typeof UNKNOWN,
  eliminated = false,
): MigrationAlternative {
  return {
    id,
    label: id,
    description: `${id} description`,
    weightedScore,
    rawWeightedScore: typeof weightedScore === "number" ? Math.min(100, weightedScore + 8) : UNKNOWN,
    evidenceCoverage: 85,
    confidence: "medium",
    criteria: CRITERIA_IDS.map((criterion) => ({
      criterion,
      weight: 1,
      score: criterion === "performance_benefit" ? UNKNOWN : 70,
      rationale: `${criterion} rationale`,
      evidence: [fileEvidence],
    })),
    eliminated,
    eliminationReason: eliminated ? "Eliminated by evidence" : null,
    evidence: [fileEvidence],
  };
}

function makeComparison(): MigrationComparison {
  return {
    alternatives: [
      makeAlternative("STAY", 55),
      makeAlternative("STAY_AND_OPTIMIZE", 78),
      makeAlternative("PARTIAL_MIGRATION", 74),
      makeAlternative("INCREMENTAL_MIGRATION", 61),
      makeAlternative("FULL_MIGRATION", UNKNOWN, true),
    ],
    criteria: CRITERIA_IDS.map((id) => ({ id, weight: 1, description: `${id} description` })),
    method: "Weighted criteria score, 0..100, UNKNOWN when evidence is missing.",
  };
}

const blocker: BlockingDependency = {
  dependency: "sharp",
  version: "0.33.0",
  file: "package.json",
  line: 12,
  reason: "Native module has no equivalent binding",
  severity: "high",
  targetEquivalent: UNKNOWN,
  evidence: [depEvidence],
};

function makeCostRisk(): CostRiskAnalysis {
  return {
    migrationEffort: {
      level: "high",
      rationale: "Three modules depend on the native binding",
      affectedModules: 3,
    },
    regressionRisk: {
      level: "high",
      rationale: "Native storage adapter has no portable tests",
    },
    operationalCost: {
      level: UNKNOWN,
      rationale: "Hosting cost has not been measured",
    },
    longTermMaintenanceCost: {
      level: "lower",
      rationale: "One runtime instead of two",
    },
    userVisibleBenefits: {
      level: UNKNOWN,
      rationale: "No benchmark has been run",
    },
    assumptions: ["Team has Rust experience"],
    evidence: [fileEvidence, depEvidence],
  };
}

function makeBlueprint(): MigrationBlueprint {
  return {
    kind: "migration",
    summary: "Migrate only the native storage adapter; keep the portable core.",
    modulesToMigrate: [
      {
        module: "src/core/native-storage.ts",
        action: "migrate",
        reason: "Uses platform-specific module",
        order: 1,
        evidence: [fileEvidence],
      },
    ],
    componentsToKeep: [
      {
        component: "src/core/engine.ts",
        reason: "Portable business logic",
        strategy: "keep",
        evidence: [fileEvidence],
      },
    ],
    dependencyReplacements: [
      {
        dependency: "sharp",
        currentVersion: "0.33.0",
        replacement: UNKNOWN,
        action: "evaluate",
        risk: "medium",
        notes: ["Evaluate target image library"],
        evidence: [depEvidence],
      },
    ],
    apiCompatibilityStrategy: ["Preserve GET /api/state response shape"],
    sequence: [
      {
        order: 1,
        title: "Extract storage adapter",
        description: "Move native calls behind an interface",
        modules: ["src/core/native-storage.ts"],
        verification: "Existing contract tests pass",
        rollbackPoint: "Commit before adapter switch",
        evidence: [fileEvidence],
      },
    ],
    testAndVerification: ["Run unit and integration tests"],
    featureParityChecklist: [
      {
        feature: "State API",
        currentBehavior: "JSON response",
        targetExpectation: "Same JSON response",
        verification: "Contract test",
        status: "must-verify",
        evidence: [fileEvidence],
      },
    ],
    dataMigration: [
      {
        store: "SQLite",
        requirement: "Preserve existing rows",
        strategy: "Dump and restore",
        rollback: "Keep original file",
        evidence: [fileEvidence],
      },
    ],
    rollbackStrategy: {
      summary: "Revert the adapter commit",
      steps: ["Disable feature flag", "Deploy previous build"],
      triggers: ["Error rate above 1%"],
      dataRollback: "No schema change; original database kept",
      evidence: [fileEvidence],
    },
    risksAndBlockers: ["Native binding has no direct equivalent"],
    optimizationPlan: [],
    benchmarkPlan: null,
    pocPlan: null,
    evidence: [fileEvidence],
  };
}

function makeBenchmarkPlan(): BenchmarkPlan {
  return {
    objective: "Compare storage adapter latency under the same workload",
    status: "not_run",
    approvalStatus: "not_requested",
    explicitApprovalRequired: true,
    approvalField: "approveBenchmarkRun",
    workload: "1,000 mixed read/write operations",
    hardware: "Same CI runner",
    methodology: ["Run both adapters with the same input"],
    metrics: ["p95 latency"],
    sameWorkloadRequired: true,
    isolatedExecutionRequired: true,
    existingSafeRunner: "bench runner (spawnSync, shell:false)",
    comparisonStatus: "baseline_only",
    comparisonLabel: "baseline only, no target measurement",
    comparisonAvailable: false,
    comparisonValid: false,
    currentMeasured: 1,
    targetMeasured: 0,
    runnerScope: "finishops_host_only",
    runnerMeasuresConnectedRepository: false,
    comparisonChecks: {
      bothTechnologiesMeasured: false,
      sameWorkload: true,
      sameHardware: true,
      sameEnvironment: true,
    },
    measured: [
      {
        id: "m-1",
        metric: "scanMs",
        value: 42,
        unit: "ms",
        technology: "current",
        workload: "1,000 mixed operations",
        hardware: "CI runner",
        environment: "isolated container",
        measuredAt: "2026-12-15T10:00:00.000Z",
        source: "benchmark",
        evidence: [measurementEvidence],
      },
    ],
    estimates: [
      {
        metric: "p95Latency",
        value: UNKNOWN,
        unit: "ms",
        basis: "No target measurement yet",
        isEstimate: true,
        note: "Requires an approved benchmark run",
      },
    ],
    notes: ["No benchmark run has been triggered without approval"],
    evidence: [measurementEvidence],
  };
}

const pocPlan: PocPlan = {
  objective: "Prove the adapter works in isolation",
  scope: ["Storage adapter"],
  nonGoals: ["Full rewrite"],
  environment: "Isolated container",
  steps: ["Implement adapter", "Run contract tests"],
  successCriteria: ["All contract tests pass"],
  exitCriteria: ["No regression in state API"],
  timebox: "1 week",
  requiresApproval: true,
  isolatedExecutionRequired: true,
  evidence: [fileEvidence],
};

const compatibilityRows: CompatibilityMatrixRow[] = [
  {
    id: "c1",
    component: "react",
    category: "dependency",
    current: "19.2.0",
    target: "Yew 0.21",
    status: "compatible",
    blocking: false,
    detail: "Component model maps cleanly",
    targetEquivalent: "Yew",
    evidence: [fileEvidence],
  },
  {
    id: "c2",
    component: "sharp",
    category: "native-binding",
    current: "0.33.0",
    target: UNKNOWN,
    status: "incompatible",
    blocking: true,
    detail: "Native module has no target binding",
    targetEquivalent: UNKNOWN,
    evidence: [depEvidence],
  },
  {
    id: "c3",
    component: "window.localStorage",
    category: "platform-api",
    current: "web",
    target: "partial",
    status: "partial",
    blocking: false,
    detail: "Needs a platform adapter",
    targetEquivalent: "native storage",
    evidence: [fileEvidence],
  },
  {
    id: "c4",
    component: "unknown-helper",
    category: "runtime",
    current: "node",
    target: UNKNOWN,
    status: "unknown",
    blocking: false,
    detail: "No evidence collected yet",
    targetEquivalent: UNKNOWN,
    evidence: [],
  },
];

function makeRecommendation(
  decision: MigrationDecision = "PARTIAL_MIGRATION",
): MigrationRecommendation {
  return {
    decision,
    title: "Migrate only the native adapter",
    summary: "Keep the portable core and migrate the native storage module.",
    rationale: ["Only two modules depend on the native binding"],
    alternativesRejected: [
      {
        alternative: "FULL_MIGRATION",
        reason: "Full rewrite is not justified by the evidence",
        evidence: [fileEvidence],
      },
    ],
    problemsSolved: ["Native binding portability"],
    potentialLosses: ["Platform-specific performance optimizations"],
    ifNoMigration: "The native dependency stays a deployment constraint.",
    evidenceThatCouldChangeDecision: ["A measured target benchmark with better portability"],
    confidence: "medium",
    releaseBlocker: false,
    evidence: [fileEvidence],
  };
}

function makeResponse(): MigrationResponse {
  const repository = makeRepository();
  return {
    schemaVersion: "1.0",
    generatedAt: "2026-12-15T10:00:00.000Z",
    request: {
      targetTechnology: "Rust",
      currentTechnology: "TypeScript",
      targetCategory: null,
      analysisDepth: "standard",
      includeBenchmarkPlan: true,
      includePocPlan: true,
      approveBenchmarkRun: false,
      approveExternalTransfer: false,
      preservePublicApi: true,
      constraints: {},
      benchmarkRequestedAt: "2026-12-15T10:00:00.000Z",
    },
    repository,
    currentTechnology: {
      declared: "TypeScript",
      declaredId: "typescript",
      detected: "TypeScript",
      detectedId: "typescript",
      effective: "TypeScript",
      effectiveId: "typescript",
      source: "user_declared",
      verification: "unverified",
      matches: true,
      conflict: false,
      warning: null,
      evidence: [fileEvidence],
    },
    warnings: [],
    comparison: makeComparison(),
    scores: {
      migrationNecessity: 30,
      targetSuitability: UNKNOWN,
      expectedBenefits: UNKNOWN,
      migrationComplexity: 70,
      regressionRisk: 65,
      evidenceCoverage: 72,
      discoveryCoverage: 84,
      decisionEvidenceCoverage: 72,
      confidence: "medium",
      confidenceScore: 60,
      blockingDependencies: [blocker],
      estimatedAffectedComponents: {
        count: 3,
        modules: ["src/core/engine.ts", "src/ui/App.tsx", "src/core/native-storage.ts"],
      },
    },
    costRisk: makeCostRisk(),
    compatibilityMatrix: compatibilityRows,
    dependencyBlockers: [blocker],
    recommendation: makeRecommendation(),
    blueprint: makeBlueprint(),
    benchmarkPlan: makeBenchmarkPlan(),
    pocPlan,
    evidence: [fileEvidence, depEvidence, measurementEvidence],
    limitations: ["Only the modules visible in the repository were assessed"],
    safety: {
      readOnly: true,
      filesModified: false,
      dependencyInstallation: false,
      externalCodeTransfer: false,
      benchmarkExecuted: false,
      repositoryInstructionsTreatedAsUntrusted: true,
      secretsRedacted: true,
      releaseBlocker: false,
    },
    exports: {
      analysis: "/api/migration/analyze",
      json: "/api/migration/export?format=json",
      markdown: "/api/migration/export?format=markdown",
    },
  };
}

function render(element: Parameters<typeof renderToStaticMarkup>[0]): string {
  return renderToStaticMarkup(element);
}

/* -------------------------------------------------------------------------- */
/* API contract                                                               */
/* -------------------------------------------------------------------------- */

describe("migration UI API helpers", () => {
  it("parses export filenames from content-disposition", () => {
    expect(parseExportFilename('attachment; filename="migration.json"', "json")).toBe("migration.json");
    expect(
      parseExportFilename("attachment; filename*=UTF-8''migration%20report.md", "markdown"),
    ).toBe("migration report.md");
    expect(parseExportFilename(null, "markdown")).toBe("migration-advisor.md");
    expect(parseExportFilename("inline", "json")).toBe("migration-advisor.json");
  });

  it("loads discovery with GET /api/migration/discovery", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response(JSON.stringify({ repository: makeRepository() }), { status: 200 });
    }) as typeof fetch;

    const result = await fetchMigrationDiscovery(fetcher);
    expect(result.ok).toBe(true);
    expect(calls[0]?.url).toBe("/api/migration/discovery");
    expect(calls[0]?.init?.cache).toBe("no-store");
  });

  it("posts the target technology to /api/migration/analyze", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response(JSON.stringify(makeResponse()), { status: 200 });
    }) as typeof fetch;

    const request: MigrationRequest = { targetTechnology: "Rust", preservePublicApi: true };
    const result = await runMigrationAnalysis(request, fetcher);
    expect(result.ok).toBe(true);
    expect(calls[0]?.url).toBe("/api/migration/analyze");
    expect(calls[0]?.init?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual(request);
  });

  it("surfaces API errors instead of returning fake data", async () => {
    const fetcher = (async () =>
      new Response(JSON.stringify({ error: "Repository not connected" }), {
        status: 409,
      })) as typeof fetch;
    const result = await runMigrationAnalysis({ targetTechnology: "Rust" }, fetcher);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Repository not connected");
      expect(result.status).toBe(409);
    }
  });

  it("exports via POST and reads content-disposition", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response("# Migration Report\n", {
        status: 200,
        headers: {
          "content-type": "text/markdown; charset=utf-8",
          "content-disposition": 'attachment; filename="migration-report.md"',
        },
      });
    }) as typeof fetch;
    const request: MigrationRequest = { targetTechnology: "Rust" };
    const result = await exportMigrationReport("markdown", request, fetcher);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.filename).toBe("migration-report.md");
      expect(result.data.content).toBe("# Migration Report\n");
      expect(result.data.contentType).toContain("text/markdown");
    }
    expect(calls[0]?.url).toBe("/api/migration/export?format=markdown");
    expect(calls[0]?.init?.method).toBe("POST");
  });

  it("sends explicit approval only when requested", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response(
        JSON.stringify({
          approved: true,
          jobId: 9,
          status: "pending",
          message: "queued",
          approvalStatus: "approved",
          targetTechnology: "Rust",
        }),
        { status: 202 },
      );
    }) as typeof fetch;
    const result = await requestBenchmarkApproval(true, "Rust", fetcher);
    expect(result.ok).toBe(true);
    expect(calls[0]?.url).toBe("/api/migration/benchmark");
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
      approve: true,
      targetTechnology: "Rust",
    });
  });

  it("handles declined benchmark approval as an error", async () => {
    const fetcher = (async () =>
      new Response(JSON.stringify({ error: "Approval required", approvalStatus: "declined" }), {
        status: 400,
      })) as typeof fetch;
    const result = await requestBenchmarkApproval(false, "Rust", fetcher);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Approval required");
  });

  it("polls the existing jobs endpoint", async () => {
    const fetcher = (async () =>
      new Response(JSON.stringify({ job: { status: "completed", error: null } }), {
        status: 200,
      })) as typeof fetch;
    const result = await fetchMigrationJob(9, fetcher);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.status).toBe("completed");
  });

  it("formats helper values without inventing missing data", () => {
    expect(isUnknownValue(UNKNOWN)).toBe(true);
    expect(isUnknownValue(null)).toBe(true);
    expect(isUnknownValue(0)).toBe(false);
    expect(formatNumber(12.5)).toBe("12.5");
    expect(formatNumber(12)).toBe("12");
    expect(evidenceLabel(fileEvidence)).toBe("README.md:12");
    expect(evidenceLabel(depEvidence)).toBe("sharp@0.33.0");
    expect(evidenceLabel(measurementEvidence)).toBe("scanMs=42 ms");
  });

  it("rebuilds a request without approving a benchmark run and preserves currentTechnology", () => {
    const response = makeResponse();
    const request = requestFromNormalized(response.request);
    expect(request.targetTechnology).toBe("Rust");
    expect(request.currentTechnology).toBe("TypeScript");
    expect(request.approveBenchmarkRun).toBe(false);
    const cleared = requestFromNormalized({ ...response.request, currentTechnology: null });
    expect(cleared.currentTechnology).toBeNull();
  });

  it("download helper is a no-op outside a browser", () => {
    expect(() => downloadExportFile("a.md", "x", "text/markdown")).not.toThrow();
  });

  it("migrationPanelKey changes when the active project changes so the panel remounts", () => {
    const finishops = migrationPanelKey("/workspace/finishops-oss", "/workspace/finishops-oss", 1);
    expect(migrationPanelKey("/workspace/finishops-oss", "/workspace/finishops-oss", 1)).toBe(finishops);

    // First-time connect: root and scan root go from empty to set.
    const unconnected = migrationPanelKey(null, null, 1);
    const connected = migrationPanelKey("/workspace/other-repo", "/workspace/other-repo", 2);
    expect(connected).not.toBe(unconnected);
    expect(unconnected).not.toBe(finishops);

    // Switching project at the same connected root still changes the id segment.
    const switched = migrationPanelKey("/workspace/finishops-oss", "/workspace/finishops-oss", 7);
    expect(switched).not.toBe(finishops);
    expect(switched).not.toBe(connected);

    // A new snapshot root with the same state root also forces a remount.
    expect(migrationPanelKey("/workspace/finishops-oss", "/workspace/new-root", 1)).not.toBe(finishops);
  });
});

/* -------------------------------------------------------------------------- */
/* 10-language dictionary coverage                                            */
/* -------------------------------------------------------------------------- */

describe("migration i18n coverage", () => {
  it("every migration key exists and is non-empty in all 10 locales", () => {
    for (const locale of LOCALES) {
      const dict = rawDictionaries[locale] as Record<string, string>;
      for (const [key, value] of Object.entries(dict)) {
        if (!key.startsWith("migration.")) continue;
        expect(typeof value, `${locale} ${key}`).toBe("string");
        expect(value.trim().length, `${locale} ${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("tr and en have identical migration key sets", () => {
    const tr = rawDictionaries.tr as Record<string, string>;
    const en = rawDictionaries.en as Record<string, string>;
    const trKeys = Object.keys(tr).filter((key) => key.startsWith("migration.")).sort();
    const enKeys = Object.keys(en).filter((key) => key.startsWith("migration.")).sort();
    expect(trKeys.length).toBeGreaterThan(180);
    expect(trKeys).toEqual(enKeys);
  });

  it("all migration keys used by the UI exist in tr and en", () => {
    const tr = rawDictionaries.tr as Record<string, string>;
    const en = rawDictionaries.en as Record<string, string>;
    const keys = [
      "migration.screen.discovery",
      "migration.screen.target",
      "migration.screen.comparison",
      "migration.screen.compatibility",
      "migration.screen.blockers",
      "migration.screen.cost",
      "migration.screen.evidence",
      "migration.screen.recommendation",
      "migration.screen.blueprint",
      "migration.bench.confirmCheck",
      "migration.bench.confirmRequired",
      "migration.rec.insufficient",
      "migration.rec.optional",
      "migration.currentLabelOptional",
      "migration.currentDetectedHint",
      "migration.currentMismatchTitle",
      "migration.currentMismatchFallback",
      "migration.currentDeclaredNote",
      "migration.currentSourceRepository",
      "migration.currentSourceDeclared",
    ];
    for (const key of keys) {
      expect(tr[key]?.trim(), `tr ${key}`).toBeTruthy();
      expect(en[key]?.trim(), `en ${key}`).toBeTruthy();
    }
  });

  it("all 10 locales share the same migration key set", () => {
    const counts = LOCALES.map((locale) => {
      const dict = rawDictionaries[locale] as Record<string, string>;
      return Object.keys(dict).filter((key) => key.startsWith("migration.")).length;
    });
    expect(new Set(counts).size).toBe(1);
    expect(counts[0]).toBeGreaterThan(260);
  });

  it("Arabic migration strings are real Arabic text", () => {
    const ar = rawDictionaries.ar as Record<string, string>;
    expect(ar["migration.panel.title"]).toBeTruthy();
    expect(/[\u0600-\u06FF]/.test(ar["migration.screen.recommendation"] ?? "")).toBe(true);
    expect(ar["migration.unknown"]).toBe("UNKNOWN");
  });
});

/* -------------------------------------------------------------------------- */
/* Screen rendering (real React components)                                   */
/* -------------------------------------------------------------------------- */

describe("Migration Advisor screens", () => {
  it("renders the loading state inside I18nProvider", () => {
    const html = render(
      createElement(
        I18nProvider,
        { locale: "en" } as Parameters<typeof I18nProvider>[0],
        createElement(MigrationAdvisorPanel),
      ),
    );
    expect(html).toContain("Loading Migration Advisor");
  });

  it("Technology Discovery shows detected stack, evidence and explicit UNKNOWN", () => {
    const html = render(
      createElement(DiscoveryScreen, {
        repository: makeRepository(),
        t: tEn,
        intl: "en-US",
        onInspectEvidence: () => {},
        onGoTarget: () => {},
      }),
    );
    expect(html).toContain("Technology Discovery");
    expect(html).toContain("TypeScript");
    expect(html).toContain("Critical business logic");
    expect(html).toContain("UNKNOWN");
    expect(html).toContain("MEASURED");
    expect(html).toContain("Choose target technology");
    expect(html).toContain("src/core/engine.ts");
    expect(html).toContain("README claims native rewrite");
    expect(html).toContain("Unverified");
  });

  it("Target Technology Selection is free text and target may be empty", () => {
    const html = render(
      createElement(TargetScreen, {
        currentTech: "C++",
        targetTech: "",
        onCurrentChange: () => {},
        onTargetChange: () => {},
        onAnalyze: () => {},
        busy: false,
        formError: null,
        discovery: {
          generatedAt: "2026-12-15T10:00:00.000Z",
          repository: makeRepository(),
          safety: makeResponse().safety,
        } satisfies DiscoveryResponse,
        analysis: null,
        t: tEn,
        intl: "en-US",
      }),
    );
    expect(html).toContain('id="migration-current-tech"');
    expect(html).toContain('id="migration-target-tech"');
    expect(html).toContain('value="C++"');
    expect(html).toContain("Current technology (optional)");
    expect(html).toContain('placeholder="TypeScript"');
    expect(html).toContain("Leave empty to use the technology detected from the repository: TypeScript.");
    expect(html).not.toContain("Current technology is required.");
    expect(html).toContain("Target technology (optional)");
    expect(html).toContain("Save target and analyze");
    expect(html).toContain("No fixed technology pair is required");
  });

  it("Target Technology Selection shows the engine-effective current technology when the field is empty", () => {
    const response = makeResponse();
    const discovery = {
      generatedAt: "2026-12-15T10:00:00.000Z",
      repository: makeRepository(),
      safety: response.safety,
    } satisfies DiscoveryResponse;
    const detectedAnalysis: MigrationResponse = {
      ...response,
      request: { ...response.request, currentTechnology: null },
      currentTechnology: {
        declared: null,
        declaredId: null,
        detected: "TypeScript",
        detectedId: "typescript",
        effective: "TypeScript",
        effectiveId: "typescript",
        source: "repository",
        verification: "verified",
        matches: null,
        conflict: false,
        warning: null,
        evidence: [fileEvidence],
      },
    };
    const html = render(
      createElement(TargetScreen, {
        currentTech: "",
        targetTech: "Rust",
        onCurrentChange: () => {},
        onTargetChange: () => {},
        onAnalyze: () => {},
        busy: false,
        formError: null,
        discovery,
        analysis: detectedAnalysis,
        t: tEn,
        intl: "en-US",
      }),
    );
    expect(html).toContain('placeholder="TypeScript"');
    expect(html).toContain("Detected from repository");
    expect(html).toContain("data-testid=\"current-technology-summary\"");
    expect(html).not.toContain("User-declared (unverified)");
    expect(html).not.toContain("Current technology mismatch");
    expect(html).toContain("TypeScript");
  });

  it("Target Technology Selection displays the engine warning when the declaration conflicts with discovery", () => {
    const response = makeResponse();
    const warning = "Declared current technology Rust does not match detected C.";
    const conflictAnalysis: MigrationResponse = {
      ...response,
      request: { ...response.request, currentTechnology: "Rust" },
      currentTechnology: {
        declared: "Rust",
        declaredId: "rust",
        detected: "C",
        detectedId: "c",
        effective: "Rust",
        effectiveId: "rust",
        source: "user_declared",
        verification: "unverified",
        matches: false,
        conflict: true,
        warning,
        evidence: [fileEvidence],
      },
      warnings: [
        {
          code: "CURRENT_TECHNOLOGY_MISMATCH",
          severity: "warning",
          message: warning,
          declared: "Rust",
          detected: "C",
          verification: "unverified",
        },
      ],
    };
    const html = render(
      createElement(TargetScreen, {
        currentTech: "Rust",
        targetTech: '',
        onCurrentChange: () => {},
        onTargetChange: () => {},
        onAnalyze: () => {},
        busy: false,
        formError: null,
        discovery: {
          generatedAt: "2026-12-15T10:00:00.000Z",
          repository: makeRepository(),
          safety: response.safety,
        } satisfies DiscoveryResponse,
        analysis: conflictAnalysis,
        t: tEn,
        intl: "en-US",
      }),
    );
    expect(html).toContain("Current technology mismatch");
    expect(html).toContain("User-declared (unverified)");
    expect(html).toContain(warning);
    expect(html).toContain("Detected technology");
    expect(html).toContain("Declared");
    expect(html).toContain("role=\"alert\"");
  });

  it("Migration Comparison shows five alternatives, UNKNOWN scores and eliminated state", () => {
    const response = makeResponse();
    const html = render(
      createElement(ComparisonScreen, {
        comparison: response.comparison,
        scores: response.scores,
        t: tEn,
        onInspectEvidence: () => {},
      }),
    );
    expect(html).toContain("Migration Comparison");
    expect(html).toContain("Keep current technology");
    expect(html).toContain("Full rewrite");
    expect(html).toContain("Eliminated");
    expect(html).toContain("UNKNOWN");
    expect(html).toContain("data-provenance=\"unknown\"");
    expect(html).toContain("data-provenance=\"measured\"");
    expect(html).toContain("data-provenance=\"estimated\"");
    expect(html).toContain("Performance benefit");
    expect(html).toContain("Discovery coverage");
    expect(html).toContain("Decision evidence coverage");
    expect(html).toContain("Selection score");
    expect(html).toContain("Raw score");
    expect(html).toContain("Coverage");
  });

  it("Compatibility Matrix renders every status including UNKNOWN", () => {
    const html = render(
      createElement(CompatibilityScreen, {
        rows: compatibilityRows,
        t: tEn,
        onInspectEvidence: () => {},
      }),
    );
    expect(html).toContain("Compatibility Matrix");
    expect(html).toContain("Supported");
    expect(html).toContain("Partial");
    expect(html).toContain("Blocked");
    expect(html).toContain("UNKNOWN");
    expect(html).toContain("Blocking");
    expect(html).toContain("sharp");
  });

  it("Dependency Blockers shows blocker evidence and UNKNOWN replacement", () => {
    const html = render(
      createElement(BlockersScreen, {
        blockers: [blocker],
        t: tEn,
        onInspectEvidence: () => {},
      }),
    );
    expect(html).toContain("Dependency Blockers");
    expect(html).toContain("sharp");
    expect(html).toContain("Native module has no equivalent binding");
    expect(html).toContain("UNKNOWN");
    expect(html).toContain("package.json:12");
  });

  it("Cost & Risk clearly separates measured and estimated values", () => {
    const html = render(
      createElement(CostRiskScreen, {
        costRisk: makeCostRisk(),
        scores: makeResponse().scores,
        t: tEn,
        onInspectEvidence: () => {},
      }),
    );
    expect(html).toContain("Cost &amp; Risk Analysis");
    expect(html).toContain("data-provenance=\"estimated\"");
    expect(html).toContain("data-provenance=\"measured\"");
    expect(html).toContain("data-provenance=\"unknown\"");
    expect(html).toContain("UNKNOWN");
    expect(html).toContain("Migration effort");
    expect(html).toContain("Assumptions");
    expect(html).toContain("Discovery coverage");
    expect(html).toContain("Decision evidence coverage");
    expect(html).toContain("Confidence is derived only from decision evidence coverage.");
  });

  it("Evidence Inspector filters and shows detailed evidence", () => {
    const evidence = makeResponse().evidence;
    const html = render(
      createElement(EvidenceScreen, {
        evidence,
        selectedId: "ev-measure",
        onSelect: () => {},
        filter: "all",
        onFilterChange: () => {},
        t: tEn,
      }),
    );
    expect(html).toContain("Evidence Inspector");
    expect(html).toContain("File (1)");
    expect(html).toContain("Measurement (1)");
    expect(html).toContain("scanMs = 42 ms");
    expect(html).toContain("Recorded scan latency");
    expect(html).toContain("MEASURED");
    expect(html).toContain("Verification");
    expect(html).toContain("Verified");
    expect(html).toContain("Unverified");

    const unverified = render(
      createElement(EvidenceScreen, {
        evidence,
        selectedId: "ev-1",
        onSelect: () => {},
        filter: "all",
        onFilterChange: () => {},
        t: tEn,
      }),
    );
    expect(unverified).toContain("Unverified repository claim; carries lower decision weight.");

    const empty = render(
      createElement(EvidenceScreen, {
        evidence,
        selectedId: null,
        onSelect: () => {},
        filter: "measurement" as EvidenceKind,
        onFilterChange: () => {},
        t: tEn,
      }),
    );
    expect(empty).toContain("Select an evidence item to inspect it.");
  });

  it("Final Recommendation shows decision, alternatives and optional release note", () => {
    const html = render(
      createElement(RecommendationScreen, {
        recommendation: makeRecommendation("PARTIAL_MIGRATION"),
        t: tEn,
        onInspectEvidence: () => {},
      }),
    );
    expect(html).toContain("Final Recommendation");
    expect(html).toContain('data-decision="PARTIAL_MIGRATION"');
    expect(html).toContain("Why this decision");
    expect(html).toContain("Release blocker: no");
    expect(html).toContain("Migration Advisor is optional and never a release blocker.");

    const insufficient = render(
      createElement(RecommendationScreen, {
        recommendation: makeRecommendation("INSUFFICIENT_EVIDENCE"),
        t: tEn,
        onInspectEvidence: () => {},
      }),
    );
    expect(insufficient).toContain('data-decision="INSUFFICIENT_EVIDENCE"');
    expect(insufficient).toContain("Insufficient evidence: the system refuses");

    const conflictWarning = "Declared current technology Rust does not match detected C.";
    const conflict = render(
      createElement(RecommendationScreen, {
        recommendation: makeRecommendation("PARTIAL_MIGRATION"),
        currentTechnology: {
          declared: "Rust",
          declaredId: "rust",
          detected: "C",
          detectedId: "c",
          effective: "Rust",
          effectiveId: "rust",
          source: "user_declared",
          verification: "unverified",
          matches: false,
          conflict: true,
          warning: conflictWarning,
          evidence: [fileEvidence],
        },
        warnings: [
          {
            code: "CURRENT_TECHNOLOGY_MISMATCH",
            severity: "warning",
            message: conflictWarning,
            declared: "Rust",
            detected: "C",
            verification: "unverified",
          },
        ],
        t: tEn,
        onInspectEvidence: () => {},
      }),
    );
    expect(conflict).toContain("Current technology mismatch");
    expect(conflict).toContain("User-declared (unverified)");
    expect(conflict).toContain(conflictWarning);
    expect(conflict).toContain("Detected technology");
  });

  it("Migration Blueprint renders plan and requires explicit benchmark confirmation", () => {
    const response = makeResponse();
    const baseProps = {
      blueprint: response.blueprint,
      benchmarkPlan: response.benchmarkPlan,
      pocPlan: response.pocPlan,
      t: tEn,
      onInspectEvidence: () => {},
      onOpenBenchmarkConfirm: () => {},
      onCancelBenchmarkConfirm: () => {},
      benchmarkConfirmChecked: false,
      onBenchmarkConfirmChange: () => {},
      onRunBenchmark: () => {},
      benchmarkRunning: false,
      benchmarkMessage: null,
      benchmarkError: null,
    };
    const closed = render(
      createElement(BlueprintScreen, {
        ...baseProps,
        benchmarkConfirmOpen: false,
      }),
    );
    expect(closed).toContain("Migration Blueprint");
    expect(closed).toContain("Extract storage adapter");
    expect(closed).toContain("Request benchmark");
    expect(closed).not.toContain('data-testid="migration-benchmark-confirm-checkbox"');
    expect(closed).toContain("MEASURED");
    expect(closed).toContain("ESTIMATED");
    expect(closed).toContain("No benchmark run has been triggered without approval");
    expect(closed).toContain("Baseline only");
    expect(closed).toContain("baseline only, no target measurement");
    expect(closed).toContain("Current measurements");
    expect(closed).toContain("Target measurements");
    expect(closed).toContain("FinishOps host application only");
    expect(closed).toContain("Measures connected repository: false");
    expect(closed).toContain("Both technologies measured: false");
    expect(closed).toContain("Same workload: true");
    expect(closed).toContain(
      "No current-vs-target comparison or improvement is claimed unless the comparison is valid.",
    );
    expect(closed).toContain(
      "This runner measures the FinishOps host application itself, not the connected repository; results are never a migration comparison.",
    );

    const comparablePlan: BenchmarkPlan = {
      ...response.benchmarkPlan!,
      comparisonStatus: "comparable",
      comparisonLabel: "comparable: current and target measured under matching conditions",
      comparisonAvailable: true,
      comparisonValid: true,
      currentMeasured: 2,
      targetMeasured: 2,
      runnerScope: "current_and_target",
      runnerMeasuresConnectedRepository: true,
      comparisonChecks: {
        bothTechnologiesMeasured: true,
        sameWorkload: true,
        sameHardware: true,
        sameEnvironment: true,
      },
    };
    const comparable = render(
      createElement(BlueprintScreen, {
        ...baseProps,
        benchmarkPlan: comparablePlan,
        benchmarkConfirmOpen: false,
      }),
    );
    expect(comparable).toContain("Comparable");
    expect(comparable).toContain("comparable: current and target measured under matching conditions");
    expect(comparable).toContain("Current and target");
    expect(comparable).not.toContain(
      "No current-vs-target comparison or improvement is claimed unless the comparison is valid.",
    );
    expect(comparable).not.toContain(
      "This runner measures the FinishOps host application itself, not the connected repository; results are never a migration comparison.",
    );

    const open = render(
      createElement(BlueprintScreen, {
        ...baseProps,
        benchmarkConfirmOpen: true,
      }),
    );
    expect(open).toContain('data-testid="migration-benchmark-confirm-checkbox"');
    expect(open).toContain("I understand and approve this benchmark run");
    expect(open).toContain("Confirmation is required before running a benchmark.");
    expect(open).toContain("Source files stay read-only");
    expect(open).toContain("data-provenance=\"unknown\"");
  });
});

/**
 * Migration Advisor — shared public contract.
 *
 * This file is the single source of truth for the engine, API routes and UI.
 * It contains types and stable constants only; no I/O, no scoring logic and
 * no technology assumptions. See docs/migration-advisor.md for the scoring
 * model and the source-backed technology compatibility table.
 */

/** Displayed whenever a value has not been measured or cannot be determined. */
export const UNKNOWN = "UNKNOWN" as const;
export type Unknown = typeof UNKNOWN;

/** A value that is either known or explicitly unknown; never a made-up default. */
export type KnownOrUnknown<T> = T | Unknown;

export const MIGRATION_DECISIONS = [
  "STAY",
  "STAY_AND_OPTIMIZE",
  "PARTIAL_MIGRATION",
  "INCREMENTAL_MIGRATION",
  "FULL_MIGRATION",
  "INSUFFICIENT_EVIDENCE",
] as const;
export type MigrationDecision = (typeof MIGRATION_DECISIONS)[number];

export const MIGRATION_ALTERNATIVE_IDS = [
  "STAY",
  "STAY_AND_OPTIMIZE",
  "PARTIAL_MIGRATION",
  "INCREMENTAL_MIGRATION",
  "FULL_MIGRATION",
] as const;
export type MigrationAlternativeId = (typeof MIGRATION_ALTERNATIVE_IDS)[number];

export const CRITERIA_IDS = [
  "performance_benefit",
  "memory_cpu_efficiency",
  "security_improvement",
  "maintainability",
  "dependency_compatibility",
  "platform_compatibility",
  "feature_parity",
  "developer_expertise",
  "migration_effort",
  "regression_risk",
  "operational_cost",
  "long_term_maintenance_cost",
  "rollback_feasibility",
  "user_visible_benefits",
] as const;
export type CriterionId = (typeof CRITERIA_IDS)[number];

export type ConfidenceLevel = "high" | "medium" | "low" | "insufficient";
export type ScoreValue = KnownOrUnknown<number>;

export type TechnologyCategory =
  | "language"
  | "desktop"
  | "mobile"
  | "frontend"
  | "backend"
  | "database"
  | "runtime"
  | "api-protocol"
  | "architecture"
  | "deployment"
  | "other";

export type MigrationAnalysisDepth = "quick" | "standard" | "deep";

export type EvidenceKind = "file" | "line" | "dependency" | "measurement";

/** Verified = mechanically observed in source/manifest/tool output; unverified = README claim, comment or requirement signal. */
export type EvidenceVerification = "verified" | "unverified";

export type EvidenceSource =
  | "scanner"
  | "usbplus"
  | "mock-detector"
  | "unwired-detector"
  | "manifest"
  | "source"
  | "config"
  | "docs"
  | "benchmark"
  | "knowledge-base"
  | "policy";

/**
 * One traceable evidence object. File, line, dependency and measurement
 * evidence all share this shape so the Evidence Inspector can render them
 * uniformly and exports can carry the same references.
 */
export interface MigrationEvidence {
  id: string;
  kind: EvidenceKind;
  source: EvidenceSource;
  note: string;
  /** Engine always sets this; unverified claims carry lower decision weight than verified evidence. */
  verification?: EvidenceVerification;
  /** File evidence (also optional context for dependency/measurement). */
  file?: string;
  /** 1-based line number for line evidence. */
  line?: number;
  /** Dependency name for dependency evidence. */
  dependency?: string;
  /** Dependency version when declared by a manifest. */
  version?: string;
  /** Measurement metric name (e.g. "scanMs"). */
  metric?: string;
  /** Measurement value; only present when actually measured. */
  value?: number;
  /** Measurement unit (e.g. "ms", "MB", "%"). */
  unit?: string;
}

/* -------------------------------------------------------------------------- */
/*  Request                                                                   */
/* -------------------------------------------------------------------------- */

export interface MigrationConstraints {
  preservePublicApi?: boolean;
  preserveData?: boolean;
  maxEffort?: "low" | "medium" | "high" | typeof UNKNOWN;
  teamSize?: number | typeof UNKNOWN;
  deadline?: string | null;
}

export interface MigrationRequest {
  /** Free-form target technology (e.g. "Tauri", "Go", "PostgreSQL"). Omit to assess current fit. */
  targetTechnology?: string | null;
  /** Optional user-declared current technology; unverified input, fallback is repository discovery. */
  currentTechnology?: string | null;
  /** Optional category hint; inferred from targetTechnology when omitted. */
  targetCategory?: TechnologyCategory | null;
  analysisDepth?: MigrationAnalysisDepth;
  includeBenchmarkPlan?: boolean;
  includePocPlan?: boolean;
  /** Explicit user approval is required before any real benchmark run. */
  approveBenchmarkRun?: boolean;
  /** Recorded intent only: the engine never sends source code to external services. */
  approveExternalTransfer?: boolean;
  preservePublicApi?: boolean;
  constraints?: MigrationConstraints;
}

/** Request after server-side validation and normalization. */
export interface NormalizedMigrationRequest {
  targetTechnology: string | null;
  /** User-declared current technology echoed from the request; null when omitted/blank. */
  currentTechnology?: string | null;
  targetCategory: TechnologyCategory | null;
  analysisDepth: MigrationAnalysisDepth;
  includeBenchmarkPlan: boolean;
  includePocPlan: boolean;
  approveBenchmarkRun: boolean;
  approveExternalTransfer: boolean;
  preservePublicApi: boolean;
  constraints: MigrationConstraints;
  benchmarkRequestedAt: string;
}

/* -------------------------------------------------------------------------- */
/*  Repository Intelligence                                                   */
/* -------------------------------------------------------------------------- */

export interface DetectedTechnology {
  id: string;
  name: string;
  category: TechnologyCategory;
  version: KnownOrUnknown<string>;
  role: "primary" | "framework" | "runtime" | "database" | "dependency" | "protocol" | "architecture" | "deployment";
  confidence: ConfidenceLevel;
  evidence: MigrationEvidence[];
}

export interface DependencyGraphNode {
  id: string;
  name: string;
  version: KnownOrUnknown<string>;
  kind: "runtime" | "dev" | "peer" | "optional" | "internal" | "unknown";
  native: boolean;
  manifest?: string;
  line?: number;
}

export interface DependencyGraphEdge {
  from: string;
  to: string;
  relation: "imports" | "depends-on" | "declares" | "native-binding";
  evidence: MigrationEvidence[];
}

export interface DependencyGraph {
  nodes: DependencyGraphNode[];
  edges: DependencyGraphEdge[];
}

export interface RepositoryDependency {
  name: string;
  version: KnownOrUnknown<string>;
  scope: "runtime" | "dev" | "peer" | "optional" | "unknown";
  direct: boolean;
  manifest: string;
  line?: number;
  native: boolean;
  targetStatus: CompatibilityStatus;
  targetEquivalent: KnownOrUnknown<string>;
  notes: string[];
  evidence: MigrationEvidence[];
}

export interface ModuleInfo {
  path: string;
  role: "entry" | "api" | "ui" | "domain" | "data" | "native" | "test" | "build" | "config" | "other";
  exportedSymbols: string[];
  dependencies: string[];
  criticalBusinessLogic: boolean;
  migratable: boolean;
  notes: string[];
  evidence: MigrationEvidence[];
}

export interface PlatformApiUsage {
  api: string;
  platform: "windows" | "macos" | "linux" | "ios" | "android" | "web" | "node" | "unknown";
  file: string;
  line: number;
  detail: string;
  evidence: MigrationEvidence;
}

export interface NativeBinding {
  name: string;
  kind: "native-module" | "ffi" | "addon" | "wasm" | "binary";
  file: string;
  line?: number;
  detail: string;
  targetSupported: KnownOrUnknown<boolean>;
  evidence: MigrationEvidence;
}

export interface PublicApiContract {
  kind: "http-route" | "export" | "cli" | "schema" | "event";
  name: string;
  file: string;
  line?: number;
  backwardCompatibilityRequired: boolean;
  evidence: MigrationEvidence[];
}

export interface BackwardCompatibilityInfo {
  required: boolean;
  reason: string;
  contracts: PublicApiContract[];
  evidence: MigrationEvidence[];
}

export interface TestIntelligence {
  totalTestFiles: number;
  unitTestFiles: number;
  integrationTestFiles: number;
  edgeCaseTestFiles: number;
  coveredModules: string[];
  portableTestFiles: string[];
  nonPortableTestFiles: { file: string; reason: string }[];
  coverageReportPresent: boolean;
  coveragePercent: KnownOrUnknown<number>;
  evidence: MigrationEvidence[];
}

export interface BuildIntelligence {
  scripts: Record<string, string>;
  buildFiles: string[];
  packageManager: KnownOrUnknown<"npm" | "pnpm" | "yarn" | "other">;
  containerized: boolean;
  ciPipelinePresent: boolean;
  ciDeployStepPresent: boolean;
  deploymentTargets: string[];
  evidence: MigrationEvidence[];
}

export interface SecurityIntelligence {
  scannerFindings: { key: string; label: string; completeness: number; detail: string }[];
  usbTrust: {
    units: number;
    findings: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    /** False when the USB+ scan failed; absence of findings must not be read as clean. */
    ok?: boolean;
    error?: string;
  };
  mockDetector: {
    high: number;
    medium: number;
    low: number;
  };
  concerns: { id: string; severity: "critical" | "high" | "medium" | "low" | "info"; title: string; detail: string; evidence: MigrationEvidence[] }[];
  evidence: MigrationEvidence[];
}

export interface TechnicalDebtFinding {
  id: string;
  title: string;
  severity: "high" | "medium" | "low";
  file: string;
  line?: number;
  detail: string;
  evidence: MigrationEvidence[];
}

export interface TechnicalDebtIntelligence {
  findings: TechnicalDebtFinding[];
  scannerItems: { key: string; completeness: number; detail: string }[];
  evidence: MigrationEvidence[];
}

/** Only actually measured values belong here; no estimated numbers. */
export interface ExistingPerformanceMeasurement {
  metric: string;
  value: number;
  unit: string;
  file: string;
  note: string;
  /** "target" only when a recorded structured benchmark explicitly labels it. */
  technology?: "current" | "target";
  workload?: string;
  hardware?: string;
  environment?: string;
  measuredAt?: string;
  source?: string;
  evidence: MigrationEvidence;
}

export interface TargetGap {
  dependency: string;
  reason: string;
  severity: "blocking" | "high" | "medium" | "low";
  targetEquivalent: KnownOrUnknown<string>;
  evidence: MigrationEvidence[];
}

/** Explicit requirements found in repository docs/config, quoted as untrusted data only. */
export interface RequirementSignal {
  id: string;
  label: string;
  file: string;
  line: number;
  detail: string;
  /** Repository text/claims are never treated as verified facts by the engine. */
  verification?: "unverified";
  evidence: MigrationEvidence;
}

export interface RepositoryIntelligence {
  root: string;
  analyzedAt: string;
  fileCount: number;
  primaryLanguage: KnownOrUnknown<string>;
  technologies: DetectedTechnology[];
  dependencies: RepositoryDependency[];
  dependencyGraph: DependencyGraph;
  modules: ModuleInfo[];
  platformApis: PlatformApiUsage[];
  nativeBindings: NativeBinding[];
  criticalBusinessLogic: ModuleInfo[];
  publicApis: PublicApiContract[];
  backwardCompatibility: BackwardCompatibilityInfo;
  tests: TestIntelligence;
  build: BuildIntelligence;
  security: SecurityIntelligence;
  technicalDebt: TechnicalDebtIntelligence;
  existingPerformance: ExistingPerformanceMeasurement[];
  targetGaps: TargetGap[];
  requirementSignals?: RequirementSignal[];
  evidence: MigrationEvidence[];
  scannerSummary: {
    fileCount: number;
    findings: { key: string; label: string; category: string; completeness: number; detail: string }[];
  };
}

/* -------------------------------------------------------------------------- */
/*  Comparison & Decision Engine                                              */
/* -------------------------------------------------------------------------- */

export interface CriterionAssessment {
  criterion: CriterionId;
  weight: number;
  /** 0..100 where higher is better for this alternative; UNKNOWN if unsupported by evidence. */
  score: ScoreValue;
  rationale: string;
  evidence: MigrationEvidence[];
}

export interface MigrationAlternative {
  id: MigrationAlternativeId;
  label: string;
  description: string;
  /**
   * Coverage-adjusted selection score 0..100: sum(weight * score * trust) /
   * TOTAL weight (100), so UNKNOWN criteria and unverified-only evidence lower
   * the score. UNKNOWN when no criterion is evidence-backed.
   */
  weightedScore: ScoreValue;
  /** Trust-adjusted average over known criteria only, for transparency. */
  rawWeightedScore?: ScoreValue;
  /** Share of the total criterion weight (0..100) backed by numeric scores. */
  evidenceCoverage?: number;
  confidence: ConfidenceLevel;
  criteria: CriterionAssessment[];
  eliminated: boolean;
  eliminationReason: string | null;
  evidence: MigrationEvidence[];
}

export interface BlockingDependency {
  dependency: string;
  version: KnownOrUnknown<string>;
  file: string;
  line?: number;
  reason: string;
  severity: "blocking" | "high" | "medium" | "low";
  targetEquivalent: KnownOrUnknown<string>;
  evidence: MigrationEvidence[];
}

export interface MigrationScores {
  /** 0..100: how much evidence says a migration is necessary. */
  migrationNecessity: ScoreValue;
  /** 0..100: target suitability, or UNKNOWN when no target or no target evidence. */
  targetSuitability: ScoreValue;
  /** 0..100 expected benefit; UNKNOWN when not measurable from evidence. */
  expectedBenefits: ScoreValue;
  /** 0..100 complexity (higher means harder); UNKNOWN when unassessable. */
  migrationComplexity: ScoreValue;
  /** 0..100 regression risk (higher means riskier). */
  regressionRisk: ScoreValue;
  /** @deprecated Backward-compatible alias of decisionEvidenceCoverage. */
  evidenceCoverage: number;
  /** 0..100 repository discovery coverage (source/manifests/tests/build/target/files). */
  discoveryCoverage?: number;
  /** 0..100 decision-specific evidence coverage; confidence is derived only from this value. */
  decisionEvidenceCoverage?: number;
  confidence: ConfidenceLevel;
  /** Equals decisionEvidenceCoverage; files alone cannot raise it. */
  confidenceScore: number;
  blockingDependencies: BlockingDependency[];
  estimatedAffectedComponents: {
    count: number;
    modules: string[];
  };
  /** True when the user-declared current technology contradicts repository discovery. */
  currentTechnologyMismatch?: boolean;
}

export type CompatibilityStatus = "compatible" | "partial" | "incompatible" | "unknown";

export interface CompatibilityMatrixRow {
  id: string;
  component: string;
  category: "dependency" | "native-binding" | "platform-api" | "language" | "framework" | "runtime" | "database" | "deployment" | "test" | "architecture";
  current: string;
  target: KnownOrUnknown<string>;
  status: CompatibilityStatus;
  blocking: boolean;
  detail: string;
  targetEquivalent: KnownOrUnknown<string>;
  evidence: MigrationEvidence[];
}

export interface CostRiskAnalysis {
  migrationEffort: {
    level: KnownOrUnknown<"low" | "medium" | "high">;
    rationale: string;
    affectedModules: number;
  };
  regressionRisk: {
    level: KnownOrUnknown<"low" | "medium" | "high">;
    rationale: string;
  };
  operationalCost: {
    level: KnownOrUnknown<"lower" | "similar" | "higher">;
    rationale: string;
  };
  longTermMaintenanceCost: {
    level: KnownOrUnknown<"lower" | "similar" | "higher">;
    rationale: string;
  };
  userVisibleBenefits: {
    level: KnownOrUnknown<"none" | "low" | "medium" | "high">;
    rationale: string;
  };
  assumptions: string[];
  evidence: MigrationEvidence[];
}

export interface MigrationComparison {
  alternatives: MigrationAlternative[];
  criteria: { id: CriterionId; weight: number; description: string }[];
  method: string;
}

/* -------------------------------------------------------------------------- */
/*  Recommendation & Blueprint                                                */
/* -------------------------------------------------------------------------- */

export interface RejectedAlternativeReason {
  alternative: MigrationAlternativeId;
  reason: string;
  evidence: MigrationEvidence[];
}

export interface MigrationRecommendation {
  decision: MigrationDecision;
  title: string;
  summary: string;
  /** Why this decision was selected. */
  rationale: string[];
  /** Why each other alternative was eliminated. */
  alternativesRejected: RejectedAlternativeReason[];
  /** Which concrete problems a migration/optimization would really solve. */
  problemsSolved: string[];
  /** Features or compatibility that could be lost. */
  potentialLosses: string[];
  /** What happens if no migration is performed. */
  ifNoMigration: string;
  /** New evidence that would change this decision. */
  evidenceThatCouldChangeDecision: string[];
  confidence: ConfidenceLevel;
  /** Migration Advisor is optional and never a release blocker. */
  releaseBlocker: false;
  evidence: MigrationEvidence[];
  warnings?: MigrationWarning[];
  currentTechnologyMismatch?: boolean;
}

export interface MigrationWarning {
  code: string;
  severity: "info" | "warning";
  message: string;
  declared?: string | null;
  detected?: string | null;
  verification?: EvidenceVerification;
}

/**
 * Assessment of the current technology used as analysis input. A user
 * declaration is always unverified input; repository discovery is the
 * verified fallback and remains visible when the declaration conflicts.
 */
export interface CurrentTechnologyAssessment {
  declared: string | null;
  declaredId: string | null;
  detected: string | null;
  detectedId: string | null;
  effective: string | null;
  effectiveId: string | null;
  source: "user_declared" | "repository";
  verification: EvidenceVerification;
  /** null when no declaration or nothing detected to compare against. */
  matches: boolean | null;
  conflict: boolean;
  warning: string | null;
  evidence: MigrationEvidence[];
}

export interface BlueprintModule {
  module: string;
  action: "migrate" | "keep" | "wrap" | "rewrite" | "retire";
  reason: string;
  order: number;
  evidence: MigrationEvidence[];
}

export interface KeptComponent {
  component: string;
  reason: string;
  strategy: string;
  evidence: MigrationEvidence[];
}

export interface DependencyReplacement {
  dependency: string;
  currentVersion: KnownOrUnknown<string>;
  replacement: KnownOrUnknown<string>;
  action: "replace" | "keep" | "wrap" | "vendor" | "evaluate";
  risk: "low" | "medium" | "high" | typeof UNKNOWN;
  notes: string[];
  evidence: MigrationEvidence[];
}

export interface MigrationStep {
  order: number;
  title: string;
  description: string;
  modules: string[];
  verification: string;
  rollbackPoint: string;
  evidence: MigrationEvidence[];
}

export interface FeatureParityItem {
  feature: string;
  currentBehavior: string;
  targetExpectation: string;
  verification: string;
  status: "must-verify" | "known-preserved" | "known-gap";
  evidence: MigrationEvidence[];
}

export interface DataMigrationRequirement {
  store: string;
  requirement: string;
  strategy: string;
  rollback: string;
  evidence: MigrationEvidence[];
}

export interface RollbackStrategy {
  summary: string;
  steps: string[];
  triggers: string[];
  dataRollback: string;
  evidence: MigrationEvidence[];
}

export interface OptimizationItem {
  id: string;
  title: string;
  category: "performance" | "security" | "maintainability" | "testing" | "dependency" | "operations";
  priority: "high" | "medium" | "low";
  problem: string;
  action: string;
  expectedOutcome: string;
  verification: string;
  files: string[];
  evidence: MigrationEvidence[];
}

export interface MigrationBlueprint {
  kind: "migration" | "optimization" | "none";
  summary: string;
  modulesToMigrate: BlueprintModule[];
  componentsToKeep: KeptComponent[];
  dependencyReplacements: DependencyReplacement[];
  apiCompatibilityStrategy: string[];
  sequence: MigrationStep[];
  testAndVerification: string[];
  featureParityChecklist: FeatureParityItem[];
  dataMigration: DataMigrationRequirement[];
  rollbackStrategy: RollbackStrategy;
  risksAndBlockers: string[];
  optimizationPlan: OptimizationItem[];
  benchmarkPlan: BenchmarkPlan | null;
  pocPlan: PocPlan | null;
  evidence: MigrationEvidence[];
}

/* -------------------------------------------------------------------------- */
/*  Benchmark & PoC                                                           */
/* -------------------------------------------------------------------------- */

export type BenchmarkRunStatus = "not_run" | "requires_approval" | "approved_job_queued" | "completed";
export type BenchmarkApprovalStatus = "not_requested" | "pending" | "approved" | "declined";
export type BenchmarkComparisonStatus = "no_measurements" | "baseline_only" | "comparable";

export interface BenchmarkComparisonChecks {
  bothTechnologiesMeasured: boolean;
  sameWorkload: boolean;
  sameHardware: boolean;
  sameEnvironment: boolean;
  /** Same metric names (case-insensitive), requiring at least one measurement per side. */
  sameMetrics?: boolean;
  /** Same units (no unit conversion); mismatched units are never comparable. */
  sameUnits?: boolean;
  /** Same metric+unit pairs on both sides; required for a valid comparison. */
  sameMetricUnitPairs?: boolean;
  /**
   * Each metric+unit pair was measured under the same known workload,
   * hardware and environment on both sides. Swapped or UNKNOWN per-row
   * conditions make a comparison invalid even when the condition sets match.
   */
  samePairedConditions?: boolean;
}

/** A real, captured measurement. Never constructed from an estimate. */
export interface MeasuredResult {
  id: string;
  metric: string;
  value: number;
  unit: string;
  technology: "current" | "target" | "harness";
  workload: string;
  hardware: string;
  environment: string;
  measuredAt: string;
  source: string;
  evidence: MigrationEvidence[];
}

/** An estimate that is explicitly not a measurement. Value is UNKNOWN unless measured. */
export interface EstimatedResult {
  metric: string;
  value: KnownOrUnknown<number>;
  unit: string;
  basis: string;
  isEstimate: true;
  note: string;
}

export interface BenchmarkPlan {
  objective: string;
  status: BenchmarkRunStatus;
  approvalStatus: BenchmarkApprovalStatus;
  explicitApprovalRequired: true;
  approvalField: "approveBenchmarkRun";
  workload: string;
  hardware: string;
  methodology: string[];
  metrics: string[];
  sameWorkloadRequired: true;
  isolatedExecutionRequired: true;
  existingSafeRunner: string;
  /** Current vs target comparison is only valid when both were measured under matching conditions. */
  comparisonStatus?: BenchmarkComparisonStatus;
  /** Explicit human-readable provenance label, e.g. "baseline only, no target measurement". */
  comparisonLabel?: string;
  comparisonAvailable?: boolean;
  comparisonValid?: boolean;
  /** Number of recorded current-side measurements (0 when none). */
  currentMeasured?: number;
  /** Number of recorded target-side measurements (0 when none). */
  targetMeasured?: number;
  /**
   * Existing fixed runner (bench/run.ts) measures the FinishOps host
   * application itself via scanRepository(process.cwd()); it is NOT the
   * connected repository and NOT target technology.
   */
  runnerScope?: "finishops_host_only" | "current_repository_only" | "current_and_target" | "unknown";
  /** False: the existing benchmark job never measures the connected repository. */
  runnerMeasuresConnectedRepository?: boolean;
  comparisonChecks?: BenchmarkComparisonChecks;
  measured: MeasuredResult[];
  estimates: EstimatedResult[];
  notes: string[];
  evidence: MigrationEvidence[];
}

export interface PocPlan {
  objective: string;
  scope: string[];
  nonGoals: string[];
  environment: string;
  steps: string[];
  successCriteria: string[];
  exitCriteria: string[];
  timebox: string;
  requiresApproval: true;
  isolatedExecutionRequired: true;
  evidence: MigrationEvidence[];
}

/* -------------------------------------------------------------------------- */
/*  Response                                                                  */
/* -------------------------------------------------------------------------- */

export interface MigrationSafety {
  readOnly: true;
  filesModified: false;
  dependencyInstallation: false;
  externalCodeTransfer: false;
  benchmarkExecuted: false;
  repositoryInstructionsTreatedAsUntrusted: true;
  secretsRedacted: true;
  releaseBlocker: false;
}

export interface MigrationExportLinks {
  analysis: string;
  json: string;
  markdown: string;
}

export interface MigrationResponse {
  schemaVersion: "1.0";
  generatedAt: string;
  request: NormalizedMigrationRequest;
  repository: RepositoryIntelligence;
  /** Effective current technology (user declaration or repository-detected fallback). */
  currentTechnology?: CurrentTechnologyAssessment;
  /** Visible warnings for unverified/conflicting declared inputs. */
  warnings?: MigrationWarning[];
  comparison: MigrationComparison;
  scores: MigrationScores;
  costRisk: CostRiskAnalysis;
  compatibilityMatrix: CompatibilityMatrixRow[];
  dependencyBlockers: BlockingDependency[];
  recommendation: MigrationRecommendation;
  blueprint: MigrationBlueprint;
  benchmarkPlan: BenchmarkPlan | null;
  pocPlan: PocPlan | null;
  evidence: MigrationEvidence[];
  limitations: string[];
  safety: MigrationSafety;
  exports: MigrationExportLinks;
}

export interface DiscoveryResponse {
  generatedAt: string;
  repository: RepositoryIntelligence;
  safety: MigrationSafety;
}

export interface BenchmarkApprovalRequest {
  approve: boolean;
  targetTechnology?: string | null;
}

export interface BenchmarkApprovalResponse {
  approved: boolean;
  jobId: number | null;
  status: "pending" | "rejected" | "not_run";
  message: string;
  approvalStatus: BenchmarkApprovalStatus;
  targetTechnology: string | null;
}

export interface MigrationEngineOptions {
  /** Repository root override for internal/test callers; API routes always use the active workspace target. */
  root?: string;
  /** Deterministic clock for tests; defaults to new Date(). */
  now?: Date;
}

export type MigrationAnalysis = MigrationResponse;
export type MigrationAdvisorRequest = MigrationRequest;
export type MigrationAdvisorResponse = MigrationResponse;
export type MigrationExportFormat = "json" | "markdown";

export type MigrationFinding = {
  id: string;
  title: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  detail: string;
  evidence: MigrationEvidence[];
};

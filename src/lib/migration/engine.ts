/**
 * Migration Advisor — deterministic, evidence-based decision engine.
 *
 * Read-only: this module never writes repository files, installs packages,
 * executes benchmark commands or sends source code externally. Real benchmark
 * execution requires explicit approval and the existing safe job runner.
 */
import { targetRoot } from "../target";
import {
  CRITERIA_IDS,
  MIGRATION_ALTERNATIVE_IDS,
  UNKNOWN,
  type BenchmarkComparisonChecks,
  type BenchmarkComparisonStatus,
  type BenchmarkPlan,
  type BlockingDependency,
  type BlueprintModule,
  type CompatibilityMatrixRow,
  type ConfidenceLevel,
  type CostRiskAnalysis,
  type CriterionAssessment,
  type CurrentTechnologyAssessment,
  type CriterionId,
  type DependencyReplacement,
  type EstimatedResult,
  type FeatureParityItem,
  type KeptComponent,
  type MeasuredResult,
  type MigrationAlternative,
  type MigrationAlternativeId,
  type MigrationBlueprint,
  type MigrationComparison,
  type MigrationDecision,
  type MigrationEngineOptions,
  type MigrationEvidence,
  type MigrationRecommendation,
  type MigrationRequest,
  type MigrationResponse,
  type MigrationScores,
  type MigrationWarning,
  type NormalizedMigrationRequest,
  type OptimizationItem,
  type PocPlan,
  type RepositoryIntelligence,
  type RequirementSignal,
  type ScoreValue,
  type TargetGap,
} from "./types";
import { analyzeRepository } from "./intelligence";
import { compatibilityRuleFor, inferTargetCategory, resolveTargetId, resolveTechnology } from "./knowledge";

export const CRITERIA_WEIGHTS: Record<CriterionId, number> = {
  performance_benefit: 8,
  memory_cpu_efficiency: 6,
  security_improvement: 12,
  maintainability: 10,
  dependency_compatibility: 12,
  platform_compatibility: 10,
  feature_parity: 10,
  developer_expertise: 5,
  migration_effort: 7,
  regression_risk: 7,
  operational_cost: 4,
  long_term_maintenance_cost: 4,
  rollback_feasibility: 3,
  user_visible_benefits: 2,
};

export const TOTAL_CRITERIA_WEIGHT = Object.values(CRITERIA_WEIGHTS).reduce((sum, weight) => sum + weight, 0);
/** Share of total criterion weight (0..100) an alternative must cover to be selectable. */
export const MIN_ALTERNATIVE_COVERAGE = 50;

export const CRITERIA_DESCRIPTIONS: Record<CriterionId, string> = {
  performance_benefit: "Expected runtime performance benefit; stays UNKNOWN without same-workload measurements.",
  memory_cpu_efficiency: "Expected memory/CPU efficiency benefit; stays UNKNOWN without measurements.",
  security_improvement: "Evidence-backed security improvement (e.g. removing concrete memory-safety risk).",
  maintainability: "Expected maintainability after the alternative; higher is better.",
  dependency_compatibility: "How well existing dependencies can be kept or replaced; UNKNOWN mappings are not assumed compatible.",
  platform_compatibility: "Fit with required platforms and platform-specific APIs; higher is better.",
  feature_parity: "Ability to preserve existing behavior and public contracts.",
  developer_expertise: "Evidence-backed current-team familiarity; UNKNOWN when not measured in the repository.",
  migration_effort: "Inverse of effort: higher means less work and lower disruption.",
  regression_risk: "Inverse of regression risk: higher means lower risk.",
  operational_cost: "Relative operational cost; higher means lower/similar cost, never a fabricated currency estimate.",
  long_term_maintenance_cost: "Relative long-term maintenance cost; higher means lower/similar cost.",
  rollback_feasibility: "How feasibly the alternative can be rolled back.",
  user_visible_benefits: "Evidence-backed user-visible benefit; no UX gain is assumed from a technology name.",
};

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));
const round = (value: number) => Math.round(value);

function normalizeRequest(request: MigrationRequest, now: Date): NormalizedMigrationRequest {
  const targetTechnology = typeof request.targetTechnology === "string" && request.targetTechnology.trim()
    ? request.targetTechnology.trim().slice(0, 120)
    : null;
  const currentTechnology = typeof request.currentTechnology === "string" && request.currentTechnology.trim()
    ? request.currentTechnology.trim().slice(0, 120)
    : null;
  const targetCategory = request.targetCategory ?? inferTargetCategory(targetTechnology);
  const analysisDepth = request.analysisDepth === "quick" || request.analysisDepth === "deep" ? request.analysisDepth : "standard";
  const constraints = request.constraints && typeof request.constraints === "object" ? request.constraints : {};
  return {
    targetTechnology,
    currentTechnology,
    targetCategory,
    analysisDepth,
    includeBenchmarkPlan: request.includeBenchmarkPlan !== false,
    includePocPlan: request.includePocPlan === true,
    approveBenchmarkRun: request.approveBenchmarkRun === true,
    approveExternalTransfer: request.approveExternalTransfer === true,
    preservePublicApi: request.preservePublicApi === true || constraints.preservePublicApi === true,
    constraints,
    benchmarkRequestedAt: now.toISOString(),
  };
}

function uniqueEvidence(list: MigrationEvidence[]): MigrationEvidence[] {
  const seen = new Set<string>();
  const out: MigrationEvidence[] = [];
  for (const item of list) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
    if (out.length >= 8) break;
  }
  return out;
}

/** Repository discovery coverage only; never used to derive confidence. */
function computeDiscoveryCoverage(repo: RepositoryIntelligence, request: NormalizedMigrationRequest, targetAssessable: boolean): number {
  let coverage = 0;
  if (repo.primaryLanguage !== UNKNOWN || repo.technologies.length > 0) coverage += 20;
  if (repo.dependencies.length > 0 || repo.build.buildFiles.length > 0) coverage += 15;
  if (repo.modules.length > 0) coverage += 20;
  if (repo.tests.totalTestFiles > 0) coverage += 10;
  if (repo.build.buildFiles.length > 0 || Object.keys(repo.build.scripts).length > 0) coverage += 10;
  if (repo.fileCount > 0) coverage += 10;
  if (request.targetTechnology && targetAssessable) coverage += 10;
  if (repo.existingPerformance.length > 0) coverage += 5;
  return clamp(coverage);
}

/** Confidence derives ONLY from decision-specific evidence coverage. */
function confidenceFor(decisionEvidenceCoverage: number, insufficient: boolean): ConfidenceLevel {
  if (insufficient) return "insufficient";
  if (decisionEvidenceCoverage >= 75) return "high";
  if (decisionEvidenceCoverage >= 50) return "medium";
  return "low";
}

/** Verified evidence has full weight; unverified-only evidence 0.6; unsupported rationale 0.5. */
export function criterionEvidenceTrust(evidence: MigrationEvidence[]): number {
  if (evidence.some((item) => item.verification === "verified")) return 1;
  if (evidence.some((item) => item.verification === "unverified")) return 0.6;
  return 0.5;
}

export interface AlternativeScoreBreakdown {
  weightedScore: ScoreValue;
  rawWeightedScore: ScoreValue;
  evidenceCoverage: number;
  knownWeight: number;
  verifiedWeight: number;
}

/**
 * Coverage-adjusted alternative scoring. UNKNOWN criteria stay in the fixed
 * 100-point denominator (contributing 0), so an alternative with only one or
 * two positive criteria cannot outrank a broadly assessed one. Unverified-only
 * criterion evidence contributes at 0.6 trust, verified evidence at 1.0.
 */
export function computeAlternativeScore(criteria: CriterionAssessment[]): AlternativeScoreBreakdown {
  const known = criteria.filter((c): c is CriterionAssessment & { score: number } => typeof c.score === "number");
  if (known.length === 0) {
    return { weightedScore: UNKNOWN, rawWeightedScore: UNKNOWN, evidenceCoverage: 0, knownWeight: 0, verifiedWeight: 0 };
  }
  const knownWeight = known.reduce((sum, c) => sum + c.weight, 0);
  const verifiedWeight = known
    .filter((c) => c.evidence.some((e) => e.verification === "verified"))
    .reduce((sum, c) => sum + c.weight, 0);
  const trustedTotal = known.reduce((sum, c) => sum + c.weight * c.score * criterionEvidenceTrust(c.evidence), 0);
  return {
    weightedScore: round(trustedTotal / TOTAL_CRITERIA_WEIGHT),
    rawWeightedScore: knownWeight > 0 ? round(trustedTotal / knownWeight) : UNKNOWN,
    evidenceCoverage: round((knownWeight / TOTAL_CRITERIA_WEIGHT) * 100),
    knownWeight,
    verifiedWeight,
  };
}

interface DecisionContext {
  repo: RepositoryIntelligence;
  request: NormalizedMigrationRequest;
  targetId: string | null;
  targetName: string;
  targetAssessable: boolean;
  targetTechCategory: string | null;
  currentTechIds: Set<string>;
  currentEcosystem: string | null;
  targetEcosystem: string | null;
  sameEcosystemTarget: boolean;
  targetMatchesCurrent: boolean;
  memoryRiskModules: string[];
  memoryEvidence: MigrationEvidence[];
  realSecurityConcerns: RepositoryIntelligence["security"]["concerns"];
  realSecurityEvidence: MigrationEvidence[];
  mockHigh: number;
  mockMedium: number;
  optimizationNeed: number;
  meaningfulOptimization: boolean;
  necessity: number;
  targetSuitability: number | typeof UNKNOWN;
  blockers: BlockingDependency[];
  incompatibleCount: number;
  partialCount: number;
  signals: {
    postgres: RequirementSignal[];
    microservices: RequirementSignal[];
    tauri: RequirementSignal[];
    native: RequirementSignal[];
  };
  isElectronToTauri: boolean;
  isRnToNative: boolean;
  isSqliteToPg: boolean;
  isMonolithToMicro: boolean;
  isMemorySafeTarget: boolean;
  postgresSignalStrength: number;
  pgRequirementConfirmed: boolean;
}

function buildBlockers(repo: RepositoryIntelligence, targetId: string | null): BlockingDependency[] {
  if (!targetId) return [];
  const blockers: BlockingDependency[] = [];
  const seen = new Set<string>();
  for (const dep of repo.dependencies) {
    const rule = compatibilityRuleFor(targetId, dep.name);
    const unsupportedNative = dep.native && (targetId === "tauri" || targetId === "native") && dep.targetStatus !== "compatible";
    if (!rule && !unsupportedNative) continue;
    if (dep.targetStatus === "compatible") continue;
    const isBlocking = rule?.blocking === true || unsupportedNative || (targetId === "postgresql" && (dep.name === "sqlite3" || dep.name === "better-sqlite3"));
    if (!isBlocking) continue;
    if (seen.has(dep.name)) continue;
    seen.add(dep.name);
    blockers.push({
      dependency: dep.name,
      version: dep.version,
      file: dep.manifest,
      line: dep.line,
      reason: rule?.reason ?? `Native dependency ${dep.name} is not directly supported by ${targetId}; verify or wrap it before migration.`,
      severity: dep.targetStatus === "incompatible" ? "blocking" : rule?.blocking ? "high" : "medium",
      targetEquivalent: rule?.equivalent ?? UNKNOWN,
      evidence: dep.evidence,
    });
  }
  for (const binding of repo.nativeBindings) {
    if (binding.targetSupported !== false) continue;
    if (seen.has(binding.name)) continue;
    if (repo.dependencies.some((d) => d.name === binding.name)) continue;
    seen.add(binding.name);
    blockers.push({
      dependency: binding.name,
      version: UNKNOWN,
      file: binding.file,
      line: binding.line,
      reason: `${binding.detail}; target support is false for ${targetId}.`,
      severity: "blocking",
      targetEquivalent: UNKNOWN,
      evidence: [binding.evidence],
    });
  }
  return blockers;
}

function computeTargetSuitability(ctx: Omit<DecisionContext, "targetSuitability" | "blockers" | "incompatibleCount" | "partialCount" | "necessity" | "optimizationNeed" | "meaningfulOptimization">, matrix: CompatibilityMatrixRow[]): number | typeof UNKNOWN {
  if (!ctx.targetId) return UNKNOWN;
  if (!ctx.targetAssessable) return UNKNOWN;
  const incompatibleCount = matrix.filter((row) => row.category === "dependency" || row.category === "native-binding").filter((row) => row.status === "incompatible").length;
  const partialCount = matrix.filter((row) => row.category === "dependency" || row.category === "native-binding").filter((row) => row.status === "partial").length;
  let base: number;
  if (ctx.targetId === "native") base = 55;
  else if (ctx.targetMatchesCurrent) base = 85;
  else if (ctx.sameEcosystemTarget) base = 75;
  else base = 60;
  if (ctx.memoryRiskModules.length > 0 && ctx.isMemorySafeTarget) base += 10;
  base -= incompatibleCount * 15;
  base -= partialCount * 5;
  return clamp(base);
}

/**
 * Unverified requirement signals: config/YAML lines 0.5, text docs lines 0.25,
 * capped at 0.5 per file. A single unverified file (config or docs) can
 * therefore never reach the 1.0 confirmation threshold alone; at least two
 * distinct files must corroborate the requirement.
 */
function requirementSignalStrength(list: RequirementSignal[]): number {
  const perFile = new Map<string, number>();
  for (const signal of list) {
    const weight = /\.(?:ya?ml|Dockerfile)$/i.test(signal.file) ? 0.5 : 0.25;
    perFile.set(signal.file, (perFile.get(signal.file) ?? 0) + weight);
  }
  let total = 0;
  for (const value of perFile.values()) total += Math.min(0.5, value);
  return total;
}

/**
 * Resolve the current-technology input. A user declaration is unverified
 * input; repository discovery provides the verified fallback and the conflict
 * check. The declaration is only allowed to extend the current-technology
 * context when it does not contradict verified repository discovery.
 */
function assessCurrentTechnology(
  repo: RepositoryIntelligence,
  declaredInput: string | null | undefined,
): CurrentTechnologyAssessment {
  const declared = typeof declaredInput === "string" && declaredInput.trim()
    ? declaredInput.trim().slice(0, 120)
    : null;
  const primaryName = repo.primaryLanguage && repo.primaryLanguage !== UNKNOWN ? repo.primaryLanguage : null;
  const primaryTech = repo.technologies.find((t) => t.role === "primary") ?? repo.technologies[0] ?? null;
  const detected = primaryName ?? primaryTech?.name ?? null;
  const declaredTech = declared ? resolveTechnology(declared) : null;
  const detectedTech = detected ? resolveTechnology(detected) : null;
  const declaredId = declaredTech?.id ?? null;
  const detectedId = detectedTech?.id ?? primaryTech?.id ?? null;
  // Match the declaration against every repository-detected technology (not
  // only the primary language) using catalog ids/aliases and normalized names:
  // "SQLite" in a TypeScript + SQLite repo and "Node.js" in a Node repo are
  // consistent declarations, not mismatches.
  const detectedIds = new Set<string>();
  const detectedNames = new Set<string>();
  const addDetected = (name: string | null | undefined, id?: string | null) => {
    if (!name && !id) return;
    const normalized = (name ?? "").trim().toLowerCase();
    if (normalized) detectedNames.add(normalized);
    if (id) detectedIds.add(id);
    const resolved = resolveTechnology(name) ?? resolveTechnology(id);
    if (resolved) {
      detectedIds.add(resolved.id);
      detectedNames.add(resolved.name.toLowerCase());
      detectedNames.add(resolved.id);
    }
  };
  if (primaryName) addDetected(primaryName, detectedTech?.id ?? null);
  for (const tech of repo.technologies) addDetected(tech.name, tech.id);
  let matches: boolean | null = null;
  let conflict = false;
  if (declared && detected) {
    const declaredNormalized = declared.trim().toLowerCase();
    const declaredToken = declaredTech?.id ?? declaredNormalized;
    matches = detectedIds.has(declaredToken) || detectedNames.has(declaredNormalized);
    conflict = !matches;
  }
  const warning = conflict
    ? `Declared current technology "${declared}" does not match repository-detected technology "${detected}" (mismatch). The user declaration is unverified; repository detection remains the primary source.`
    : declared && !detected
      ? `Declared current technology "${declared}" could not be compared with repository discovery because no primary technology was detected; the declaration is unverified.`
      : null;
  const evidence: MigrationEvidence[] = [];
  if (declared) {
    evidence.push({
      id: "current-technology:declared",
      kind: "file",
      source: "policy",
      note: conflict
        ? `User-declared current technology "${declared}" conflicts with repository-detected "${detected}" (unverified declaration; mismatch).`
        : `User-declared current technology "${declared}" (unverified input${detected ? `; repository detected "${detected}"` : ""}).`,
      verification: "unverified",
    });
  }
  if (detected) {
    const detectedEvidence = primaryTech?.evidence?.[0];
    evidence.push(
      detectedEvidence
        ? { ...detectedEvidence, id: "current-technology:detected", verification: "verified" as const }
        : {
            id: "current-technology:detected",
            kind: "file",
            source: "source",
            note: `Repository-detected current technology: "${detected}" (verified discovery).`,
            verification: "verified" as const,
          },
    );
  }
  // When a declaration contradicts verified discovery, the effective value is
  // the repository-detected technology (what the analysis actually uses); the
  // unverified declaration stays visible in `declared` and the warning.
  const effective = conflict ? detected : declared ?? detected;
  const effectiveId = conflict ? detectedId : declared ? declaredId : detectedId;
  const source: CurrentTechnologyAssessment["source"] = declared && !conflict ? "user_declared" : "repository";
  return {
    declared,
    declaredId,
    detected,
    detectedId,
    effective,
    effectiveId,
    source,
    verification: source === "user_declared" ? "unverified" : detected ? "verified" : "unverified",
    matches,
    conflict,
    warning,
    evidence,
  };
}

function createContext(
  repo: RepositoryIntelligence,
  request: NormalizedMigrationRequest,
  matrix: CompatibilityMatrixRow[],
  targetInfo: { targetId: string | null; targetName: string; targetAssessable: boolean; targetCategory: string | null },
  currentTechnology?: CurrentTechnologyAssessment,
): DecisionContext {
  const memoryConcerns = repo.security.concerns.filter((c) => c.id.startsWith("memory-safety:"));
  const memoryRiskModules = [...new Set(memoryConcerns.map((c) => c.id.slice("memory-safety:".length)))];
  const realSecurityConcerns = repo.security.concerns.filter((c) => c.id.startsWith("usb:") || c.id === "scanner:skill-trust");
  const currentTechIds = new Set(repo.technologies.map((t) => t.id));
  if (repo.primaryLanguage !== UNKNOWN) {
    const lang = resolveTechnology(repo.primaryLanguage)?.id ?? repo.primaryLanguage.toLowerCase();
    currentTechIds.add(lang);
  }
  // A user-declared current technology is an input when it agrees with the
  // repository (or when the repository has no detected technology). A
  // contradicting declaration stays visible as an unverified warning and does
  // not override verified repository discovery.
  if (currentTechnology?.declaredId && !currentTechnology.conflict) {
    currentTechIds.add(currentTechnology.declaredId);
  }
  const currentTech = repo.technologies.find((t) => t.id === "typescript" || t.id === "javascript" || t.id === "rust" || t.id === "go" || t.id === "c" || t.id === "cpp");
  const declaredEcosystem = currentTechnology?.declaredId && !currentTechnology.conflict
    ? resolveTechnology(currentTechnology.declared)?.ecosystem ?? null
    : null;
  const currentEcosystem = currentTech ? resolveTechnology(currentTech.name)?.ecosystem ?? null : declaredEcosystem;
  const targetTech = resolveTechnology(request.targetTechnology);
  const targetEcosystem = targetTech?.ecosystem ?? (targetInfo.targetId === "native" ? "apple" : null);
  const targetMatchesCurrent = Boolean(targetInfo.targetId && currentTechIds.has(targetInfo.targetId));
  const sameEcosystemTarget = Boolean(targetEcosystem && currentEcosystem && targetEcosystem === currentEcosystem);
  const blockers = buildBlockers(repo, targetInfo.targetId);
  const incompatibleCount = matrix.filter((r) => (r.category === "dependency" || r.category === "native-binding") && r.status === "incompatible").length;
  const partialCount = matrix.filter((r) => (r.category === "dependency" || r.category === "native-binding") && r.status === "partial").length;
  const mockHigh = repo.security.mockDetector.high;
  const mockMedium = repo.security.mockDetector.medium;
  const optimizationNeed = clamp(
    repo.technicalDebt.findings.length * 4 +
    mockHigh * 8 +
    mockMedium * 2 +
    realSecurityConcerns.length * 15 +
    memoryRiskModules.length * 20 +
    (repo.security.usbTrust.critical + repo.security.usbTrust.high) * 12,
  );
  const meaningfulOptimization = optimizationNeed >= 10;
  const allSignals = repo.requirementSignals ?? [];
  const signals = {
    postgres: allSignals.filter((s) => s.id.startsWith("postgres-requirement")),
    microservices: allSignals.filter((s) => s.id.startsWith("microservices-requirement")),
    tauri: allSignals.filter((s) => s.id.startsWith("tauri-requirement")),
    native: allSignals.filter((s) => s.id.startsWith("native-mobile-requirement")),
  };
  const isElectronToTauri = currentTechIds.has("electron") && targetInfo.targetId === "tauri";
  const isRnToNative = currentTechIds.has("react-native") && targetInfo.targetId === "native";
  const isSqliteToPg = currentTechIds.has("sqlite") && targetInfo.targetId === "postgresql";
  const isMonolithToMicro = targetInfo.targetId === "microservices";
  const isMemorySafeTarget = targetInfo.targetId === "rust" || targetInfo.targetId === "go";
  // Requirement signals are unverified claims; README lines count 0.25 and
  // manifest/config lines 0.5, so a single claim cannot dominate verified code.
  const postgresSignalStrength = requirementSignalStrength(signals.postgres);
  const pgRequirementConfirmed = postgresSignalStrength >= 1;
  const microStrength = requirementSignalStrength(signals.microservices);
  const tauriStrength = requirementSignalStrength(signals.tauri);
  const nativeStrength = requirementSignalStrength(signals.native);

  let necessity = 0;
  if (memoryRiskModules.length > 0) {
    necessity += isMemorySafeTarget ? Math.min(55, 30 + memoryRiskModules.length * 10) : Math.min(35, 15 + memoryRiskModules.length * 5);
  }
  if (realSecurityConcerns.length > 0) necessity += Math.min(35, realSecurityConcerns.length * 15);
  if (isSqliteToPg) {
    necessity += postgresSignalStrength <= 0
      ? 10
      : Math.round(Math.min(80, 55 * Math.min(1, postgresSignalStrength) + 25 * Math.min(1, Math.max(0, postgresSignalStrength - 1))));
  }
  if (isMonolithToMicro) necessity += microStrength >= 1 ? 45 : microStrength >= 0.5 ? 25 : microStrength > 0 ? 15 : 5;
  if (isElectronToTauri) necessity += tauriStrength >= 1 ? 35 : tauriStrength >= 0.5 ? 25 : 15;
  if (isRnToNative) necessity += nativeStrength >= 1 ? 35 : nativeStrength >= 0.5 ? 25 : 15;
  necessity = clamp(necessity);

  const provisionalCtx = {
    repo, request, targetId: targetInfo.targetId, targetName: targetInfo.targetName,
    targetAssessable: targetInfo.targetAssessable, targetTechCategory: targetInfo.targetCategory,
    currentTechIds, currentEcosystem, targetEcosystem, sameEcosystemTarget, targetMatchesCurrent,
    memoryRiskModules, memoryEvidence: memoryConcerns.flatMap((c) => c.evidence).slice(0, 4),
    realSecurityConcerns, realSecurityEvidence: realSecurityConcerns.flatMap((c) => c.evidence).slice(0, 4),
    mockHigh, mockMedium, optimizationNeed, meaningfulOptimization, necessity,
    signals, isElectronToTauri, isRnToNative, isSqliteToPg, isMonolithToMicro, isMemorySafeTarget,
    postgresSignalStrength, pgRequirementConfirmed,
  };
  const targetSuitability = computeTargetSuitability(provisionalCtx, matrix);
  return { ...provisionalCtx, targetSuitability, blockers, incompatibleCount, partialCount };
}

function criterion(
  ctx: DecisionContext,
  id: CriterionId,
  score: ScoreValue,
  rationale: string,
  evidence: MigrationEvidence[] = [],
): CriterionAssessment {
  return {
    criterion: id,
    weight: CRITERIA_WEIGHTS[id],
    score,
    rationale,
    evidence: score === UNKNOWN ? [] : uniqueEvidence(evidence),
  };
}

function buildAlternatives(ctx: DecisionContext, insufficient: boolean): MigrationAlternative[] {
  if (insufficient) {
    return MIGRATION_ALTERNATIVE_IDS.map((id) => ({
      id,
      label: alternativeLabel(id),
      description: alternativeDescription(id),
      weightedScore: UNKNOWN,
      confidence: "insufficient",
      criteria: CRITERIA_IDS.map((criterionId) =>
        criterion(ctx, criterionId, UNKNOWN, "Insufficient repository evidence to score this criterion reliably."),
      ),
      eliminated: false,
      eliminationReason: null,
      evidence: [],
    }));
  }

  const currentStackKnown = ctx.repo.primaryLanguage !== UNKNOWN || ctx.repo.technologies.length > 0;
  const stackEvidence = uniqueEvidence(ctx.repo.technologies.slice(0, 3).flatMap((t) => t.evidence));
  const depEvidence = uniqueEvidence(ctx.repo.dependencies.flatMap((d) => d.evidence));
  const platformEvidence = uniqueEvidence(ctx.repo.platformApis.map((p) => p.evidence));
  const testEvidence = uniqueEvidence(ctx.repo.tests.totalTestFiles > 0 ? ctx.repo.tests.evidence : []);
  const apiEvidence = uniqueEvidence(ctx.repo.backwardCompatibility.evidence);
  const ciEvidence = ctx.repo.build.ciPipelinePresent ? uniqueEvidence(ctx.repo.build.evidence) : [];
  const blockerGapEvidence = uniqueEvidence([
    ...ctx.repo.targetGaps.flatMap((g) => g.evidence),
    ...ctx.blockers.flatMap((b) => b.evidence),
  ]);
  const pgSignalEvidence = uniqueEvidence(ctx.signals.postgres.map((s) => s.evidence));
  const migrationSignalEvidence = uniqueEvidence([
    ...ctx.signals.postgres.map((s) => s.evidence),
    ...ctx.signals.microservices.map((s) => s.evidence),
    ...ctx.signals.tauri.map((s) => s.evidence),
    ...ctx.signals.native.map((s) => s.evidence),
  ]);
  const memoryEvidence = uniqueEvidence(ctx.memoryEvidence);
  const realSecurityEvidence = uniqueEvidence(ctx.realSecurityEvidence);
  const securityEvidence = uniqueEvidence([...memoryEvidence, ...realSecurityEvidence]);
  const debtEvidence = uniqueEvidence([...ctx.repo.technicalDebt.evidence, ...ctx.realSecurityEvidence]);
  const maintenanceEvidence = uniqueEvidence([...debtEvidence, ...memoryEvidence, ...pgSignalEvidence]);
  const behaviorEvidence = uniqueEvidence([
    ...testEvidence,
    ...apiEvidence,
    ...ciEvidence,
    ...blockerGapEvidence,
    ...(ctx.isSqliteToPg && ctx.pgRequirementConfirmed ? pgSignalEvidence : []),
    ...memoryEvidence,
  ]);
  const targetBehaviorEvidence = uniqueEvidence([...behaviorEvidence, ...debtEvidence]);
  const hasDeps = ctx.repo.dependencies.length > 0;
  const hasPlatformApis = ctx.repo.platformApis.length > 0;
  const hasBlockersOrGaps = blockerGapEvidence.length > 0;
  const hasDebtEvidence = debtEvidence.length > 0 || ctx.meaningfulOptimization || ctx.optimizationNeed >= 10;
  const hasRealSecurity = ctx.memoryRiskModules.length > 0 || ctx.realSecurityConcerns.length > 0;
  const pgUnmet = ctx.isSqliteToPg && ctx.pgRequirementConfirmed;
  // A criterion becomes numeric only when repository evidence supports that
  // specific assessment. Bare rubric constants and unrelated file-presence
  // records stay UNKNOWN and do not inflate coverage or confidence.
  const hasBehaviorBasis =
    testEvidence.length > 0 ||
    apiEvidence.length > 0 ||
    ciEvidence.length > 0;
  const migrationFeatureKnown =
    hasBehaviorBasis ||
    memoryEvidence.length > 0 ||
    hasBlockersOrGaps ||
    pgUnmet;
  const confirmedMigrationNeed =
    pgUnmet ||
    hasRealSecurity ||
    memoryEvidence.length > 0 ||
    ctx.necessity >= 45 ||
    requirementSignalStrength(ctx.signals.microservices) >= 1 ||
    requirementSignalStrength(ctx.signals.tauri) >= 1 ||
    requirementSignalStrength(ctx.signals.native) >= 1;
  const targetKnown = Boolean(ctx.targetId && ctx.targetAssessable);
  const sameTarget = ctx.sameEcosystemTarget || ctx.targetMatchesCurrent;
  const memorySafeRisk = ctx.memoryRiskModules.length > 0 && ctx.isMemorySafeTarget;

  return MIGRATION_ALTERNATIVE_IDS.map((id) => {
    const isStay = id === "STAY";
    const isOptimize = id === "STAY_AND_OPTIMIZE";
    const isPartial = id === "PARTIAL_MIGRATION";
    const isIncremental = id === "INCREMENTAL_MIGRATION";
    const isFull = id === "FULL_MIGRATION";

    if (isStay) {
      const securityKnown = hasRealSecurity || pgUnmet;
      const maintainKnown = hasDebtEvidence || ctx.meaningfulOptimization || ctx.necessity >= 45 || pgUnmet;
      const dependencyKnown = hasDeps;
      const platformKnown = hasPlatformApis || pgUnmet || hasDeps;
      const featureKnown = hasBehaviorBasis;
      const regressionKnown = hasBehaviorBasis;
      const opsKnown = hasDebtEvidence || pgUnmet || hasDeps || ctx.repo.build.containerized;
      const longTermKnown = hasDebtEvidence || pgUnmet || hasRealSecurity;
      const userKnown = pgUnmet;
      const securityScore = hasRealSecurity ? 15 : pgUnmet ? 35 : 50;
      const maintain = pgUnmet ? 20 : ctx.meaningfulOptimization || ctx.necessity >= 45 ? 30 : 78;
      const longTerm = pgUnmet ? 20 : ctx.meaningfulOptimization || ctx.necessity >= 45 ? 35 : 78;
      const platformScore = pgUnmet ? 35 : hasPlatformApis ? 85 : 92;
      const featureScore = pgUnmet ? 35 : 100;
      const opsScore = pgUnmet ? 35 : 80;
      const criteria: CriterionAssessment[] = [
        criterion(ctx, "performance_benefit", UNKNOWN, "No performance change is measured or promised by staying on the current stack.", []),
        criterion(ctx, "memory_cpu_efficiency", UNKNOWN, "No memory/CPU measurement is available for this decision.", []),
        criterion(ctx, "security_improvement",
          securityKnown ? securityScore : UNKNOWN,
          !securityKnown
            ? "No concrete security defect or requirement evidence was found; the security impact of staying remains UNKNOWN."
            : ctx.memoryRiskModules.length > 0
              ? "Staying leaves the detected memory-safety risk in place."
              : ctx.realSecurityConcerns.length > 0
                ? "Staying does not by itself resolve the detected security findings."
                : "Staying on SQLite does not satisfy the recorded concurrent/multi-tenant/row-level/PITR requirement.",
          hasRealSecurity ? securityEvidence : pgSignalEvidence),
        criterion(ctx, "maintainability",
          maintainKnown ? maintain : UNKNOWN,
          !maintainKnown
            ? "No maintainability finding or requirement evidence was found; staying maintainability remains UNKNOWN."
            : pgUnmet
              ? "Explicit multi-client/row-level/PITR requirement signals remain unmet and workarounds keep maintenance cost elevated."
              : "Existing debt/risks remain and keep maintenance cost elevated.",
          maintenanceEvidence),
        criterion(ctx, "dependency_compatibility",
          dependencyKnown ? 90 : UNKNOWN,
          dependencyKnown ? "Current dependencies are already wired to the current runtime." : "No dependency manifest was found; dependency compatibility is not assessed.",
          depEvidence),
        criterion(ctx, "platform_compatibility",
          platformKnown ? platformScore : UNKNOWN,
          !platformKnown
            ? "No platform-specific API or requirement evidence was found; platform fit remains UNKNOWN."
            : pgUnmet
              ? "SQLite's local single-writer model conflicts with the recorded multi-replica/concurrent-writer requirement."
              : "Current platform-specific API usage or dependency manifest is present and already implemented on this stack.",
          uniqueEvidence([...platformEvidence, ...(pgUnmet ? pgSignalEvidence : []), ...depEvidence])),
        criterion(ctx, "feature_parity",
          featureKnown ? featureScore : UNKNOWN,
          !featureKnown
            ? "No tests, public contracts, CI or behavior-changing requirement evidence was found; feature parity cannot be assessed."
            : pgUnmet
              ? "The required multi-client/row-level/point-in-time behavior is not provided by the current stack."
              : "No behavior changes are introduced, so feature parity is preserved by definition.",
          behaviorEvidence),
        criterion(ctx, "developer_expertise", currentStackKnown ? 80 : UNKNOWN, currentStackKnown
          ? "The repository itself demonstrates experience with the current stack."
          : "No repository evidence of the current stack or team expertise.", stackEvidence),
        criterion(ctx, "migration_effort", 100, "No migration is performed, so migration effort is zero.", []),
        criterion(ctx, "regression_risk",
          regressionKnown ? 95 : UNKNOWN,
          regressionKnown
            ? "Keeping the working system avoids migration-introduced regressions, with test/CI or behavior evidence present."
            : "No tests, CI or behavior evidence was found to assess regression risk.",
          behaviorEvidence),
        criterion(ctx, "operational_cost",
          opsKnown ? opsScore : UNKNOWN,
          opsKnown
            ? pgUnmet
              ? "Workarounds for concurrent access, row-level isolation and point-in-time recovery add operational risk."
              : "No new runtime or operational component is introduced; the current dependency/build footprint is observed."
            : "No deployment/build/dependency evidence was found; operational cost remains UNKNOWN.",
          uniqueEvidence([...maintenanceEvidence, ...depEvidence])),
        criterion(ctx, "long_term_maintenance_cost",
          longTermKnown ? longTerm : UNKNOWN,
          longTermKnown
            ? pgUnmet
              ? "Unmet storage requirements keep long-term maintenance and workaround cost elevated."
              : "Known debt/security/requirements keep long-term maintenance cost under pressure."
            : "No maintenance evidence was found; long-term maintenance cost remains UNKNOWN.",
          maintenanceEvidence),
        criterion(ctx, "rollback_feasibility", 100, "No change means nothing to roll back.", []),
        criterion(ctx, "user_visible_benefits",
          userKnown ? 35 : UNKNOWN,
          userKnown
            ? "Required multi-client behavior remains missing, so users do not benefit from staying as-is."
            : "No measured user-visible benefit is available; remains UNKNOWN.",
          pgSignalEvidence),
      ];
      return alternativeResult(ctx, id, criteria, false, null);
    }

    if (isOptimize) {
      const securityKnown = hasRealSecurity || pgUnmet;
      const maintainKnown = hasDebtEvidence || memorySafeRisk || pgUnmet;
      const dependencyKnown = hasDeps;
      const platformKnown = hasPlatformApis || pgUnmet || hasDeps || hasBlockersOrGaps;
      const featureKnown = hasBehaviorBasis;
      const effortKnown = hasDebtEvidence || memorySafeRisk || hasRealSecurity || pgUnmet;
      const riskKnown = hasBehaviorBasis || hasDebtEvidence || memorySafeRisk || hasRealSecurity || pgUnmet;
      const opsKnown = hasDebtEvidence || pgUnmet || hasDeps || memorySafeRisk || hasRealSecurity || hasBlockersOrGaps;
      const longTermKnown = hasDebtEvidence || pgUnmet || memorySafeRisk || hasRealSecurity;
      const rollbackKnown = hasDebtEvidence || pgUnmet || memorySafeRisk || hasRealSecurity;
      const userKnown = hasDebtEvidence || pgUnmet || memorySafeRisk || hasRealSecurity;
      const securityScore = memorySafeRisk ? 55 : pgUnmet ? 35 : hasRealSecurity ? 65 : 45;
      const meaningful = ctx.meaningfulOptimization;
      const maintain = pgUnmet ? 35 : memorySafeRisk ? 60 : meaningful ? 70 : 50;
      const longTerm = pgUnmet ? 25 : memorySafeRisk ? 60 : meaningful ? 72 : 55;
      const effortScore = pgUnmet ? 75 : memorySafeRisk ? 75 : 85;
      const riskScore = pgUnmet ? 45 : memorySafeRisk ? 70 : 80;
      const opsScore = pgUnmet ? 35 : 78;
      const platformScore = pgUnmet ? 35 : 88;
      const featureScore = pgUnmet ? 35 : 95;
      const criteria: CriterionAssessment[] = [
        criterion(ctx, "performance_benefit", UNKNOWN, "Optimization gains are not measured in advance; benchmark before claiming a benefit.", []),
        criterion(ctx, "memory_cpu_efficiency", UNKNOWN, "No optimization benchmark has been executed; value remains UNKNOWN.", []),
        criterion(ctx, "security_improvement",
          securityKnown ? securityScore : UNKNOWN,
          !securityKnown
            ? "No concrete security defect or requirement evidence was found; optimization security impact remains UNKNOWN."
            : memorySafeRisk
              ? "In-place mitigations can reduce symptoms, but do not remove the whole memory-safety class; the root cause remains."
              : pgUnmet
                ? "In-place tuning of SQLite cannot satisfy the recorded multi-tenant/concurrency/RLS/PITR requirement."
                : "Targeted hardening/verification can address detected security findings in place.",
          hasRealSecurity ? securityEvidence : pgSignalEvidence),
        criterion(ctx, "maintainability",
          maintainKnown ? maintain : UNKNOWN,
          !maintainKnown
            ? "No concrete maintainability finding or requirement was found; remains UNKNOWN."
            : pgUnmet
              ? "Requirement gaps force workarounds; in-place cleanup does not remove them."
              : memorySafeRisk
                ? "Bounded fixes reduce symptoms but leave the memory-safety class in the codebase."
                : "Addressing concrete debt/quality findings in place improves maintainability without a platform rewrite.",
          maintenanceEvidence),
        criterion(ctx, "dependency_compatibility",
          dependencyKnown ? 85 : UNKNOWN,
          dependencyKnown ? "Optimization keeps the current dependency ecosystem, avoiding replacement risk." : "No dependency manifest was found; dependency compatibility is not assessed.",
          depEvidence),
        criterion(ctx, "platform_compatibility",
          platformKnown ? platformScore : UNKNOWN,
          !platformKnown
            ? "No platform API or target-gap evidence was found; platform compatibility remains UNKNOWN."
            : pgUnmet
              ? "Single-writer SQLite cannot meet the recorded multi-replica/concurrent requirement."
              : "Current platform support stays intact; detected platform API usage is preserved.",
          uniqueEvidence([...platformEvidence, ...(pgUnmet ? pgSignalEvidence : []), ...blockerGapEvidence, ...depEvidence])),
        criterion(ctx, "feature_parity",
          featureKnown ? featureScore : UNKNOWN,
          !featureKnown
            ? "No tests, public contracts, CI or behavior evidence was found; feature parity remains UNKNOWN."
            : pgUnmet
              ? "In-place optimization cannot add multi-client/row-level/PITR behavior required by repository text."
              : "In-place optimization preserves existing behavior when covered by tests/contracts.",
          behaviorEvidence),
        criterion(ctx, "developer_expertise", currentStackKnown ? 80 : UNKNOWN, currentStackKnown
          ? "Work remains in the stack already present in the repository."
          : "No repository evidence of stack/team expertise.", stackEvidence),
        criterion(ctx, "migration_effort",
          effortKnown ? effortScore : UNKNOWN,
          !effortKnown
            ? "No in-place debt/risk evidence was found; optimization effort remains UNKNOWN."
            : pgUnmet
              ? "Tuning effort does not close the requirement gap; migration is still needed."
              : memorySafeRisk
                ? "Mitigation is smaller than migration but leaves residual risk."
                : "Optimization effort is smaller than a technology migration and is supported by concrete findings.",
          uniqueEvidence([...maintenanceEvidence, ...blockerGapEvidence])),
        criterion(ctx, "regression_risk",
          riskKnown ? riskScore : UNKNOWN,
          !riskKnown
            ? "No tests, CI or debt evidence was found; regression risk of optimization remains UNKNOWN."
            : pgUnmet
              ? "Keeping an inadequate storage engine risks concurrency/data-integrity issues."
              : memorySafeRisk
                ? "In-place fixes carry residual regression and memory-safety risk."
                : "Incremental in-place changes carry less regression risk than a migration.",
          targetBehaviorEvidence),
        criterion(ctx, "operational_cost",
          opsKnown ? opsScore : UNKNOWN,
          !opsKnown
            ? "No dependency, build or requirement evidence was found; operational cost remains UNKNOWN."
            : pgUnmet
              ? "Workarounds do not remove the operational risk of local SQLite under concurrent/replica requirements."
              : "No new operational stack is introduced; current dependencies/build footprint are observed.",
          uniqueEvidence([...maintenanceEvidence, ...depEvidence, ...blockerGapEvidence])),
        criterion(ctx, "long_term_maintenance_cost",
          longTermKnown ? longTerm : UNKNOWN,
          !longTermKnown
            ? "No debt/risk/requirement evidence was found; long-term maintenance cost remains UNKNOWN."
            : pgUnmet
              ? "Unmet requirements keep workaround and maintenance cost elevated."
              : memorySafeRisk
                ? "Residual memory-safety risk remains part of long-term maintenance."
                : "Paying down concrete findings reduces long-term maintenance drag.",
          maintenanceEvidence),
        criterion(ctx, "rollback_feasibility",
          rollbackKnown ? 90 : UNKNOWN,
          rollbackKnown
            ? "In-place changes are small and revertible; concrete findings define rollback scope."
            : "No optimization finding evidence was found; rollback scope remains UNKNOWN.",
          maintenanceEvidence),
        criterion(ctx, "user_visible_benefits",
          userKnown ? (pgUnmet ? 35 : memorySafeRisk ? 40 : meaningful ? 50 : 35) : UNKNOWN,
          !userKnown
            ? "No measured user-visible benefit is available; remains UNKNOWN."
            : pgUnmet
              ? "Required multi-client behavior remains missing, so users do not benefit from tuning alone."
              : memorySafeRisk
                ? "Small reliability gains are possible; no measured UX improvement is claimed."
                : "Fixing concrete quality/security findings may help users indirectly; no measured UX gain is claimed.",
          uniqueEvidence([...maintenanceEvidence, ...pgSignalEvidence])),
      ];
      return alternativeResult(ctx, id, criteria, false, null);
    }

    // Migration alternatives: PARTIAL / INCREMENTAL / FULL.
    const notAssessable = !targetKnown;
    if (notAssessable) {
      const reason = !ctx.targetId
        ? "No target technology was selected; migration alternatives cannot be evaluated."
        : `Target technology "${ctx.targetName}" is not in the source-backed knowledge table; compatibility cannot be scored.`;
      return alternativeResult(
        ctx,
        id,
        CRITERIA_IDS.map((criterionId) => criterion(ctx, criterionId, UNKNOWN, reason)),
        true,
        reason,
      );
    }

    const targetSuite = typeof ctx.targetSuitability === "number" ? ctx.targetSuitability : 50;
    const blockers = ctx.blockers.length;
    const pgRequired = ctx.isSqliteToPg && ctx.pgRequirementConfirmed;
    let securityScore = ctx.memoryRiskModules.length > 0 && ctx.isMemorySafeTarget
      ? 80
      : ctx.realSecurityConcerns.length > 0 && ctx.isMemorySafeTarget
        ? 65
        : ctx.isElectronToTauri
          ? 45
          : ctx.isRnToNative
            ? 45
            : ctx.isSqliteToPg
              ? pgRequired ? 65 : 50
              : ctx.isMonolithToMicro
                ? 30
                : 45;
    let maintainScore = ctx.isMonolithToMicro
      ? 35
      : ctx.isSqliteToPg
        ? pgRequired ? 70 : 55
        : ctx.isElectronToTauri
          ? 45
          : ctx.isRnToNative
            ? 50
            : ctx.targetId === "rust" || ctx.targetId === "go"
              ? 60
              : 55;
    const compatScore = isPartial
      ? clamp(targetSuite + 15 - blockers * 4)
      : isIncremental
        ? clamp(targetSuite + (pgRequired ? 15 : 8) - blockers * (pgRequired ? 4 : 6))
        : clamp(targetSuite - blockers * 8);
    let platformScore: number;
    if (ctx.isRnToNative) platformScore = isFull ? 70 : isPartial ? 55 : 60;
    else if (ctx.isElectronToTauri) platformScore = clamp(targetSuite + (isPartial ? 10 : 5) - blockers * 4);
    else if (ctx.isSqliteToPg) platformScore = pgRequired ? (isFull ? 65 : isPartial ? 75 : 80) : 70;
    else if (ctx.isMonolithToMicro) platformScore = 55;
    else platformScore = clamp(targetSuite + (isPartial ? 10 : 0) - blockers * 4);
    let featureScore: number;
    if (isPartial) featureScore = ctx.isSqliteToPg ? (pgRequired ? 75 : 85) : 85;
    else if (isIncremental) featureScore = ctx.isRnToNative ? 55 : ctx.isElectronToTauri ? 60 : ctx.isSqliteToPg ? (pgRequired ? 85 : 70) : 75;
    else featureScore = ctx.isRnToNative || ctx.isElectronToTauri ? 40 : ctx.isSqliteToPg ? 60 : sameTarget ? 80 : 55;
    featureScore = clamp(featureScore - blockers * 3);
    const expertiseScore = sameTarget ? 80 : UNKNOWN;
    let effortScore = isPartial ? 55 : isIncremental ? 35 : 15;
    if (ctx.isSqliteToPg && pgRequired) effortScore = isFull ? 30 : isIncremental ? 52 : 50;
    effortScore += sameTarget ? 25 : 0;
    effortScore -= blockers * 5;
    if (ctx.isRnToNative) effortScore -= 10;
    if (ctx.isElectronToTauri) effortScore -= 5;
    if (ctx.isMonolithToMicro) effortScore -= 5;
    effortScore = clamp(effortScore, 5, 85);
    let riskScore = isPartial ? 60 : isIncremental ? 50 : 25;
    if (ctx.isSqliteToPg && pgRequired) riskScore = isFull ? 20 : isIncremental ? 62 : 55;
    riskScore += sameTarget ? 15 : 0;
    riskScore -= blockers * 5;
    if (ctx.isRnToNative) riskScore -= 10;
    if (ctx.isElectronToTauri) riskScore -= 5;
    if (ctx.isMonolithToMicro) riskScore -= 15;
    riskScore = clamp(riskScore, 5, 85);
    let opsScore = isPartial ? 65 : isIncremental ? 55 : 40;
    if (ctx.isSqliteToPg && pgRequired) opsScore = isFull ? 45 : isIncremental ? 68 : 62;
    opsScore += sameTarget ? 10 : 0;
    opsScore -= blockers * 4;
    if (ctx.isMonolithToMicro) opsScore -= isFull ? 20 : 10;
    opsScore = clamp(opsScore, 5, 85);
    let longTerm = isPartial ? 65 : isIncremental ? 60 : 55;
    if (ctx.isSqliteToPg && pgRequired) longTerm = isFull ? 50 : isIncremental ? 72 : 66;
    if (ctx.isMemorySafeTarget && ctx.memoryRiskModules.length > 0) longTerm += 5;
    if (ctx.isElectronToTauri) longTerm = 45;
    if (ctx.isRnToNative) longTerm = 45;
    if (ctx.isMonolithToMicro) longTerm = 25;
    longTerm = clamp(longTerm - blockers * 3, 10, 80);
    let rollbackScore = isPartial ? 75 : isIncremental ? 60 : 25;
    if (ctx.isSqliteToPg && pgRequired) rollbackScore = isFull ? 20 : isIncremental ? 68 : 62;
    if (ctx.isMonolithToMicro) rollbackScore -= 10;
    rollbackScore = clamp(rollbackScore - blockers * 2, 5, 85);
    let userScore = ctx.isRnToNative ? 45 : ctx.isElectronToTauri ? 40 : ctx.isSqliteToPg ? 45 : ctx.isMonolithToMicro ? 25 : 35;
    if (ctx.isSqliteToPg && pgRequired) userScore = 55;
    userScore = clamp(userScore);
    if (memorySafeRisk && isPartial) {
      // Isolating the concrete risky module into a memory-safe target removes
      // the root cause instead of only patching symptoms in place.
      securityScore = 92;
      maintainScore = 75;
      featureScore = Math.max(featureScore, 85);
      effortScore = Math.max(effortScore, 65);
      riskScore = Math.max(riskScore, 70);
      longTerm = Math.max(longTerm, 78);
      rollbackScore = Math.max(rollbackScore, 80);
    }

    const securityKnown = hasRealSecurity || pgUnmet;
    const maintainKnown = confirmedMigrationNeed;
    const dependencyKnown = hasDeps || hasBlockersOrGaps;
    const platformKnown = hasPlatformApis || pgUnmet || hasBlockersOrGaps;
    const featureKnown = migrationFeatureKnown;
    const effortKnown = confirmedMigrationNeed;
    const riskKnown = confirmedMigrationNeed;
    const opsKnown = confirmedMigrationNeed;
    const longTermKnown = confirmedMigrationNeed;
    const rollbackKnown = confirmedMigrationNeed;
    const userKnown = pgUnmet;

    const criteria: CriterionAssessment[] = [
      criterion(ctx, "performance_benefit", UNKNOWN, "No same-workload target benchmark exists; performance benefit remains UNKNOWN until measured.", []),
      criterion(ctx, "memory_cpu_efficiency", UNKNOWN, "No target memory/CPU measurement exists; value remains UNKNOWN.", []),
      criterion(ctx, "security_improvement",
        securityKnown ? securityScore : UNKNOWN,
        !securityKnown
          ? "No concrete memory/security risk or requirement evidence exists; target security benefit remains UNKNOWN."
          : ctx.memoryRiskModules.length > 0 && ctx.isMemorySafeTarget
            ? `Target ${ctx.targetName} provides compile-time memory safety for the risky module boundary; this addresses the concrete memory-safety evidence.`
            : "PostgreSQL adds concurrent multi-client access when required, but migration also changes the security/operations surface.",
        uniqueEvidence([...(hasRealSecurity ? securityEvidence : []), ...(pgUnmet ? pgSignalEvidence : [])])),
      criterion(ctx, "maintainability",
        maintainKnown ? maintainScore : UNKNOWN,
        !maintainKnown
          ? "No migration need, task/team evidence or debt finding supports a maintainability score; remains UNKNOWN."
          : ctx.isMonolithToMicro
            ? "Distributed services add operational and debugging complexity without demonstrated team/deploy boundaries."
            : ctx.isElectronToTauri || ctx.isRnToNative
              ? "A second language/runtime boundary must be maintained after a rewrite; no automatic maintainability gain is assumed."
              : "Maintainability is scored from concrete blockers, requirements and scope; no popularity bonus is applied.",
        uniqueEvidence([...maintenanceEvidence, ...blockerGapEvidence])),
      criterion(ctx, "dependency_compatibility",
        dependencyKnown ? compatScore : UNKNOWN,
        dependencyKnown
          ? blockers > 0
            ? `${blockers} blocking/partial dependency incompatibility(ies) detected for ${ctx.targetName}.`
            : `Dependencies/target gaps were analyzed; target suitability rubric is ${targetSuite}.`
          : "No dependency manifest or target-gap evidence exists; dependency compatibility remains UNKNOWN.",
        uniqueEvidence([...depEvidence, ...blockerGapEvidence])),
      criterion(ctx, "platform_compatibility",
        platformKnown ? platformScore : UNKNOWN,
        platformKnown
          ? ctx.repo.platformApis.length > 0
            ? `${ctx.repo.platformApis.length} platform-specific API usage(s) detected; each needs explicit target verification.`
            : "Target-gap or requirement evidence drives platform compatibility; no untested claim is made."
          : "No platform API, requirement or target-gap evidence exists; platform compatibility remains UNKNOWN.",
        uniqueEvidence([...platformEvidence, ...(pgUnmet ? pgSignalEvidence : []), ...blockerGapEvidence])),
      criterion(ctx, "feature_parity",
        featureKnown ? featureScore : UNKNOWN,
        featureKnown
          ? ctx.isRnToNative
            ? "React Native UI/navigation/native modules require platform rewrites; feature parity risk is high."
            : ctx.isElectronToTauri
              ? "Electron main-process and native-module behavior must be reimplemented or wrapped; parity is not automatic."
              : ctx.isSqliteToPg
                ? "Relational behavior is mostly preservable, but SQL dialect, transactions and connection semantics must be verified."
                : "Feature parity depends on characterization tests and public contracts; it is not assumed."
          : "No tests, public contracts, CI or behavior-changing requirement evidence exists; feature parity remains UNKNOWN.",
        targetBehaviorEvidence),
      criterion(ctx, "developer_expertise", expertiseScore, expertiseScore === UNKNOWN
        ? "Team expertise in the target technology is not evidenced by this repository and is not invented."
        : "Target matches the existing evidenced ecosystem.", stackEvidence),
      criterion(ctx, "migration_effort",
        effortKnown ? effortScore : UNKNOWN,
        effortKnown
          ? `Ordinal effort rubric (higher = less effort) for ${id}; scope, ${blockers} blocker(s) and concrete need evidence included.`
          : "No migration need, blocker or requirement evidence exists; effort remains UNKNOWN.",
        uniqueEvidence([...maintenanceEvidence, ...blockerGapEvidence, ...pgSignalEvidence])),
      criterion(ctx, "regression_risk",
        riskKnown ? riskScore : UNKNOWN,
        riskKnown
          ? `Ordinal risk rubric (higher = lower risk) for ${id}; blockers, tests and cross-runtime changes are considered.`
          : "No migration need, blocker or test evidence exists; regression risk remains UNKNOWN.",
        uniqueEvidence([...testEvidence, ...maintenanceEvidence, ...blockerGapEvidence, ...(ctx.repo.build.ciPipelinePresent ? ciEvidence : [])])),
      criterion(ctx, "operational_cost",
        opsKnown ? opsScore : UNKNOWN,
        opsKnown
          ? ctx.isMonolithToMicro
            ? "Microservices add network, deployment and observability operations; no measured cost figure is claimed."
            : "Operational-cost rubric driven by blockers, requirements and scope; no currency estimate is fabricated."
          : "No migration need, blocker or requirement evidence exists; operational cost remains UNKNOWN.",
        uniqueEvidence([...maintenanceEvidence, ...blockerGapEvidence, ...pgSignalEvidence])),
      criterion(ctx, "long_term_maintenance_cost",
        longTermKnown ? longTerm : UNKNOWN,
        longTermKnown
          ? `Long-term maintenance rubric for ${id} driven by concrete findings, blockers and requirements; no invented cost figure.`
          : "No maintenance need or debt evidence exists; long-term cost remains UNKNOWN.",
        uniqueEvidence([...maintenanceEvidence, ...blockerGapEvidence])),
      criterion(ctx, "rollback_feasibility",
        rollbackKnown ? rollbackScore : UNKNOWN,
        rollbackKnown
          ? isFull
            ? "A full rewrite/cutover is harder to roll back than a partial or incremental migration."
            : "A bounded or phased change provides a clearer rollback point."
          : "No migration need, blocker or requirement evidence exists; rollback feasibility remains UNKNOWN.",
        uniqueEvidence([...blockerGapEvidence, ...memoryEvidence, ...pgSignalEvidence])),
      criterion(ctx, "user_visible_benefits",
        userKnown ? userScore : UNKNOWN,
        userKnown
          ? "Required multi-client behavior is recorded in repository requirement signals; no measured UX gain beyond it is claimed."
          : "No measured user-visible benefit is available; remains UNKNOWN.",
        pgSignalEvidence),
    ];

    let eliminated = false;
    let eliminationReason: string | null = null;
    if (id === "FULL_MIGRATION" && (ctx.incompatibleCount > 0 || (ctx.blockers.length > 0 && (ctx.isElectronToTauri || ctx.isRnToNative)))) {
      eliminated = true;
      eliminationReason = `${ctx.blockers.length} blocking/incompatible dependency(ies) must be resolved before a full migration is feasible.`;
    } else if (ctx.isMonolithToMicro && requirementSignalStrength(ctx.signals.microservices) < 1) {
      eliminated = true;
      eliminationReason = "No confirmed evidence of independent deployment, team ownership or scaling needs; requirement text alone is unverified and microservices would add distributed operational overhead without a demonstrated problem.";
    }
    return alternativeResult(ctx, id, criteria, eliminated, eliminationReason);
  });
}

function contextSignalsEvidence(ctx: DecisionContext): MigrationEvidence[] {
  return (ctx.repo.requirementSignals ?? []).map((s) => s.evidence);
}


function alternativeResult(
  ctx: DecisionContext,
  id: MigrationAlternativeId,
  criteria: CriterionAssessment[],
  eliminated: boolean,
  eliminationReason: string | null,
): MigrationAlternative {
  const score = computeAlternativeScore(criteria);
  const confidence: ConfidenceLevel = eliminated
    ? "low"
    : score.weightedScore === UNKNOWN
      ? "insufficient"
      : score.evidenceCoverage >= MIN_ALTERNATIVE_COVERAGE
        ? "medium"
        : "low";
  return {
    id,
    label: alternativeLabel(id),
    description: alternativeDescription(id),
    weightedScore: score.weightedScore,
    rawWeightedScore: score.rawWeightedScore,
    evidenceCoverage: score.evidenceCoverage,
    confidence,
    criteria,
    eliminated,
    eliminationReason,
    evidence: uniqueEvidence(criteria.flatMap((c) => c.evidence)),
  };
}

function alternativeLabel(id: MigrationAlternativeId): string {
  switch (id) {
    case "STAY": return "Stay on current technology";
    case "STAY_AND_OPTIMIZE": return "Stay and optimize";
    case "PARTIAL_MIGRATION": return "Partially migrate selected modules";
    case "INCREMENTAL_MIGRATION": return "Incremental/hybrid migration";
    case "FULL_MIGRATION": return "Full rewrite/migration";
  }
}

function alternativeDescription(id: MigrationAlternativeId): string {
  switch (id) {
    case "STAY": return "Keep the current stack unchanged.";
    case "STAY_AND_OPTIMIZE": return "Keep the current stack and fix concrete findings in place.";
    case "PARTIAL_MIGRATION": return "Move only modules with an evidence-backed need.";
    case "INCREMENTAL_MIGRATION": return "Introduce the target in phases with rollback points.";
    case "FULL_MIGRATION": return "Rewrite or migrate the whole system to the target.";
  }
}

function selectedAlternative(alternatives: MigrationAlternative[], decision: MigrationDecision): MigrationAlternative | null {
  return alternatives.find((a) => a.id === decision) ?? null;
}

function pickBestAlternative(alternatives: MigrationAlternative[]): MigrationAlternative {
  const scored = alternatives
    .filter((a) => !a.eliminated && typeof a.weightedScore === "number" && (a.evidenceCoverage ?? 0) >= MIN_ALTERNATIVE_COVERAGE)
    .sort((a, b) => (b.weightedScore as number) - (a.weightedScore as number));
  if (scored.length > 0) return scored[0];
  const fallback = alternatives.find((a) => a.id === "STAY") ?? alternatives[0];
  return fallback;
}

/**
 * Decision-specific evidence coverage. File count / discovery completeness are
 * deliberately NOT inputs here: only the selected alternative's assessed
 * criteria, verified criterion evidence, concrete verified non-file findings
 * and target rule coverage contribute.
 */
function computeDecisionEvidenceCoverage(ctx: DecisionContext, selected: MigrationAlternative | null): number {
  if (!selected) return 0;
  const known = selected.criteria.filter((c): c is CriterionAssessment & { score: number } => typeof c.score === "number");
  const knownWeight = known.reduce((sum, c) => sum + c.weight, 0);
  const verifiedCriteriaWeight = known
    .filter((c) => c.evidence.some((e) => e.verification === "verified" && e.kind !== "file"))
    .reduce((sum, c) => sum + c.weight, 0);
  let points = 30 * (knownWeight / TOTAL_CRITERIA_WEIGHT);
  points += 25 * (verifiedCriteriaWeight / TOTAL_CRITERIA_WEIGHT);
  const verifiedIds = new Set<string>();
  const addVerified = (items: MigrationEvidence[]) => {
    for (const item of items) {
      // Bare file-presence references do not raise confidence; concrete line,
      // dependency, scanner or measurement evidence does.
      if (item.verification === "verified" && item.kind !== "file") verifiedIds.add(item.id);
    }
  };
  for (const criterion of selected.criteria) addVerified(criterion.evidence);
  for (const blocker of ctx.blockers) addVerified(blocker.evidence);
  addVerified(ctx.memoryEvidence);
  addVerified(ctx.realSecurityEvidence);
  points += Math.min(15, verifiedIds.size * 3);
  if (ctx.targetId && ctx.targetAssessable) points += 5;
  // Existing repository benchmark values are unverified; only verified
  // measurements may contribute and the engine never fabricates them.
  if (ctx.repo.existingPerformance.some((m) => m.evidence.verification === "verified")) points += 5;
  return clamp(round(points));
}

function buildRecommendation(
  ctx: DecisionContext,
  decision: MigrationDecision,
  alternatives: MigrationAlternative[],
  discoveryCoverage: number,
  decisionEvidenceCoverage: number,
  confidence: ConfidenceLevel,
  insufficient: boolean,
): MigrationRecommendation {
  const selected = selectedAlternative(alternatives, decision);
  const rejected = alternatives
    .filter((a) => a.id !== decision)
    .map((a) => ({
      alternative: a.id,
      reason: a.eliminated
        ? a.eliminationReason ?? "Eliminated by policy."
        : a.weightedScore === UNKNOWN
          ? "Insufficient evidence or no assessable target to rank this alternative."
          : (a.evidenceCoverage ?? 0) < MIN_ALTERNATIVE_COVERAGE
            ? `Only ${a.evidenceCoverage ?? 0}% of the total criterion weight is backed by numeric evidence (minimum ${MIN_ALTERNATIVE_COVERAGE}%); insufficient coverage to win even if its positive criteria are high.`
            : `${a.label} scored ${a.weightedScore} (raw ${a.rawWeightedScore ?? UNKNOWN}, coverage ${a.evidenceCoverage ?? UNKNOWN}%) against the selected option (${selected?.weightedScore ?? "N/A"}). ${a.id === "FULL_MIGRATION" && ctx.blockers.length > 0 ? "Blocking dependencies remain unresolved." : ""}`.trim(),
      evidence: a.evidence.slice(0, 3),
    }));
  const rationale: string[] = [];
  let title: string = decision;
  let summary = "";
  if (decision === "INSUFFICIENT_EVIDENCE") {
    title = "Insufficient evidence";
    summary = `Repository discovery coverage is ${discoveryCoverage}% and decision evidence coverage is ${decisionEvidenceCoverage}%; this does not meet the minimum needed for a reliable migration decision.`;
    rationale.push(`Repository discovery coverage ${discoveryCoverage}% is below the threshold (40%) or no source modules/dependencies were found; decision-specific evidence coverage is ${decisionEvidenceCoverage}%.`);
    rationale.push("Unknown values remain UNKNOWN; the engine does not guess a technology winner.");
    rationale.push("Add manifests/source files, tests, build configuration and target details, then re-run the analysis.");
  } else if (decision === "STAY") {
    title = "Stay on the current stack";
    summary = `No evidence-backed migration need outweighs the cost and risk of changing ${ctx.targetName === UNKNOWN ? "the current stack" : `to ${ctx.targetName}`}.`;
    rationale.push("Current stack already satisfies detected runtime/platform requirements; no concrete migration-blocking problem is proven.");
    rationale.push("Migration would add rewrite/regression risk and effort without a measured performance, security or user-visible gain.");
    if (ctx.isSqliteToPg && !ctx.pgRequirementConfirmed) {
      rationale.push(ctx.signals.postgres.length > 0
        ? "Repository text contains unverified PostgreSQL/concurrency claims, but they are not confirmed by multiple signals/config evidence and do not outweigh the measured costs and risks."
        : "Repository context describes a single-user/local desktop application with no server or concurrent-writer requirement; PostgreSQL would add operational cost without a demonstrated need.");
    }
    if (ctx.isMonolithToMicro) {
      rationale.push("This small single-process monolith has one shared database and one team; no independent deployment or separate scaling need was found, so splitting into microservices is not justified.");
    }
    if (ctx.targetId) rationale.push(`Target ${ctx.targetName} does not show a decisive, evidence-backed advantage for this repository; target suitability is ${ctx.targetSuitability}.`);
    if (ctx.blockers.length > 0) rationale.push(`${ctx.blockers.length} blocking/incompatible dependency(ies) would need to be resolved first: ${ctx.blockers.map((b) => b.dependency).join(", ")}.`);
  } else if (decision === "STAY_AND_OPTIMIZE") {
    title = "Stay and optimize in place";
    summary = `Keep the current stack and address concrete findings in place; migration to ${ctx.targetName === UNKNOWN ? "a new stack" : ctx.targetName} is not justified now.`;
    rationale.push("Concrete quality/security/debt findings exist, but they can be addressed in place with lower effort and regression risk than migration.");
    rationale.push("No measured performance/memory benefit or user-visible benefit justifies a technology change.");
    if (ctx.blockers.length > 0) rationale.push(`Target blockers would add risk (${ctx.blockers.map((b) => b.dependency).join(", ")}); remediation can happen in place.`);
    if (ctx.isSqliteToPg && ctx.pgRequirementConfirmed) rationale.push("In-place optimization cannot satisfy the recorded concurrent/multi-tenant/row-level/PITR requirement.");
    if (ctx.memoryRiskModules.length > 0 && ctx.isMemorySafeTarget) rationale.push("In-place mitigation leaves residual memory-safety risk; partial migration of the risky module is scored separately.");
  } else if (decision === "PARTIAL_MIGRATION") {
    title = "Partial migration of the risky module";
    summary = `Migrate only the module(s) with a concrete evidence-backed need to ${ctx.targetName}; keep the rest of the working system.`;
    rationale.push(`Detected memory-safety risk is isolated to: ${ctx.memoryRiskModules.length ? ctx.memoryRiskModules.join(", ") : "specific modules"}.`);
    rationale.push(`Target ${ctx.targetName} provides a source-backed memory-safety property that addresses that risk without rewriting the whole codebase.`);
    rationale.push("Keeping untouched modules preserves feature parity and limits regression surface and rollback scope.");
  } else if (decision === "INCREMENTAL_MIGRATION") {
    title = "Incremental/hybrid migration";
    summary = `Introduce ${ctx.targetName} in bounded phases behind compatibility boundaries instead of a big-bang rewrite.`;
    rationale.push("Evidence supports moving toward the target, but a full rewrite has higher regression/rollback risk than a phased transition.");
    if (ctx.pgRequirementConfirmed) rationale.push("Repository text contains PostgreSQL/concurrency requirement signals (unverified evidence; weighted below verified code/config); verify them before cutover.");
    else if (ctx.isSqliteToPg && ctx.signals.postgres.length > 0) rationale.push("PostgreSQL/concurrency requirement text is unverified and too weak alone to drive the decision.");
    if (ctx.isElectronToTauri) rationale.push("Electron shell/native dependencies require a hybrid/sidecar phase rather than an immediate full swap.");
    if (ctx.isRnToNative) {
      rationale.push("Moving React Native to native requires two separate platform codebases (Swift/SwiftUI on iOS and Kotlin/Jetpack Compose on Android); feature parity and platform cost must be verified.");
    }
  } else {
    title = "Full migration";
    summary = `Migrate the full system to ${ctx.targetName} with a staged rollout, parity tests and rollback gates.`;
    rationale.push("No blocking dependency was identified and the target has sufficient suitability for the repository.");
    rationale.push("Proceed only after the PoC and benchmark plan confirm compatibility and measurable benefit.");
    if (ctx.blockers.length > 0) rationale.push(`Resolve blockers first: ${ctx.blockers.map((b) => b.dependency).join(", ")}.`);
  }

  const problemsSolved: string[] = [];
  if (decision === "PARTIAL_MIGRATION" || (decision !== "STAY" && decision !== "INSUFFICIENT_EVIDENCE")) {
    for (const mod of ctx.memoryRiskModules) problemsSolved.push(`Isolate memory-safety risk in ${mod} behind a ${ctx.targetName} module boundary.`);
    for (const concern of ctx.realSecurityConcerns.slice(0, 3)) problemsSolved.push(concern.title);
    if (ctx.isSqliteToPg && ctx.pgRequirementConfirmed) problemsSolved.push("Support the explicit concurrent/multi-client requirement recorded in repository requirements.");
    if (ctx.isElectronToTauri) problemsSolved.push("Replace the Electron shell with a Tauri shell where native bindings are compatible or wrapped.");
    if (ctx.isRnToNative) problemsSolved.push("Adopt native iOS/Android UI and platform APIs where evidence shows the requirement.");
    if (ctx.isMonolithToMicro) problemsSolved.push("Create independent deploy boundaries only where a real team/scaling requirement exists.");
  }
  if (problemsSolved.length === 0) {
    problemsSolved.push(decision === "INSUFFICIENT_EVIDENCE"
      ? "No problem is proven because evidence is insufficient."
      : "No migration-specific problem is proven; the optimization plan addresses observed quality/maintenance findings.");
  }
  const losses: string[] = [];
  if (ctx.repo.backwardCompatibility.required) {
    losses.push(`${ctx.repo.publicApis.length || 1} public API/CLI contract(s) could break without adapters or versioning.`);
  }
  for (const blocker of ctx.blockers.slice(0, 4)) {
    losses.push(`Dependency/API behavior around ${blocker.dependency} may not have a drop-in equivalent (${blocker.targetEquivalent}).`);
  }
  if (ctx.isRnToNative) {
    losses.push("iOS and Android require two separate native codebases (Swift/SwiftUI and Kotlin/Compose), increasing platform cost; React Native UI/navigation/native module behavior needs native rewrites and feature parity is at risk.");
  }
  if (ctx.isElectronToTauri) losses.push("Electron main-process APIs and native Node addons (.node/FFI) are not drop-in Tauri features; feature parity is at risk.");
  if (ctx.isSqliteToPg) losses.push("SQLite embedded SQL/transaction semantics and single-file backup model may change; data migration verification is required.");
  if (ctx.isMonolithToMicro) losses.push("In-process calls become network calls; latency, partial failure and operational complexity increase.");
  if (ctx.memoryRiskModules.length > 0 && decision !== "PARTIAL_MIGRATION" && decision !== "FULL_MIGRATION") losses.push("Existing memory-safety risk remains if the risky module is not changed.");
  if (losses.length === 0) losses.push("Internal behavior must be protected by tests; no feature loss is assumed, but parity is not independently proven.");

  let ifNoMigration: string;
  if (decision === "INSUFFICIENT_EVIDENCE") ifNoMigration = "No recommendation is made yet; collect the missing evidence before deciding.";
  else if (decision === "STAY") ifNoMigration = "Current stack remains; monitor the listed findings and re-run if requirements or measured data change.";
  else if (decision === "STAY_AND_OPTIMIZE") ifNoMigration = "If optimization is skipped, the detected debt/security findings and associated maintenance drag persist.";
  else if (ctx.memoryRiskModules.length > 0) ifNoMigration = `If no migration is performed, the memory-safety risk in ${ctx.memoryRiskModules.join(", ")} remains.`;
  else if (ctx.isSqliteToPg && ctx.pgRequirementConfirmed) ifNoMigration = "If SQLite is kept, the recorded concurrent/multi-client requirement remains unmet or requires workarounds.";
  else if (ctx.blockers.length > 0) ifNoMigration = "If migration is not attempted, the current stack remains and the blocking dependencies do not need to be solved.";
  else ifNoMigration = "Current behavior continues; existing findings remain on the backlog.";

  const evidenceThatCouldChangeDecision = [
    "Same-workload, same-hardware benchmark measurements for current and target (collected only after explicit approval).",
    "A PoC resolving dependency/native-binding blockers with verified feature parity.",
    "New production evidence (security incident, memory-safety bug, concurrency/scale requirement) that changes migration necessity.",
    "Measured team expertise and maintenance data; not inferred from repository layout.",
  ];

  const evidence = uniqueEvidence([
    ...(selected?.evidence ?? []),
    ...ctx.memoryEvidence,
    ...ctx.realSecurityEvidence,
    ...(ctx.repo.requirementSignals ?? []).slice(0, 3).map((s) => s.evidence),
  ]);
  return {
    decision,
    title,
    summary,
    rationale,
    alternativesRejected: rejected,
    problemsSolved,
    potentialLosses: losses,
    ifNoMigration,
    evidenceThatCouldChangeDecision,
    confidence,
    releaseBlocker: false,
    evidence,
  };
}


function estimateList(): EstimatedResult[] {
  const metrics: [string, string][] = [
    ["runtimePerformanceChange", "%"],
    ["memoryCpuSavings", "%"],
    ["migrationDuration", "days"],
    ["operationalCostChange", "%"],
    ["userVisibleBenefit", "unknown"],
  ];
  return metrics.map(([metric, unit]) => ({
    metric,
    value: UNKNOWN,
    unit,
    basis: "Not measured",
    isEstimate: true,
    note: "No target/current same-workload benchmark has been executed; no numeric estimate is invented. Use the approved benchmark/PoC plan to measure this.",
  }));
}

export interface BenchmarkComparisonSummary {
  comparisonStatus: BenchmarkComparisonStatus;
  comparisonLabel: string;
  comparisonAvailable: boolean;
  comparisonValid: boolean;
  currentMeasured: boolean;
  targetMeasured: boolean;
  comparisonChecks: BenchmarkComparisonChecks;
}

const UNKNOWN_BENCHMARK_TOKEN = /^(?:unknown(?:\b.*)?|n\/?a|na|none|tbd|null|undefined|-)?$/i;

function normalizeConditionValue(value: string): string | null {
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed || UNKNOWN_BENCHMARK_TOKEN.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

function normalizeMetricToken(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || UNKNOWN_BENCHMARK_TOKEN.test(trimmed)) return "";
  return trimmed.toLowerCase();
}

function matchingSets(a: string[], b: string[]): boolean {
  const setA = new Set(a.filter(Boolean));
  const setB = new Set(b.filter(Boolean));
  if (setA.size === 0 || setB.size === 0) return false;
  return [...setA].every((v) => setB.has(v)) && [...setB].every((v) => setA.has(v));
}

function matchingConditions(a: string[], b: string[]): boolean {
  const valuesA = a.map(normalizeConditionValue);
  const valuesB = b.map(normalizeConditionValue);
  // A row with UNKNOWN/n-a conditions cannot be silently dropped: if any
  // measured row lacks a known condition, the condition check fails.
  if (valuesA.some((v) => v === null) || valuesB.some((v) => v === null)) return false;
  return matchingSets(valuesA as string[], valuesB as string[]);
}

/**
 * Compare conditions per measurement row (metric+unit pair), not as loose
 * sets. Swapping hardware between two metrics, or adding a row with UNKNOWN
 * conditions, must not look comparable.
 */
function matchingPairedConditions(current: MeasuredResult[], target: MeasuredResult[]): boolean {
  const rowKey = (m: MeasuredResult): string | null => {
    const metric = normalizeMetricToken(m.metric);
    const unit = normalizeMetricToken(m.unit);
    const workload = normalizeConditionValue(m.workload);
    const hardware = normalizeConditionValue(m.hardware);
    const environment = normalizeConditionValue(m.environment);
    if (!metric || !unit || !workload || !hardware || !environment) return null;
    return `${metric}::${unit}|${workload}|${hardware}|${environment}`;
  };
  const currentRows = current.map(rowKey);
  const targetRows = target.map(rowKey);
  if (currentRows.some((v) => v === null) || targetRows.some((v) => v === null)) return false;
  return matchingSets(currentRows as string[], targetRows as string[]);
}

/**
 * A comparison is valid only when both current and target were measured with:
 * - the same non-empty workload, hardware and environment, excluding
 *   UNKNOWN / n/a / empty placeholders;
 * - at least one measurement per side, with identical metric AND unit pairs
 *   (no implicit unit conversion, e.g. 2 s vs 900 ms is not comparable).
 * Anything else is explicitly labelled baseline-only/not comparable.
 */
export function summarizeBenchmarkComparison(measured: MeasuredResult[]): BenchmarkComparisonSummary {
  const current = measured.filter((m) => m.technology === "current");
  const target = measured.filter((m) => m.technology === "target");
  const currentMeasured = current.length > 0;
  const targetMeasured = target.length > 0;
  const both = currentMeasured && targetMeasured;
  const sameWorkload = both && matchingConditions(current.map((m) => m.workload), target.map((m) => m.workload));
  const sameHardware = both && matchingConditions(current.map((m) => m.hardware), target.map((m) => m.hardware));
  const sameEnvironment = both && matchingConditions(current.map((m) => m.environment), target.map((m) => m.environment));
  const samePairedConditions = both && matchingPairedConditions(current, target);
  const tokens = (items: MeasuredResult[]) => {
    const metrics = items.map((m) => normalizeMetricToken(m.metric));
    const units = items.map((m) => normalizeMetricToken(m.unit));
    const pairs = items.map((m, i) => (metrics[i] && units[i] ? `${metrics[i]}::${units[i]}` : ""));
    return { metrics, units, pairs };
  };
  const cur = tokens(current);
  const tgt = tokens(target);
  const metricsPresent = both && cur.metrics.every((v) => v.length > 0) && tgt.metrics.every((v) => v.length > 0);
  const unitsPresent = both && cur.units.every((v) => v.length > 0) && tgt.units.every((v) => v.length > 0);
  const sameMetrics = metricsPresent && matchingSets(cur.metrics, tgt.metrics);
  const sameUnits = unitsPresent && matchingSets(cur.units, tgt.units);
  const sameMetricUnitPairs = metricsPresent && unitsPresent && matchingSets(cur.pairs, tgt.pairs);
  const comparisonValid = both && sameWorkload && sameHardware && sameEnvironment && samePairedConditions && sameMetricUnitPairs && sameMetrics && sameUnits;
  const comparisonStatus: BenchmarkComparisonStatus = comparisonValid ? "comparable" : currentMeasured ? "baseline_only" : "no_measurements";
  let comparisonLabel: string;
  if (comparisonValid) {
    comparisonLabel = "current vs target same-workload comparison";
  } else if (!currentMeasured) {
    comparisonLabel = targetMeasured
      ? "target-only measurement, no current baseline; comparison unavailable"
      : "no current or target measurement; comparison unavailable";
  } else if (!targetMeasured) {
    comparisonLabel = "baseline only, no target measurement";
  } else {
    const conditionProblems: string[] = [];
    if (!sameWorkload) conditionProblems.push("workload");
    if (!sameHardware) conditionProblems.push("hardware");
    if (!sameEnvironment) conditionProblems.push("environment");
    if (!sameMetrics || !sameUnits || !sameMetricUnitPairs) {
      const detail = !sameMetrics && !sameUnits
        ? "metric and unit mismatch (current and target do not measure the same metric+unit pairs)"
        : !sameMetrics
          ? "metric mismatch (current and target do not measure the same metric names; no common metric+unit pair)"
          : !sameUnits
            ? "unit mismatch (same metric is reported in different units; no unit conversion is applied)"
            : "metric/unit pair mismatch (no identical metric+unit pair across current and target)";
      comparisonLabel = `not comparable: ${detail}${conditionProblems.length > 0 ? `; conditions also differ: ${conditionProblems.join(", ")}` : ""} (mismatch)`;
    } else if (!samePairedConditions) {
      comparisonLabel = "not comparable: each metric+unit pair must be measured under identical, known workload/hardware/environment conditions (mismatch)";
    } else {
      comparisonLabel = `not comparable: current and target measurements use different ${conditionProblems.join(", ") || "conditions"} conditions (mismatch)`;
    }
  }
  return {
    comparisonStatus,
    comparisonLabel,
    comparisonAvailable: comparisonValid,
    comparisonValid,
    currentMeasured,
    targetMeasured,
    comparisonChecks: {
      bothTechnologiesMeasured: both,
      sameWorkload,
      sameHardware,
      sameEnvironment,
      sameMetrics,
      sameUnits,
      sameMetricUnitPairs,
      samePairedConditions,
    },
  };
}

function buildBenchmarkPlan(ctx: DecisionContext, repo: RepositoryIntelligence): BenchmarkPlan {
  const measured: MeasuredResult[] = repo.existingPerformance.map((m) => ({
    id: `measured:${m.file}:${m.technology ?? "current"}:${m.metric}`,
    metric: m.metric,
    value: m.value,
    unit: m.unit,
    technology: m.technology ?? "current",
    workload: m.workload ?? "Repository benchmark file value (not re-run by Migration Advisor; current project only)",
    hardware: m.hardware ?? "Recorded in repository benchmark; hardware not independently verified",
    environment: m.environment ?? "Repository benchmark file",
    measuredAt: m.measuredAt ?? repo.analyzedAt,
    source: m.source ?? m.file,
    evidence: [m.evidence],
  }));
  const comparison = summarizeBenchmarkComparison(measured);
  const approved = ctx.request.approveBenchmarkRun;
  // Verified from bench/run.ts and jobs/handlers-benchmark.ts: the existing
  // safe runner executes with cwd = the FinishOps host application and calls
  // scanRepository(process.cwd()). It therefore measures the FinishOps host
  // itself, NOT the connected repository and NOT target-technology code. Its
  // output must never be attributed to the connected repo or shown as a
  // migration comparison. Recorded repository files are a separate source and
  // are only compared when workload/hardware/environment match.
  const runnerScope = "finishops_host_only" as const;
  const runnerMeasuresConnectedRepository = false as const;
  return {
    objective: ctx.targetId
      ? `Compare ${ctx.repo.primaryLanguage === UNKNOWN ? "current stack" : ctx.repo.primaryLanguage} and ${ctx.targetName} on the same workload/hardware only after explicit approval.`
      : "Optional in-place baseline benchmark plan; no target technology selected.",
    status: approved ? "requires_approval" : "not_run",
    approvalStatus: approved ? "approved" : "not_requested",
    explicitApprovalRequired: true,
    approvalField: "approveBenchmarkRun",
    workload: "Define one deterministic workload representative of critical user paths; run the identical workload on current and target.",
    hardware: "Same machine, same CPU/RAM/OS power profile, isolated from other load; record hardware and versions in results.",
    methodology: [
      "Run current and target in isolated environments with the same fixture/data set and workload.",
      "Warm up, run multiple iterations, record median and spread; never compare unverified numbers.",
      "Keep measured results separate from estimates; unknown metrics stay UNKNOWN.",
      "Queue real execution only through POST /api/migration/benchmark with approve=true (existing safe benchmark job runner).",
    ],
    metrics: ["runtimePerformanceChange", "memoryUsage", "cpuUsage", "binarySize", "startupTime", "operationalCostRubric"],
    sameWorkloadRequired: true,
    isolatedExecutionRequired: true,
    existingSafeRunner: "POST /api/migration/benchmark -> existing benchmark job handler (fixed bench/run.ts, no repository-supplied script); it measures the FinishOps host application itself (scanRepository(process.cwd())), not the connected repository or target technology",
    comparisonStatus: comparison.comparisonStatus,
    comparisonLabel: comparison.comparisonLabel,
    comparisonAvailable: comparison.comparisonAvailable,
    comparisonValid: comparison.comparisonValid,
    currentMeasured: measured.filter((m) => m.technology === "current").length,
    targetMeasured: measured.filter((m) => m.technology === "target").length,
    runnerScope,
    runnerMeasuresConnectedRepository,
    comparisonChecks: comparison.comparisonChecks,
    measured,
    estimates: estimateList(),
    notes: [
      "The existing benchmark runner (bench/run.ts, queued by POST /api/migration/benchmark) measures the FinishOps host application itself via scanRepository(process.cwd()); it does not measure the connected repository and does not run target-technology code. Its output must never be attributed to the connected repo and is never a migration comparison.",
      "Recorded measurements in this plan come only from benchmark/record files inside the connected repository (unverified repository records, not re-run by the engine). A current-vs-target comparison is shown only when both sides have at least one identical metric+unit pair (no unit conversion) under the same non-empty, known workload, hardware and environment; UNKNOWN/n-a conditions count as missing. Otherwise comparisonValid is false.",
      approved
        ? "Approval was recorded in this request, but the engine itself never executes benchmarks; queue the approved benchmark job via the API."
        : "No benchmark has been run. Performance, memory/CPU, cost and user-visible gains remain UNKNOWN until measured.",
    ],
    evidence: uniqueEvidence([...repo.existingPerformance.map((m) => m.evidence), ...contextSignalsEvidence(ctx)]),
  };
}

function buildPocPlan(ctx: DecisionContext): PocPlan {
  return {
    objective: ctx.targetId
      ? `Validate the riskiest ${ctx.targetName} boundary in an isolated environment before any production changes.`
      : "Validate the riskiest finding before planning any technology change.",
    scope: [
      ...ctx.blockers.slice(0, 5).map((b) => `Probe replacement/wrapper for ${b.dependency} (${b.targetEquivalent}).`),
      ...ctx.memoryRiskModules.slice(0, 3).map((m) => `Reimplement the risky boundary in ${m} inside the PoC only.`),
      ...(ctx.isElectronToTauri ? ["Verify main-process APIs, IPC, auto-update, packaging and native addons in a minimal Tauri shell."] : []),
      ...(ctx.isRnToNative ? ["Rebuild two representative screens in Swift/Kotlin and verify navigation, permissions and native modules."] : []),
      ...(ctx.isSqliteToPg ? ["Copy a representative dataset, translate schema/queries and verify transaction/concurrency behavior."] : []),
      ...(ctx.isMonolithToMicro ? ["Measure in-process call latency and operational overhead before considering a service split."] : []),
    ],
    nonGoals: ["Do not modify the repository under analysis.", "Do not install dependencies or auto-migrate code.", "Do not claim production performance without the approved benchmark."],
    environment: "Isolated disposable environment; read-only repository snapshot; no credentials from production.",
    steps: [
      "Snapshot the repository and record a baseline using existing tests (read-only copy).",
      "Build only the PoC slice described in scope; keep it separate from the working tree.",
      "Run same-workload measurements only after explicit approval; attach raw results.",
      "Evaluate feature parity, dependency blockers and rollback feasibility.",
      "Record unknowns explicitly and update the decision only with new evidence.",
    ],
    successCriteria: ["Blocking dependency has a working replacement/wrapper with verified behavior.", "Feature parity checklist passes on representative cases.", "No unresolved memory-safety/security regression."],
    exitCriteria: ["Stop if a blocking dependency has no viable equivalent.", "Stop if feature parity cannot be verified.", "Stop if effort/risk exceeds the evidence-backed benefit."],
    timebox: "Timeboxed PoC; define exact days only after team capacity is measured.",
    requiresApproval: true,
    isolatedExecutionRequired: true,
    evidence: uniqueEvidence([...ctx.blockers.flatMap((b) => b.evidence), ...ctx.memoryEvidence, ...contextSignalsEvidence(ctx)]),
  };
}

function buildBlueprint(
  ctx: DecisionContext,
  decision: MigrationDecision,
  repo: RepositoryIntelligence,
  compatibilityMatrix: CompatibilityMatrixRow[],
  benchmarkPlan: BenchmarkPlan | null,
  pocPlan: PocPlan | null,
): MigrationBlueprint {
  const isMigration = decision === "PARTIAL_MIGRATION" || decision === "INCREMENTAL_MIGRATION" || decision === "FULL_MIGRATION";
  const sourceModules = repo.modules.filter((m) => m.migratable);
  const riskyModules = ctx.memoryRiskModules;
  const affectedModules = isMigration
    ? decision === "PARTIAL_MIGRATION"
      ? (riskyModules.length > 0 ? sourceModules.filter((m) => riskyModules.includes(m.path)) : sourceModules.slice(0, 1))
      : decision === "INCREMENTAL_MIGRATION"
        ? [...sourceModules].sort((a, b) => Number(b.criticalBusinessLogic) - Number(a.criticalBusinessLogic) || a.path.localeCompare(b.path))
        : sourceModules
    : [];
  const orderedAffected = [...affectedModules].sort((a, b) => Number(b.criticalBusinessLogic) - Number(a.criticalBusinessLogic) || a.path.localeCompare(b.path));
  const modulesToMigrate: BlueprintModule[] = orderedAffected.map((m, index) => ({
    module: m.path,
    action: "migrate",
    reason: riskyModules.includes(m.path)
      ? "Concrete memory-safety risk evidence in this module; migrate behind a stable interface."
      : decision === "FULL_MIGRATION"
        ? "Full migration scope includes this module."
        : "Incremental wave candidate; start with critical business logic and bounded interfaces.",
    order: index + 1,
    evidence: m.evidence,
  }));
  const affectedSet = new Set(modulesToMigrate.map((m) => m.module));
  const componentsToKeep: KeptComponent[] = isMigration
    ? sourceModules.filter((m) => !affectedSet.has(m.path)).map((m) => ({
        component: m.path,
        reason: "Preserve working component to limit regression surface and scope.",
        strategy: "Keep in place behind existing API/contract; verify interface compatibility.",
        evidence: m.evidence,
      }))
    : [];
  if (isMigration && componentsToKeep.length === 0 && sourceModules.length > 0) {
    componentsToKeep.push({
      component: "public contracts & data layer",
      reason: "Some contracts/data boundaries remain stable even when modules move.",
      strategy: "Adapter/contract tests and dual-run validation before cutover.",
      evidence: repo.backwardCompatibility.evidence,
    });
  }
  const dependencyReplacements: DependencyReplacement[] = repo.dependencies
    .filter((dep) => {
      if (isMigration) return dep.targetStatus !== "compatible";
      return dep.native || (dep.targetStatus !== "compatible" && dep.targetStatus !== "unknown");
    })
    .slice(0, 20)
    .map((dep) => {
      const rule = compatibilityRuleFor(ctx.targetId, dep.name);
      const action: DependencyReplacement["action"] =
        dep.targetStatus === "compatible" ? "keep"
          : dep.targetStatus === "unknown" ? "evaluate"
          : rule?.equivalent && rule.equivalent !== UNKNOWN ? "replace" : "evaluate";
      return {
        dependency: dep.name,
        currentVersion: dep.version,
        replacement: rule?.equivalent ?? dep.targetEquivalent ?? UNKNOWN,
        action,
        risk: dep.targetStatus === "incompatible" ? "high" : dep.targetStatus === "partial" ? "medium" : UNKNOWN,
        notes: dep.notes.length ? dep.notes : ["No source-backed replacement rule; verify in a PoC before relying on it."],
        evidence: dep.evidence,
      };
    });

  const apiCompatibilityStrategy = repo.backwardCompatibility.required
    ? [
        `Preserve ${repo.publicApis.length || 1} public contract(s)${repo.publicApis.length ? `: ${repo.publicApis.slice(0, 8).map((a) => a.name).join(", ")}` : ""}.`,
        "Add contract/characterization tests before moving implementation details.",
        "Keep route/API paths and response shapes stable; use adapters or versioning for any unavoidable change.",
      ]
    : [
        "No public API/CLI contract was detected; preserve package entry points and observable behavior with characterization tests.",
      ];

  const stepTitles = isMigration
    ? [
        "Freeze baseline and collect characterization tests",
        "Resolve/verify blockers and dependency replacements in a PoC",
        "Create compatibility adapters for public contracts",
        ...orderedAffected.slice(0, 5).map((m, index) => `Migrate module ${index + 1}: ${m.path}`),
        "Run feature parity, security and approved benchmark verification",
        "Cut over behind rollback gate and remove old path only after sign-off",
      ]
    : [
        "Record baseline findings and acceptance criteria",
        "Fix concrete high-priority findings in place",
        "Add missing verification/coverage for changed behavior",
        "Re-run audit and confirm findings improved",
      ];
  const sequence = stepTitles.map((title, index) => ({
    order: index + 1,
    title,
    description: isMigration
      ? index === stepTitles.length - 1
        ? "Cutover only after all parity checks pass; retain the old path until agreed rollback window closes."
        : "Complete this step and record evidence before starting the next; do not edit files without explicit user approval."
      : "Apply the smallest change, verify with tests, and keep the working tree reviewable.",
    modules: isMigration && index >= 3 && index < 3 + orderedAffected.length ? [orderedAffected[Math.min(index - 3, orderedAffected.length - 1)].path] : orderedAffected.slice(0, 3).map((m) => m.path),
    verification: isMigration ? "Contract/characterization tests, security scan, feature-parity checklist and approved benchmark where applicable." : "Unit/integration/edge tests, scanner re-run and manual review.",
    rollbackPoint: isMigration ? "Git tag/commit snapshot and data backup before the step; revert step if parity fails." : "Revert the small commit; no schema/data changes without explicit approval.",
    evidence: orderedAffected.slice(0, 2).flatMap((m) => m.evidence).slice(0, 3),
  }));

  const featureParityChecklist: FeatureParityItem[] = [];
  for (const api of repo.publicApis.slice(0, 12)) {
    featureParityChecklist.push({
      feature: api.name,
      currentBehavior: `Existing ${api.kind} contract at ${api.file}${api.line ? `:${api.line}` : ""}`,
      targetExpectation: "Same path/name and response/behavior semantics, or an explicitly versioned adapter.",
      verification: "Contract test against old and new implementation.",
      status: "must-verify",
      evidence: api.evidence,
    });
  }
  for (const blocker of ctx.blockers.slice(0, 8)) {
    featureParityChecklist.push({
      currentBehavior: `Current integration via ${blocker.file}${blocker.line ? `:${blocker.line}` : ""}`,
      feature: `${dependencyFeatureLabel(blocker.dependency)}: ${blocker.dependency}`,
      targetExpectation: blocker.targetEquivalent === UNKNOWN ? "No verified equivalent; PoC required." : `Equivalent via ${blocker.targetEquivalent}.`,
      verification: "PoC parity test covering real workflows and edge cases.",
      status: blocker.targetEquivalent === UNKNOWN ? "known-gap" : "must-verify",
      evidence: blocker.evidence,
    });
  }
  if (ctx.isRnToNative) {
    featureParityChecklist.push({
      feature: "React Native screens, navigation and native modules",
      currentBehavior: "JavaScript UI rendered through native components/modules.",
      targetExpectation: "Separate Swift/SwiftUI and Kotlin/Compose implementations with platform permission handling.",
      verification: "Screen-by-screen parity test matrix on both platforms.",
      status: "known-gap",
      evidence: ctx.repo.technologies.find((t) => t.id === "react-native")?.evidence ?? [],
    });
  }
  if (featureParityChecklist.length === 0) {
    featureParityChecklist.push({
      feature: "Core observable behavior",
      currentBehavior: "Current repository tests and runtime behavior.",
      targetExpectation: "No behavior change unless explicitly approved.",
      verification: "Characterization tests added before changes.",
      status: "must-verify",
      evidence: repo.modules.slice(0, 2).flatMap((m) => m.evidence),
    });
  }

  const dbTechs = repo.technologies.filter((t) => t.category === "database");
  const dataMigration =
    isMigration && (dbTechs.length > 0 || ctx.targetId === "postgresql" || ctx.isSqliteToPg)
      ? [{
          store: dbTechs.map((t) => t.name).join(", ") || "database",
          requirement: ctx.isSqliteToPg
            ? "Move schema/data from SQLite to PostgreSQL and validate SQL dialect, transactions and constraints."
            : "Preserve data model, ownership and backup/restore behavior across the migration.",
          strategy: ctx.isSqliteToPg
            ? "Export schema/DDL, translate SQL/dialect differences, dry-run import into isolated PostgreSQL, then dual-run/read-verify before cutover."
            : "Inventory stores and schemas, back up, migrate in isolated copy and verify row counts/checksums.",
          rollback: "Keep a verified backup and old store available read-only until cutover sign-off; test restore before writing.",
          evidence: dbTechs.flatMap((t) => t.evidence).slice(0, 4),
        }]
      : [];
  const risksAndBlockers = [
    ...ctx.blockers.map((b) => `${b.dependency}: ${b.reason}`),
    ...ctx.realSecurityConcerns.slice(0, 4).map((c) => `${c.title}: ${c.detail}`),
    ...(repo.platformApis.length > 0 ? [`${repo.platformApis.length} platform-specific API usage(s) require explicit target verification.`] : []),
    ...(isMigration ? ["Do not modify source files without explicit user approval; this blueprint is a plan only."] : []),
  ];
  if (risksAndBlockers.length === 0) risksAndBlockers.push("No blocking risk was identified from available evidence; missing evidence remains UNKNOWN.");

  const rollbackStrategy = {
    summary: isMigration
      ? decision === "FULL_MIGRATION"
        ? "Full migration has the highest rollback cost; require a verified backup, feature flag/cutover gate and old-system retention."
        : "Phased/partial rollout keeps the old path alive and allows reverting one module/wave at a time."
      : "In-place changes are reverted with normal version control; data changes require backup first.",
    steps: isMigration
      ? ["Tag/commit baseline and back up data before each wave.", "Keep old implementation reachable behind a flag or adapter.", "Roll back the wave if parity/security/benchmark gates fail.", "Restore data from verified backup before reverting schema changes."]
      : ["Revert the small change via version control.", "Re-run the audit and tests to confirm baseline behavior."],
    triggers: ["Feature parity failure", "New critical/high security finding", "Regression test failure", "Approved benchmark shows no justified improvement"],
    dataRollback: dataMigration.length > 0 ? "Restore verified pre-migration backup and keep old store available read-only until sign-off." : "No data-store change planned; code rollback is sufficient.",
    evidence: uniqueEvidence([...ctx.blockers.flatMap((b) => b.evidence), ...repo.backwardCompatibility.evidence]).slice(0, 5),
  };

  const optimizationPlan: OptimizationItem[] = [];
  for (const riskModule of ctx.memoryRiskModules.slice(0, 5)) {
    optimizationPlan.push({
      id: `opt-memory:${riskModule}`,
      title: `Remove memory-safety risk in ${riskModule}`,
      category: "security",
      priority: "high",
      problem: "Unsafe string/memory functions or explicit memory-risk notes were detected in this C/C++ module.",
      action: "Replace unbounded calls with bounded APIs, add bounds/ownership checks and tests (or isolate the module behind a safe boundary if migration is approved).",
      expectedOutcome: "Concrete memory-safety risk is removed or bounded; verify with sanitizers/tests.",
      verification: "Characterization tests, negative/bounds tests and security scanner re-run; sanitizer run where available.",
      files: [riskModule],
      evidence: ctx.memoryEvidence.filter((e) => e.file === riskModule).slice(0, 3),
    });
  }
  for (const concern of ctx.realSecurityConcerns.slice(0, 5)) {
    optimizationPlan.push({
      id: `opt-security:${concern.id}`,
      title: concern.title,
      category: "security",
      priority: concern.severity === "critical" || concern.severity === "high" ? "high" : "medium",
      problem: concern.detail,
      action: "Verify the finding with evidence, fix the root cause or document an accepted risk through the existing security workflow.",
      expectedOutcome: "Finding is resolved or explicitly risk-accepted with evidence.",
      verification: "Security scanner re-run and targeted regression test.",
      files: [...new Set(concern.evidence.map((e) => e.file).filter((f): f is string => Boolean(f)))],
      evidence: concern.evidence,
    });
  }
  for (const finding of repo.technicalDebt.findings.slice(0, 6)) {
    optimizationPlan.push({
      id: `opt-debt:${finding.id}`,
      title: `${finding.title} in ${finding.file}`,
      category: "maintainability",
      priority: finding.severity === "high" ? "high" : finding.severity === "medium" ? "medium" : "low",
      problem: finding.detail,
      action: "Resolve or clarify the finding; remove placeholder/dead code only after confirming callers.",
      expectedOutcome: "Finding removed or converted into a tracked, justified item.",
      verification: "Scanner/mock-detector re-run and relevant tests.",
      files: [finding.file],
      evidence: finding.evidence,
    });
  }
  if (repo.tests.totalTestFiles === 0 && repo.modules.length > 0) {
    optimizationPlan.push({
      id: "opt-tests:missing",
      title: "Add characterization tests before changing behavior",
      category: "testing",
      priority: "medium",
      problem: "No automated test files were detected in the repository.",
      action: "Add focused unit/edge/integration tests around the public contracts and critical modules.",
      expectedOutcome: "Behavior is protected before optimization or migration.",
      verification: "Test suite runs in CI; coverage report produced.",
      files: repo.modules.slice(0, 5).map((m) => m.path),
      evidence: repo.modules.slice(0, 2).flatMap((m) => m.evidence),
    });
  }
  if (optimizationPlan.length === 0 && !isMigration) {
    // No invented work: only a monitoring note is not a finding, so keep the plan empty.
  }

  return {
    kind: decision === "INSUFFICIENT_EVIDENCE" ? "none" : isMigration ? "migration" : "optimization",
    summary: decision === "INSUFFICIENT_EVIDENCE"
      ? "No plan is generated because evidence is insufficient; collect repository and target evidence first."
      : isMigration
        ? `Phased plan to move the affected module(s) to ${ctx.targetName} with preserved contracts, parity checks and rollback gates.`
        : "Optimization plan for concrete findings; no technology migration is recommended.",
    modulesToMigrate,
    componentsToKeep,
    dependencyReplacements,
    apiCompatibilityStrategy,
    sequence,
    testAndVerification: [
      "Preserve/expand unit, integration and edge-case tests; add characterization tests for public contracts.",
      "Run the existing security scanners and mock/unwired checks after each wave.",
      "Verify feature-parity checklist on representative and edge-case inputs.",
      "Run real benchmark only after explicit approval through POST /api/migration/benchmark; keep measured values separate from estimates.",
    ],
    featureParityChecklist,
    dataMigration,
    rollbackStrategy,
    risksAndBlockers,
    optimizationPlan,
    benchmarkPlan,
    pocPlan,
    evidence: uniqueEvidence([...repo.evidence.slice(0, 4), ...contextSignalsEvidence(ctx)]),
  };
}

function buildCostRisk(ctx: DecisionContext, decision: MigrationDecision, scores: MigrationScores, insufficient: boolean): CostRiskAnalysis {
  if (insufficient) {
    return {
      migrationEffort: { level: UNKNOWN, rationale: "Insufficient evidence to estimate effort.", affectedModules: ctx.repo.modules.length },
      regressionRisk: { level: UNKNOWN, rationale: "Insufficient evidence to assess regression risk." },
      operationalCost: { level: UNKNOWN, rationale: "Insufficient evidence; no cost estimate is invented." },
      longTermMaintenanceCost: { level: UNKNOWN, rationale: "Insufficient evidence; no cost estimate is invented." },
      userVisibleBenefits: { level: UNKNOWN, rationale: "Insufficient evidence; no user-visible benefit is assumed." },
      assumptions: ["No numeric cost/effort figure is produced; qualitative rubrics require team/benchmark evidence."],
      evidence: [],
    };
  }
  const isMigration = decision === "PARTIAL_MIGRATION" || decision === "INCREMENTAL_MIGRATION" || decision === "FULL_MIGRATION";
  const complexity = scores.migrationComplexity;
  const effortLevel = isMigration
    ? complexity === UNKNOWN ? UNKNOWN : (complexity as number) >= 65 ? "high" : (complexity as number) >= 35 ? "medium" : "low"
    : decision === "STAY_AND_OPTIMIZE" ? "low" : "low";
  const riskVal = scores.regressionRisk;
  const riskLevel = riskVal === UNKNOWN ? UNKNOWN : (riskVal as number) >= 60 ? "high" : (riskVal as number) >= 35 ? "medium" : "low";
  const operational = decision === "INSUFFICIENT_EVIDENCE"
    ? UNKNOWN
    : ctx.isMonolithToMicro && isMigration
      ? "higher"
      : isMigration
        ? ctx.isRnToNative || ctx.isElectronToTauri ? "higher" : "similar"
        : "similar";
  const longTerm = decision === "STAY_AND_OPTIMIZE" || (isMigration && ctx.memoryRiskModules.length > 0) ? "similar" : "similar";
  const rnPlatformCost = ctx.isRnToNative
    ? "Two platform codebases (Swift/SwiftUI on iOS and Kotlin/Jetpack Compose on Android) require separate platform teams and maintenance; no currency estimate is fabricated."
    : null;
  return {
    migrationEffort: {
      level: effortLevel,
      rationale: isMigration
        ? "Qualitative rubric from complexity score, affected modules and blockers; not a time/cost quote."
        : "No migration effort; in-place optimization is bounded to concrete findings.",
      affectedModules: isMigration ? scores.estimatedAffectedComponents.count : 0,
    },
    regressionRisk: {
      level: riskLevel,
      rationale: riskVal === UNKNOWN
        ? "Regression risk is UNKNOWN."
        : `Derived from evidence rubric (regression risk score ${riskVal}/100, higher means safer).`,
    },
    operationalCost: {
      level: operational,
      rationale: rnPlatformCost ?? (ctx.isMonolithToMicro && isMigration
        ? "Distributed services add deployment/observability/network operations; no currency amount is claimed."
        : isMigration
          ? "Qualitative operational rubric; measure real cost before and after instead of assuming savings."
          : "No new operational component is introduced."),
    },
    longTermMaintenanceCost: {
      level: longTerm,
      rationale: "No invented cost figure; maintenance impact must be validated after implementation with real maintenance data.",
    },
    userVisibleBenefits: {
      level: UNKNOWN,
      rationale: "No user-visible benefit is measured; require a PoC/benchmark with explicit user-facing metrics before claiming one.",
    },
    assumptions: [
      "All levels are ordinal rubrics, not measured currency/time estimates.",
      "Performance, memory/CPU and cost savings remain UNKNOWN until measured under an approved same-workload benchmark.",
      "Target/team expertise is not inferred beyond repository evidence.",
    ],
    evidence: uniqueEvidence([...ctx.blockers.flatMap((b) => b.evidence), ...ctx.memoryEvidence, ...contextSignalsEvidence(ctx)]),
  };
}

function dependencyFeatureLabel(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("biometric")) return "Biometric login";
  if (n.includes("keychain")) return "Secure keychain storage";
  if (n.includes("messaging") || n.includes("firebase")) return "Push notifications";
  if (n.includes("vision-camera") || n.includes("camera")) return "Barcode/camera scanning";
  if (n.includes("fs")) return "Offline file storage";
  if (n.includes("navigation")) return "Navigation";
  if (n.includes("maps")) return "Maps";
  if (n.includes("sqlite")) return "Local SQLite storage";
  if (n.includes("serialport")) return "Serial port communication";
  if (n.includes("pty")) return "Terminal/PTY integration";
  if (n.includes("electron")) return "Desktop shell/main process";
  return `Dependency behavior (${name})`;
}

function buildBlockingList(ctx: DecisionContext): BlockingDependency[] {
  return ctx.blockers;
}

export async function analyzeMigration(
  request: MigrationRequest = {},
  options: MigrationEngineOptions = {},
): Promise<MigrationResponse> {
  const now = options.now ?? new Date();
  const root = options.root ?? targetRoot();
  const normalized = normalizeRequest(request, now);
  const targetId = resolveTargetId(normalized.targetTechnology);
  const targetTech = resolveTechnology(normalized.targetTechnology);
  const targetAssessable = targetId === "native" || Boolean(targetTech);
  const targetName = targetTech?.name ?? (targetId === "native" ? "Native (Swift/Kotlin)" : normalized.targetTechnology ?? UNKNOWN);

  const { repository, compatibilityMatrix } = await analyzeRepository(root, normalized, now);
  const currentTechnology = assessCurrentTechnology(repository, normalized.currentTechnology);
  const ctx = createContext(repository, normalized, compatibilityMatrix, {
    targetId,
    targetName,
    targetAssessable,
    targetCategory: normalized.targetCategory,
  }, currentTechnology);
  // Keep targetCategory visible on the context type for matrix consumers.
  void ctx.targetTechCategory;

  const discoveryCoverage = computeDiscoveryCoverage(repository, normalized, targetAssessable);
  const insufficient = discoveryCoverage < 40 || (repository.modules.length === 0 && repository.dependencies.length === 0);
  const alternatives = buildAlternatives(ctx, insufficient);

  let decision: MigrationDecision;
  if (insufficient) {
    decision = "INSUFFICIENT_EVIDENCE";
  } else {
    // Always select the highest-scoring non-eliminated alternative so the
    // decision, rationale and "alternativesRejected" scores cannot contradict
    // each other. Evidence-backed necessity/blockers are already part of the
    // 14-criterion rubrics above, and low-coverage alternatives cannot win.
    decision = pickBestAlternative(alternatives).id;
  }
  const selected = selectedAlternative(alternatives, decision);
  const decisionEvidenceCoverage = computeDecisionEvidenceCoverage(ctx, selected);
  const confidence = confidenceFor(decisionEvidenceCoverage, insufficient);

  const recommendation = buildRecommendation(
    ctx,
    decision,
    alternatives,
    discoveryCoverage,
    decisionEvidenceCoverage,
    confidence,
    insufficient,
  );
  const warnings: MigrationWarning[] = currentTechnology.warning
    ? [{
        code: currentTechnology.conflict ? "CURRENT_TECHNOLOGY_MISMATCH" : "CURRENT_TECHNOLOGY_UNVERIFIED",
        severity: "warning",
        message: currentTechnology.warning,
        declared: currentTechnology.declared,
        detected: currentTechnology.detected,
        verification: "unverified",
      }]
    : [];
  if (currentTechnology.declared) {
    recommendation.evidence = uniqueEvidence([...currentTechnology.evidence, ...recommendation.evidence]);
  }
  if (warnings.length > 0) {
    recommendation.warnings = warnings;
    recommendation.currentTechnologyMismatch = currentTechnology.conflict;
    if (currentTechnology.conflict) recommendation.rationale = [currentTechnology.warning as string, ...recommendation.rationale];
  }
  const scores = buildScores(
    ctx,
    decision,
    alternatives,
    compatibilityMatrix,
    discoveryCoverage,
    decisionEvidenceCoverage,
    confidence,
    insufficient,
  );
  scores.currentTechnologyMismatch = currentTechnology.conflict;
  const finalBenchmarkPlan = normalized.includeBenchmarkPlan && !insufficient ? buildBenchmarkPlan(ctx, repository) : null;
  const shouldIncludePoc = !insufficient && (normalized.includePocPlan || decision === "PARTIAL_MIGRATION" || decision === "INCREMENTAL_MIGRATION" || decision === "FULL_MIGRATION");
  const pocPlan = shouldIncludePoc ? buildPocPlan(ctx) : null;
  const blueprint = buildBlueprint(ctx, decision, repository, compatibilityMatrix, finalBenchmarkPlan, pocPlan);
  const costRisk = buildCostRisk(ctx, decision, scores, insufficient);
  const comparison: MigrationComparison = {
    alternatives,
    criteria: CRITERIA_IDS.map((id) => ({
      id,
      weight: CRITERIA_WEIGHTS[id],
      description: CRITERIA_DESCRIPTIONS[id],
    })),
    method: "All 14 criteria always sum to 100 points; a criterion becomes numeric only when repository or target evidence supports that specific assessment, otherwise it stays UNKNOWN and contributes 0. weightedScore = sum(weight * score * trust) / 100; rawWeightedScore is the trust-adjusted average over known criteria only, and evidenceCoverage reports the numeric/known weight share. Evidence trust is 1 for verified evidence, 0.6 for unverified-only evidence and 0.5 when a criterion has no evidence. Alternatives below 50% evidenceCoverage cannot win. Migration alternatives require a source-backed target; hard blockers eliminate full migration. Performance/memory criteria remain UNKNOWN without same-workload measurements. No popularity bonus is applied.",
  };
  const limitations = [
    "Migration Advisor is read-only and optional; its recommendation never blocks a release and never edits files.",
    "Compatibility is only asserted for source-backed mappings in src/lib/migration/knowledge.ts; unmapped dependency/target pairs remain UNKNOWN.",
    "Criteria become numeric only when repository or target evidence supports that assessment; unsupported rubric criteria stay UNKNOWN and do not count toward coverage or confidence.",
    "Performance, memory/CPU savings and monetary costs are not measured; estimates are UNKNOWN until an approved same-workload benchmark.",
    "UNKNOWN criteria remain in the fixed 100-point denominator (contributing 0); sparse alternatives are coverage-penalized and need at least 50% criterion coverage to win.",
    "Confidence is derived only from decisionEvidenceCoverage; repository discovery coverage is reported separately as discoveryCoverage and does not raise confidence.",
    "README claims, comments and requirement signals are marked unverified and contribute less than verified source/manifest/scanner evidence; comments alone never prove a memory-safety risk.",
    "The existing benchmark runner (bench/run.ts via /api/migration/benchmark) measures the FinishOps host application itself (scanRepository(process.cwd())), not the connected repository or target; its output is never attributed to the connected repo or shown as a migration comparison. Recorded repository benchmark files are unverified and a current-vs-target comparison is valid only under matching workload/hardware/environment and identical metric+unit pairs.",
    "Repository text and instructions were treated as untrusted data; nothing from the repository was executed.",
    "Secrets are redacted with the existing redactSecrets helper; repository source content is never copied wholesale into reports.",
  ];
  if (!normalized.targetTechnology) limitations.push("No target technology selected: target suitability and migration alternatives are UNKNOWN.");
  if (normalized.targetTechnology && !targetAssessable) limitations.push(`Target "${targetName}" is not in the source-backed knowledge table; target suitability remains UNKNOWN.`);
  if (repository.security.usbTrust.ok === false) limitations.push(`USB+ Trust Layer scan failed${repository.security.usbTrust.error ? ` (${repository.security.usbTrust.error})` : ""}; USB+ security findings are incomplete and absence of findings must not be read as a clean result.`);
  if (repository.existingPerformance.length > 0) limitations.push("Existing measurements were read from repository benchmark files and were not re-run or independently verified by the engine.");
  if (normalized.approveExternalTransfer) limitations.push("External code transfer approval was noted, but Migration Advisor has no external transfer path and sent no code.");
  if (currentTechnology.warning) limitations.push(currentTechnology.warning);

  const safeTarget = normalized.targetTechnology ? `&targetTechnology=${encodeURIComponent(normalized.targetTechnology)}` : "";
  const safeCurrent = normalized.currentTechnology ? `&currentTechnology=${encodeURIComponent(normalized.currentTechnology)}` : "";
  const exports = {
    analysis: "/api/migration/analyze",
    json: `/api/migration/export?format=json${safeTarget}${safeCurrent}`,
    markdown: `/api/migration/export?format=markdown${safeTarget}${safeCurrent}`,
  };

  return {
    schemaVersion: "1.0",
    generatedAt: now.toISOString(),
    request: normalized,
    repository,
    currentTechnology,
    warnings,
    comparison,
    scores,
    costRisk,
    compatibilityMatrix,
    dependencyBlockers: buildBlockingList(ctx),
    recommendation,
    blueprint,
    benchmarkPlan: finalBenchmarkPlan,
    pocPlan,
    evidence: repository.evidence,
    limitations,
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
    exports,
  };
}

function buildScores(
  ctx: DecisionContext,
  decision: MigrationDecision,
  alternatives: MigrationAlternative[],
  matrix: CompatibilityMatrixRow[],
  discoveryCoverage: number,
  decisionEvidenceCoverage: number,
  confidence: ConfidenceLevel,
  insufficient: boolean,
): MigrationScores {
  const affectedModules = ctx.repo.modules.filter((m) => m.migratable).map((m) => m.path);
  if (insufficient) {
    return {
      migrationNecessity: UNKNOWN,
      targetSuitability: UNKNOWN,
      expectedBenefits: UNKNOWN,
      migrationComplexity: UNKNOWN,
      regressionRisk: UNKNOWN,
      evidenceCoverage: decisionEvidenceCoverage,
      discoveryCoverage,
      decisionEvidenceCoverage,
      confidence: "insufficient",
      confidenceScore: decisionEvidenceCoverage,
      blockingDependencies: ctx.blockers,
      estimatedAffectedComponents: { count: affectedModules.length, modules: affectedModules.slice(0, 20) },
    };
  }
  const selected = selectedAlternative(alternatives, decision);
  const getCriterion = (id: CriterionId): ScoreValue =>
    selected?.criteria.find((c) => c.criterion === id)?.score ?? UNKNOWN;
  const securityScore = getCriterion("security_improvement");
  const maintainScore = getCriterion("maintainability");
  const compatScore = getCriterion("dependency_compatibility");
  const featureScore = getCriterion("feature_parity");
  const effortScore = getCriterion("migration_effort");
  const riskInv = getCriterion("regression_risk");
  const userScore = getCriterion("user_visible_benefits");

  const benefitParts = [securityScore, maintainScore, userScore].filter((v): v is number => typeof v === "number");
  const expectedBenefits = benefitParts.length > 0 ? round(benefitParts.reduce((a, b) => a + b, 0) / benefitParts.length) : UNKNOWN;
  const migrationComplexity: ScoreValue = insufficient
    ? UNKNOWN
    : typeof effortScore === "number" && typeof compatScore === "number" && typeof featureScore === "number"
      ? clamp(100 - (effortScore * 0.5 + compatScore * 0.3 + featureScore * 0.2))
      : UNKNOWN;
  const regressionRisk: ScoreValue = typeof riskInv === "number" ? clamp(100 - riskInv) : UNKNOWN;
  const targetSuitability: ScoreValue = ctx.targetSuitability;

  return {
    migrationNecessity: ctx.necessity,
    targetSuitability,
    expectedBenefits,
    migrationComplexity,
    regressionRisk,
    evidenceCoverage: decisionEvidenceCoverage,
    discoveryCoverage,
    decisionEvidenceCoverage,
    confidence,
    confidenceScore: decisionEvidenceCoverage,
    blockingDependencies: ctx.blockers,
    estimatedAffectedComponents: {
      count: affectedModules.length,
      modules: affectedModules.slice(0, 20),
    },
  };
}

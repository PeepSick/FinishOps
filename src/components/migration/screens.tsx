"use client";

import type { ReactNode } from "react";
import type { MessageKey } from "@/i18n/dictionary";
import {
  UNKNOWN,
  type BenchmarkComparisonStatus,
  type BenchmarkPlan,
  type BlueprintModule,
  type BlockingDependency,
  type CompatibilityMatrixRow,
  type CompatibilityStatus,
  type CostRiskAnalysis,
  type CriterionId,
  type CurrentTechnologyAssessment,
  type DiscoveryResponse,
  type EvidenceKind,
  type MigrationAlternative,
  type MigrationAlternativeId,
  type MigrationBlueprint,
  type MigrationComparison,
  type MigrationDecision,
  type MigrationEvidence,
  type MigrationRecommendation,
  type MigrationResponse,
  type MigrationScores,
  type MigrationWarning,
  type PocPlan,
  type RepositoryIntelligence,
} from "@/lib/migration/types";
import {
  detectedCurrentTechnology,
  formatDateTime,
  formatNumber,
  isUnknownValue,
} from "./api";
import {
  Card,
  EmptyLine,
  EvidenceButtons,
  KeyValue,
  ProvenanceBadge,
  ProvenanceValue,
  ScreenHeader,
  UnknownValue,
  type TFn,
} from "./evidence";

const ALT_KEYS: Record<MigrationAlternativeId, MessageKey> = {
  STAY: "migration.alt.STAY",
  STAY_AND_OPTIMIZE: "migration.alt.STAY_AND_OPTIMIZE",
  PARTIAL_MIGRATION: "migration.alt.PARTIAL_MIGRATION",
  INCREMENTAL_MIGRATION: "migration.alt.INCREMENTAL_MIGRATION",
  FULL_MIGRATION: "migration.alt.FULL_MIGRATION",
};

const CRITERIA_KEYS: Record<CriterionId, MessageKey> = {
  performance_benefit: "migration.criteria.performance_benefit",
  memory_cpu_efficiency: "migration.criteria.memory_cpu_efficiency",
  security_improvement: "migration.criteria.security_improvement",
  maintainability: "migration.criteria.maintainability",
  dependency_compatibility: "migration.criteria.dependency_compatibility",
  platform_compatibility: "migration.criteria.platform_compatibility",
  feature_parity: "migration.criteria.feature_parity",
  developer_expertise: "migration.criteria.developer_expertise",
  migration_effort: "migration.criteria.migration_effort",
  regression_risk: "migration.criteria.regression_risk",
  operational_cost: "migration.criteria.operational_cost",
  long_term_maintenance_cost: "migration.criteria.long_term_maintenance_cost",
  rollback_feasibility: "migration.criteria.rollback_feasibility",
  user_visible_benefits: "migration.criteria.user_visible_benefits",
};

const COMPAT_KEYS: Record<CompatibilityStatus, MessageKey> = {
  compatible: "migration.compat.supported",
  partial: "migration.compat.partial",
  incompatible: "migration.compat.blocked",
  unknown: "migration.compat.unknown",
};

const COMPAT_STYLE: Record<CompatibilityStatus, string> = {
  compatible: "border-grass/50 bg-grass/10 text-grass",
  partial: "border-amber/50 bg-amber/10 text-amber",
  incompatible: "border-ember/50 bg-ember/10 text-ember",
  unknown: "border-dashed border-sky/60 bg-sky/10 text-sky",
};

const SEVERITY_STYLE: Record<string, string> = {
  critical: "border-ember/60 bg-ember/10 text-ember",
  blocking: "border-ember/60 bg-ember/10 text-ember",
  high: "border-amber/60 bg-amber/10 text-amber",
  medium: "border-sky/50 bg-sky/10 text-sky",
  low: "border-line2 bg-void/50 text-mut",
  info: "border-line2 bg-void/50 text-dim",
};

const LEVEL_KEYS: Record<string, MessageKey> = {
  low: "migration.level.low",
  medium: "migration.level.medium",
  high: "migration.level.high",
  lower: "migration.level.lower",
  similar: "migration.level.similar",
  higher: "migration.level.higher",
  none: "migration.level.none",
};

const EVIDENCE_KIND_KEYS: Record<EvidenceKind, MessageKey> = {
  file: "migration.evidence.kind.file",
  line: "migration.evidence.kind.line",
  dependency: "migration.evidence.kind.dependency",
  measurement: "migration.evidence.kind.measurement",
};

const BENCH_COMPARISON_KEYS: Record<BenchmarkComparisonStatus, MessageKey> = {
  no_measurements: "migration.bench.comparison.no_measurements",
  baseline_only: "migration.bench.comparison.baseline_only",
  comparable: "migration.bench.comparison.comparable",
};

const BENCH_SCOPE_KEYS: Record<string, MessageKey> = {
  finishops_host_only: "migration.bench.scope.finishops_host_only",
  current_repository_only: "migration.bench.scope.current_repository_only",
  current_and_target: "migration.bench.scope.current_and_target",
  unknown: "migration.bench.scope.unknown",
};

function altLabel(alt: MigrationAlternative, t: TFn): string {
  return t(ALT_KEYS[alt.id] ?? "migration.comparison.alternative");
}

function criterionLabel(id: CriterionId, t: TFn): string {
  return t(CRITERIA_KEYS[id] ?? "migration.comparison.criteria");
}

function levelLabel(level: string, t: TFn): string {
  const key = LEVEL_KEYS[level];
  return key ? t(key) : level;
}

function Tag({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.1em] uppercase ${className || "border-line2 bg-void/50 text-mut"}`}
    >
      {children}
    </span>
  );
}

export function DecisionBadge({
  decision,
  large = false,
}: {
  decision: MigrationDecision;
  large?: boolean;
}) {
  const tone =
    decision === "STAY" || decision === "STAY_AND_OPTIMIZE"
      ? "border-grass/60 bg-grass/10 text-grass"
      : decision === "PARTIAL_MIGRATION" || decision === "INCREMENTAL_MIGRATION"
        ? "border-amber/60 bg-amber/10 text-amber"
        : decision === "FULL_MIGRATION"
          ? "border-amber bg-amber/15 text-amber"
          : "border-sky/60 bg-sky/10 text-sky";
  return (
    <span
      data-decision={decision}
      className={`inline-flex items-center border font-mono font-bold tracking-[0.08em] uppercase ${tone} ${
        large ? "px-3 py-1.5 text-[14px]" : "px-2 py-0.5 text-[10px]"
      }`}
    >
      {decision}
    </span>
  );
}

function currentMismatchMessages(
  currentTechnology: CurrentTechnologyAssessment | null | undefined,
  warnings: MigrationWarning[] | null | undefined,
  t: TFn,
): string[] {
  const messages: string[] = [];
  const push = (value?: string | null) => {
    const trimmed = value?.trim();
    if (trimmed && !messages.includes(trimmed)) messages.push(trimmed);
  };
  push(currentTechnology?.warning);
  let conflict = Boolean(currentTechnology?.conflict);
  for (const warning of warnings ?? []) {
    if (warning.code === "CURRENT_TECHNOLOGY_MISMATCH") {
      conflict = true;
      push(warning.message);
    }
  }
  if (conflict && messages.length === 0) {
    messages.push(t("migration.currentMismatchFallback"));
  }
  return messages;
}

function CurrentTechnologySummary({
  currentTechnology,
  warnings,
  t,
}: {
  currentTechnology?: CurrentTechnologyAssessment | null;
  warnings?: MigrationWarning[] | null;
  t: TFn;
}) {
  const messages = currentMismatchMessages(currentTechnology, warnings, t);
  if (!currentTechnology && messages.length === 0) return null;
  const effective = currentTechnology?.effective ?? currentTechnology?.detected ?? null;
  return (
    <div className="space-y-1.5" data-testid="current-technology-summary">
      {currentTechnology && (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
              {t("migration.currentLabel")}
            </span>
            <span className="font-mono text-[11px] font-semibold text-ink">
              {effective ?? t("migration.unknown")}
            </span>
            <Tag
              className={
                currentTechnology.source === "user_declared"
                  ? "border-amber/50 bg-amber/10 text-amber"
                  : "border-grass/50 bg-grass/10 text-grass"
              }
            >
              {currentTechnology.source === "user_declared"
                ? t("migration.currentSourceDeclared")
                : t("migration.currentSourceRepository")}
            </Tag>
          </div>
          {currentTechnology.source === "user_declared" && (
            <p className="font-mono text-[9px] leading-relaxed text-dim">
              {t("migration.currentDeclaredNote")}
            </p>
          )}
          {currentTechnology.conflict && currentTechnology.detected && (
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px] text-mut">
              <span className="text-dim uppercase">{t("migration.currentDetected")}:</span>
              <span className="text-ink">{currentTechnology.detected}</span>
              {currentTechnology.declared && (
                <>
                  <span className="text-dim">·</span>
                  <span className="text-dim uppercase">{t("migration.currentDeclared")}:</span>
                  <span className="text-ink line-through decoration-amber/70">
                    {currentTechnology.declared}
                  </span>
                  <Tag className="border-amber/50 bg-amber/10 text-amber">
                    {t("migration.evidence.unverified")}
                  </Tag>
                </>
              )}
            </div>
          )}
        </>
      )}
      {messages.length > 0 && (
        <div
          role="alert"
          className="border border-amber/50 bg-amber/10 px-2.5 py-2 font-mono text-[10px] leading-relaxed text-amber"
        >
          <div className="font-semibold tracking-[0.06em] uppercase">
            {t("migration.currentMismatchTitle")}
          </div>
          {messages.map((message) => (
            <p key={message} className="mt-1">
              {message}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="border border-line bg-panel2/40 px-3 py-2">
      <div className="font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
        {label}
      </div>
      <div className="mt-1 break-words font-mono text-[14px] font-semibold text-ink">
        {children}
      </div>
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  if (items.length === 0) {
    return <span className="font-mono text-[11px] text-dim">—</span>;
  }
  return (
    <ul className="space-y-1 font-mono text-[11px] leading-relaxed text-mut">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2">
          <span className="shrink-0 text-amber">›</span>
          <span className="break-words">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. Technology Discovery                                                    */
/* -------------------------------------------------------------------------- */

export function DiscoveryScreen({
  repository,
  t,
  intl,
  onInspectEvidence,
  onGoTarget,
}: {
  repository: RepositoryIntelligence;
  t: TFn;
  intl: string;
  onInspectEvidence?: (id: string) => void;
  onGoTarget?: () => void;
}) {
  const coverageUnknown = isUnknownValue(repository.tests.coveragePercent);
  return (
    <div>
      <ScreenHeader
        title={t("migration.screen.discovery")}
        subtitle={t("migration.discovery.subtitle")}
        right={
          onGoTarget ? (
            <button type="button" onClick={onGoTarget} className="btn-ops-solid !px-3 !py-1.5 !text-[10px]">
              {t("migration.goTarget")}
            </button>
          ) : undefined
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <Stat label={t("migration.discovery.files")}>
          {repository.fileCount}
        </Stat>
        <Stat label={t("migration.discovery.primaryLanguage")}>
          {isUnknownValue(repository.primaryLanguage) ? (
            <UnknownValue value={repository.primaryLanguage} t={t} />
          ) : (
            repository.primaryLanguage
          )}
        </Stat>
        <Stat label={t("migration.discovery.technologies")}>{repository.technologies.length}</Stat>
        <Stat label={t("migration.discovery.modules")}>{repository.modules.length}</Stat>
        <Stat label={t("migration.discovery.dependencies")}>{repository.dependencies.length}</Stat>
        <Stat label={t("migration.evidence")}>{repository.evidence.length}</Stat>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] text-dim">
        <span>{repository.root}</span>
        <span>{formatDateTime(repository.analyzedAt, intl)}</span>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Card title={t("migration.discovery.technologies")}>
          {repository.technologies.length === 0 ? (
            <EmptyLine text={t("migration.empty")} />
          ) : (
            <div className="max-h-64 overflow-auto">
              <table className="w-full border-collapse text-start font-mono text-[11px]">
                <thead>
                  <tr className="text-[9.5px] tracking-[0.08em] text-dim uppercase">
                    <th className="py-1 pe-2 text-start">{t("migration.col.name")}</th>
                    <th className="py-1 pe-2 text-start">{t("migration.col.category")}</th>
                    <th className="py-1 pe-2 text-start">{t("migration.col.version")}</th>
                    <th className="py-1 text-start">{t("migration.col.role")}</th>
                  </tr>
                </thead>
                <tbody>
                  {repository.technologies.map((tech) => (
                    <tr key={tech.id} className="border-t border-line/70 align-top">
                      <td className="py-1.5 pe-2 text-ink">{tech.name}</td>
                      <td className="py-1.5 pe-2 text-mut">{tech.category}</td>
                      <td className="py-1.5 pe-2">
                        <UnknownValue value={tech.version} t={t} />
                      </td>
                      <td className="py-1.5 text-mut">{tech.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title={t("migration.discovery.criticalLogic")}>
          {repository.criticalBusinessLogic.length === 0 ? (
            <EmptyLine text={t("migration.empty")} />
          ) : (
            <div className="max-h-64 space-y-2 overflow-auto">
              {repository.criticalBusinessLogic.map((mod) => (
                <div key={mod.path} className="border border-line bg-void/40 px-2.5 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="break-all font-mono text-[11px] text-ink">{mod.path}</span>
                    <Tag className="border-amber/40 bg-amber/5 text-amber">{mod.role}</Tag>
                  </div>
                  {mod.notes.length > 0 && (
                    <div className="mt-1 font-mono text-[10px] leading-relaxed text-mut">
                      {mod.notes.join(" · ")}
                    </div>
                  )}
                  <div className="mt-1.5">
                    <EvidenceButtons evidence={mod.evidence} t={t} onInspect={onInspectEvidence} max={2} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title={t("migration.discovery.publicApi")}>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Tag
              className={
                repository.backwardCompatibility.required
                  ? "border-amber/50 bg-amber/10 text-amber"
                  : "border-line2 bg-void/50 text-mut"
              }
            >
              {repository.backwardCompatibility.required
                ? t("migration.compat.required")
                : t("migration.compat.optional")}
            </Tag>
          </div>
          {repository.backwardCompatibility.reason && (
            <p className="mb-2 font-mono text-[10.5px] leading-relaxed text-mut">
              {repository.backwardCompatibility.reason}
            </p>
          )}
          {repository.publicApis.length === 0 ? (
            <EmptyLine text={t("migration.empty")} />
          ) : (
            <div className="max-h-48 overflow-auto">
              <table className="w-full border-collapse text-start font-mono text-[10.5px]">
                <tbody>
                  {repository.publicApis.map((api, index) => (
                    <tr key={`${api.kind}-${api.name}-${index}`} className="border-t border-line/70">
                      <td className="py-1.5 pe-2 text-mut">{api.kind}</td>
                      <td className="py-1.5 pe-2 text-ink">
                        {api.name}
                        <div className="text-[9.5px] text-dim">{api.file}</div>
                      </td>
                      <td className="py-1.5 text-end">
                        {api.backwardCompatibilityRequired ? (
                          <Tag className="border-amber/40 bg-amber/5 text-amber">{t("migration.tag.required")}</Tag>
                        ) : (
                          <Tag>{t("migration.tag.optional")}</Tag>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title={t("migration.discovery.requirements")}>
          {(repository.requirementSignals ?? []).length === 0 ? (
            <EmptyLine text={t("migration.empty")} />
          ) : (
            <div className="max-h-48 space-y-1.5 overflow-auto">
              {(repository.requirementSignals ?? []).map((signal) => (
                <div key={signal.id} className="border border-line bg-void/40 px-2.5 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] text-ink">{signal.label}</span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {signal.verification === "unverified" && (
                        <Tag className="border-amber/50 bg-amber/10 text-amber">
                          {t("migration.evidence.unverified")}
                        </Tag>
                      )}
                      <span className="font-mono text-[9.5px] text-dim">
                        {signal.file}:{signal.line}
                      </span>
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[9.5px] leading-relaxed text-mut">
                    {signal.detail}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title={t("migration.discovery.nativeBindings")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
                {t("migration.discovery.nativeBindings")} ({repository.nativeBindings.length})
              </div>
              {repository.nativeBindings.length === 0 ? (
                <EmptyLine text={t("migration.empty")} />
              ) : (
                <div className="max-h-40 space-y-1.5 overflow-auto">
                  {repository.nativeBindings.map((binding, index) => (
                    <div key={`${binding.name}-${index}`} className="border border-line bg-void/40 px-2 py-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-mono text-[10.5px] text-ink">{binding.name}</span>
                        <UnknownValue value={binding.targetSupported} t={t} />
                      </div>
                      <div className="font-mono text-[9.5px] text-dim">
                        {binding.kind} · {binding.file}
                        {binding.line ? `:${binding.line}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <div className="mb-1 font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
                {t("migration.discovery.platformApis")} ({repository.platformApis.length})
              </div>
              {repository.platformApis.length === 0 ? (
                <EmptyLine text={t("migration.empty")} />
              ) : (
                <div className="max-h-40 space-y-1.5 overflow-auto">
                  {repository.platformApis.map((api, index) => (
                    <div key={`${api.api}-${index}`} className="border border-line bg-void/40 px-2 py-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-mono text-[10.5px] text-ink">{api.api}</span>
                        <Tag>{api.platform}</Tag>
                      </div>
                      <div className="font-mono text-[9.5px] text-dim">
                        {api.file}:{api.line}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card title={t("migration.discovery.tests")}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <KeyValue label={t("migration.col.total")}>{repository.tests.totalTestFiles}</KeyValue>
            <KeyValue label={t("migration.col.unit")}>{repository.tests.unitTestFiles}</KeyValue>
            <KeyValue label={t("migration.col.integration")}>{repository.tests.integrationTestFiles}</KeyValue>
            <KeyValue label={t("migration.col.edge")}>{repository.tests.edgeCaseTestFiles}</KeyValue>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
            <span className="text-dim uppercase">{t("migration.col.coverage")}:</span>
            <ProvenanceValue
              value={repository.tests.coveragePercent}
              unit="%"
              provenance={coverageUnknown ? "estimated" : "measured"}
              t={t}
            />
            <span className="text-dim uppercase">{t("migration.col.coverageReport")}:</span>
            <Tag>
              {repository.tests.coverageReportPresent
                ? t("migration.col.present")
                : t("migration.col.absent")}
            </Tag>
          </div>
          {repository.tests.nonPortableTestFiles.length > 0 && (
            <div className="mt-2">
              <div className="mb-1 font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
                {t("migration.col.nonPortable")}
              </div>
              <div className="max-h-28 space-y-1 overflow-auto font-mono text-[10px] text-mut">
                {repository.tests.nonPortableTestFiles.map((item) => (
                  <div key={item.file}>
                    <span className="text-ink">{item.file}</span> — {item.reason}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="mt-2">
            <EvidenceButtons evidence={repository.tests.evidence} t={t} onInspect={onInspectEvidence} max={3} />
          </div>
        </Card>

        <Card title={t("migration.discovery.build")}>
          <div className="flex flex-wrap items-center gap-2">
            <KeyValue label={t("migration.col.packageManager")}>
              <UnknownValue value={repository.build.packageManager} t={t} />
            </KeyValue>
            <Tag>
              {repository.build.containerized
                ? t("migration.col.containerized")
                : t("migration.col.noContainer")}
            </Tag>
            <Tag>{repository.build.ciPipelinePresent ? "CI" : t("migration.col.noCi")}</Tag>
            {repository.build.ciDeployStepPresent && (
              <Tag className="border-grass/40 bg-grass/5 text-grass">CI deploy</Tag>
            )}
          </div>
          {repository.build.deploymentTargets.length > 0 && (
            <div className="mt-2 font-mono text-[10.5px] text-mut">
              <span className="text-dim uppercase">{t("migration.col.targets")}: </span>
              {repository.build.deploymentTargets.join(" · ")}
            </div>
          )}
          {repository.build.buildFiles.length > 0 && (
            <div className="mt-2 max-h-24 overflow-auto font-mono text-[10px] leading-relaxed text-dim">
              {repository.build.buildFiles.map((file) => (
                <div key={file}>{file}</div>
              ))}
            </div>
          )}
          {Object.keys(repository.build.scripts).length > 0 && (
            <pre className="mt-2 max-h-32 overflow-auto border border-line bg-void/50 p-2 font-mono text-[9.5px] leading-relaxed text-mut">
              {Object.entries(repository.build.scripts)
                .map(([name, cmd]) => `"${name}": "${cmd}"`)
                .join("\n")}
            </pre>
          )}
          <div className="mt-2">
            <EvidenceButtons evidence={repository.build.evidence} t={t} onInspect={onInspectEvidence} max={3} />
          </div>
        </Card>

        <Card title={t("migration.discovery.security")}>
          <div className="flex flex-wrap gap-2">
            <Stat label={t("migration.col.scannerFindings")}>{repository.security.scannerFindings.length}</Stat>
            <Stat label={t("migration.col.usbFindings")}>{repository.security.usbTrust.findings}</Stat>
            <Stat label={t("migration.col.mockHigh")}>{repository.security.mockDetector.high}</Stat>
            <Stat label={t("migration.col.mockMedium")}>{repository.security.mockDetector.medium}</Stat>
            <Stat label={t("migration.col.debtFindings")}>{repository.technicalDebt.findings.length}</Stat>
          </div>
          {repository.security.concerns.length > 0 && (
            <div className="mt-2 max-h-36 space-y-1.5 overflow-auto">
              {repository.security.concerns.map((concern) => (
                <div key={concern.id} className="flex flex-wrap items-start gap-2 border border-line bg-void/40 px-2 py-1.5">
                  <Tag className={SEVERITY_STYLE[concern.severity] ?? ""}>{concern.severity}</Tag>
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[10.5px] text-ink">{concern.title}</div>
                    <div className="font-mono text-[9.5px] leading-relaxed text-dim">{concern.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {repository.technicalDebt.findings.length > 0 && (
            <div className="mt-2 max-h-36 space-y-1.5 overflow-auto">
              {repository.technicalDebt.findings.map((finding) => (
                <div key={finding.id} className="border border-line bg-void/40 px-2 py-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag className={SEVERITY_STYLE[finding.severity] ?? ""}>{finding.severity}</Tag>
                    <span className="font-mono text-[10.5px] text-ink">{finding.title}</span>
                  </div>
                  <div className="font-mono text-[9.5px] text-dim">
                    {finding.file}
                    {finding.line ? `:${finding.line}` : ""}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title={t("migration.discovery.performance")}>
          {repository.existingPerformance.length === 0 ? (
            <EmptyLine text={t("migration.discovery.noPerformance")} />
          ) : (
            <div className="max-h-48 overflow-auto">
              <table className="w-full border-collapse text-start font-mono text-[10.5px]">
                <tbody>
                  {repository.existingPerformance.map((item, index) => (
                    <tr key={`${item.metric}-${index}`} className="border-t border-line/70">
                      <td className="py-1.5 pe-2 text-ink">{item.metric}</td>
                      <td className="py-1.5 pe-2">
                        {formatNumber(item.value)} {item.unit}
                      </td>
                      <td className="py-1.5 pe-2">
                        <ProvenanceBadge kind="measured" t={t} />
                      </td>
                      <td className="py-1.5 text-dim">{item.file}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title={t("migration.discovery.targetGaps")}>
          {repository.targetGaps.length > 0 && (
            <div className="mb-2 max-h-40 space-y-1.5 overflow-auto">
              {repository.targetGaps.map((gap, index) => (
                <div key={`${gap.dependency}-${index}`} className="border border-line bg-void/40 px-2 py-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag className={SEVERITY_STYLE[gap.severity] ?? ""}>{gap.severity}</Tag>
                    <span className="font-mono text-[10.5px] text-ink">{gap.dependency}</span>
                    <UnknownValue value={gap.targetEquivalent} t={t} />
                  </div>
                  <div className="font-mono text-[9.5px] leading-relaxed text-dim">{gap.reason}</div>
                </div>
              ))}
            </div>
          )}
          <div className="mb-1 flex flex-wrap gap-2 font-mono text-[10px] text-mut">
            <span>
              {t("migration.discovery.graph")}:{" "}
              {t("migration.discovery.graphStats", {
                nodes: repository.dependencyGraph.nodes.length,
                edges: repository.dependencyGraph.edges.length,
              })}
            </span>
            <span>· {repository.dependencies.length} {t("migration.discovery.dependencies")}</span>
          </div>
          {repository.dependencies.length === 0 ? (
            <EmptyLine text={t("migration.empty")} />
          ) : (
            <div className="max-h-40 overflow-auto">
              <table className="w-full border-collapse text-start font-mono text-[10.5px]">
                <tbody>
                  {repository.dependencies.slice(0, 60).map((dep, index) => (
                    <tr key={`${dep.name}-${index}`} className="border-t border-line/70">
                      <td className="py-1.5 pe-2 text-ink">
                        {dep.name}
                        {dep.native && <span className="ms-1 text-amber">native</span>}
                      </td>
                      <td className="py-1.5 pe-2">
                        <UnknownValue value={dep.version} t={t} />
                      </td>
                      <td className="py-1.5 pe-2">{t(COMPAT_KEYS[dep.targetStatus])}</td>
                      <td className="py-1.5 text-dim">
                        <UnknownValue value={dep.targetEquivalent} t={t} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title={t("migration.discovery.modules")} className="xl:col-span-2">
          {repository.modules.length === 0 ? (
            <EmptyLine text={t("migration.empty")} />
          ) : (
            <div className="max-h-52 overflow-auto">
              <table className="w-full border-collapse text-start font-mono text-[10.5px]">
                <thead>
                  <tr className="text-[9.5px] tracking-[0.08em] text-dim uppercase">
                    <th className="py-1 pe-2 text-start">{t("migration.col.path")}</th>
                    <th className="py-1 pe-2 text-start">{t("migration.col.role")}</th>
                    <th className="py-1 pe-2 text-start">{t("migration.col.exports")}</th>
                    <th className="py-1 pe-2 text-start">{t("migration.col.critical")}</th>
                    <th className="py-1 text-start">{t("migration.col.migratable")}</th>
                  </tr>
                </thead>
                <tbody>
                  {repository.modules.map((mod) => (
                    <tr key={mod.path} className="border-t border-line/70">
                      <td className="py-1.5 pe-2 break-all text-ink">{mod.path}</td>
                      <td className="py-1.5 pe-2 text-mut">{mod.role}</td>
                      <td className="py-1.5 pe-2 text-mut">{mod.exportedSymbols.length}</td>
                      <td className="py-1.5 pe-2">{mod.criticalBusinessLogic ? "yes" : "no"}</td>
                      <td className="py-1.5">{mod.migratable ? "yes" : "no"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {repository.evidence.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <span className="font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
            {t("migration.evidence")} ({repository.evidence.length})
          </span>
          <EvidenceButtons evidence={repository.evidence} t={t} onInspect={onInspectEvidence} max={6} />
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Target Technology Selection                                             */
/* -------------------------------------------------------------------------- */

export function TargetScreen({
  currentTech,
  targetTech,
  onCurrentChange,
  onTargetChange,
  onAnalyze,
  busy,
  formError,
  discovery,
  analysis,
  t,
  intl,
}: {
  currentTech: string;
  targetTech: string;
  onCurrentChange: (value: string) => void;
  onTargetChange: (value: string) => void;
  onAnalyze: () => void;
  busy: boolean;
  formError: string | null;
  discovery: DiscoveryResponse | null;
  analysis: MigrationResponse | null;
  t: TFn;
  intl: string;
}) {
  const detected = detectedCurrentTechnology(discovery);
  return (
    <div>
      <ScreenHeader
        title={t("migration.screen.target")}
        subtitle={t("migration.targetHint")}
      />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1.1fr_0.9fr]">
        <Card title={t("migration.formTitle")}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onAnalyze();
            }}
            className="space-y-3"
          >
            <div>
              <label
                htmlFor="migration-current-tech"
                className="mb-1 block font-mono text-[10px] tracking-[0.1em] text-dim uppercase"
              >
                {t("migration.currentLabelOptional")}
              </label>
              <input
                id="migration-current-tech"
                type="text"
                value={currentTech}
                onChange={(event) => onCurrentChange(event.target.value)}
                placeholder={detected || t("migration.currentPlaceholder")}
                className="w-full border border-line bg-[#0a0f16] px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim outline-none focus:border-grass"
                aria-describedby="migration-current-hint"
              />
              <p id="migration-current-hint" className="mt-1 font-mono text-[9.5px] text-dim">
                {detected
                  ? t("migration.currentDetectedHint", { tech: detected })
                  : t("migration.currentDetectedGenericHint")}
              </p>
            </div>
            <div>
              <label
                htmlFor="migration-target-tech"
                className="mb-1 block font-mono text-[10px] tracking-[0.1em] text-dim uppercase"
              >
                {t("migration.targetLabel")}
              </label>
              <input
                id="migration-target-tech"
                type="text"
                value={targetTech}
                onChange={(event) => onTargetChange(event.target.value)}
                placeholder={t("migration.targetPlaceholder")}
                className="w-full border border-line bg-[#0a0f16] px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim outline-none focus:border-grass"
                aria-describedby="migration-target-hint"
              />
              <p id="migration-target-hint" className="mt-1 font-mono text-[9.5px] text-dim">
                {t("migration.targetHint")}
              </p>
            </div>
            <p className="font-mono text-[9.5px] leading-relaxed text-dim">
              {t("migration.freeTextNote")}
            </p>
            {formError && (
              <p role="alert" className="border border-ember/40 bg-ember/10 px-2.5 py-2 font-mono text-[10.5px] text-ember">
                {formError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                aria-busy={busy}
                className="btn-ops-solid !px-3 !py-2 !text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? t("migration.analyzing") : t("migration.saveAnalyze")}
              </button>
              {targetTech.trim() === "" && (
                <span className="font-mono text-[9.5px] text-dim">
                  {t("migration.notSet")}
                </span>
              )}
            </div>
          </form>
        </Card>

        <div className="space-y-3">
          <Card title={t("migration.latest")}>
            {analysis ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <DecisionBadge decision={analysis.recommendation.decision} />
                  <span className="font-mono text-[10px] text-dim">
                    {formatDateTime(analysis.generatedAt, intl)}
                  </span>
                </div>
                <CurrentTechnologySummary
                  currentTechnology={analysis.currentTechnology}
                  warnings={analysis.warnings}
                  t={t}
                />
                <KeyValue label={t("migration.targetLabel")}>
                  {analysis.request.targetTechnology ?? t("migration.notSet")}
                </KeyValue>
                <p className="font-mono text-[10.5px] leading-relaxed text-mut">
                  {analysis.recommendation.summary}
                </p>
              </div>
            ) : (
              <EmptyLine text={t("migration.noAnalysis")} />
            )}
          </Card>
          <Card title={t("migration.discovery.technologies")}>
            {!discovery || discovery.repository.technologies.length === 0 ? (
              <EmptyLine text={t("migration.empty")} />
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {discovery.repository.technologies.map((tech) => (
                  <span
                    key={tech.id}
                    className="inline-flex items-center gap-1.5 border border-line bg-void/50 px-2 py-1 font-mono text-[10px] text-mut"
                  >
                    <span className="text-ink">{tech.name}</span>
                    <span className="text-dim">{tech.category}</span>
                    <UnknownValue value={tech.version} t={t} />
                  </span>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Migration Comparison                                                    */
/* -------------------------------------------------------------------------- */

export function ComparisonScreen({
  comparison,
  scores,
  t,
  onInspectEvidence,
}: {
  comparison: MigrationComparison;
  scores: MigrationScores;
  t: TFn;
  onInspectEvidence?: (id: string) => void;
}) {
  const scoreItems: { label: string; value: number | typeof UNKNOWN; provenance: "measured" | "estimated"; unit?: string }[] = [
    { label: t("migration.cost.necessity"), value: scores.migrationNecessity, provenance: "estimated" },
    { label: t("migration.cost.suitability"), value: scores.targetSuitability, provenance: "estimated" },
    { label: t("migration.cost.benefits"), value: scores.expectedBenefits, provenance: "estimated" },
    { label: t("migration.cost.complexity"), value: scores.migrationComplexity, provenance: "estimated" },
    { label: t("migration.cost.regressionRisk"), value: scores.regressionRisk, provenance: "estimated" },
    {
      label: t("migration.discoveryCoverage"),
      value: scores.discoveryCoverage ?? UNKNOWN,
      provenance: "measured",
      unit: "%",
    },
    {
      label: t("migration.decisionEvidenceCoverage"),
      value: scores.decisionEvidenceCoverage ?? scores.evidenceCoverage,
      provenance: "measured",
      unit: "%",
    },
  ];
  return (
    <div>
      <ScreenHeader
        title={t("migration.screen.comparison")}
        subtitle={t("migration.comparison.subtitle")}
        right={<Tag>{t("migration.confidence")}: {scores.confidence.toUpperCase()}</Tag>}
      />

      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {scoreItems.map((item) => (
          <Stat key={item.label} label={item.label}>
            <ProvenanceValue
              value={item.value}
              unit={item.unit}
              provenance={item.provenance}
              t={t}
            />
          </Stat>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {comparison.alternatives.map((alt) => (
          <div
            key={alt.id}
            className={`border p-3.5 ${
              alt.eliminated
                ? "border-line bg-void/30 opacity-80"
                : "border-line bg-panel2/40"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-display text-[15px] font-bold text-ink">
                    {altLabel(alt, t)}
                  </h4>
                  <Tag>{alt.id}</Tag>
                  {alt.eliminated && (
                    <Tag className="border-ember/50 bg-ember/10 text-ember">
                      {t("migration.comparison.eliminated")}
                    </Tag>
                  )}
                </div>
                <p className="mt-1 font-mono text-[10.5px] leading-relaxed text-mut">
                  {alt.description}
                </p>
              </div>
              <div className="text-end">
                <div className="font-mono text-[9px] tracking-[0.1em] text-dim uppercase">
                  {t("migration.comparison.selectionScore")}
                </div>
                <div className="mt-0.5 text-[18px] font-bold text-ink">
                  <ProvenanceValue
                    value={alt.weightedScore}
                    provenance="estimated"
                    t={t}
                  />
                  <span className="ms-1 font-mono text-[10px] text-dim">/100</span>
                </div>
                <div className="mt-1 font-mono text-[9px] text-dim">
                  {t("migration.comparison.rawScore")}:{" "}
                  <UnknownValue value={alt.rawWeightedScore ?? UNKNOWN} t={t} />
                </div>
                <div className="mt-0.5 font-mono text-[9px] text-dim">
                  {t("migration.comparison.coverage")}:{" "}
                  <ProvenanceValue
                    value={alt.evidenceCoverage ?? UNKNOWN}
                    unit="%"
                    provenance="measured"
                    t={t}
                  />
                </div>
                <div className="mt-1 font-mono text-[9px] text-dim uppercase">
                  {t("migration.confidence")}: {alt.confidence}
                </div>
              </div>
            </div>

            {alt.eliminationReason && (
              <p className="mt-2 border border-ember/30 bg-ember/5 px-2.5 py-2 font-mono text-[10px] leading-relaxed text-ember">
                <span className="font-semibold uppercase">{t("migration.comparison.rejectedReason")}: </span>
                {alt.eliminationReason}
              </p>
            )}

            <details className="mt-2 border border-line bg-void/40 px-2.5 py-2">
              <summary className="cursor-pointer font-mono text-[10px] tracking-[0.08em] text-mut uppercase">
                {t("migration.comparison.criteria")} ({alt.criteria.length})
              </summary>
              <div className="mt-2 max-h-72 overflow-auto">
                <table className="w-full border-collapse text-start font-mono text-[10px]">
                  <tbody>
                    {alt.criteria.map((criterion) => (
                      <tr key={criterion.criterion} className="border-t border-line/70 align-top">
                        <td className="py-1.5 pe-2 text-mut">
                          {criterionLabel(criterion.criterion, t)}
                          <div className="text-[9px] text-dim">
                            {t("migration.comparison.weight", { weight: criterion.weight })}
                          </div>
                        </td>
                        <td className="py-1.5 pe-2">
                          <UnknownValue value={criterion.score} t={t} />
                        </td>
                        <td className="py-1.5 text-dim">
                          <div>{criterion.rationale}</div>
                          <EvidenceButtons
                            evidence={criterion.evidence}
                            t={t}
                            onInspect={onInspectEvidence}
                            max={2}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <EvidenceButtons
                evidence={alt.evidence}
                t={t}
                onInspect={onInspectEvidence}
                max={4}
              />
            </div>
          </div>
        ))}
      </div>

      <Card title={t("migration.comparison.method")} className="mt-3">
        <p className="font-mono text-[10.5px] leading-relaxed text-mut">
          {comparison.method}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {comparison.criteria.map((criterion) => (
            <span
              key={criterion.id}
              title={criterion.description}
              className="inline-flex items-center gap-1 border border-line bg-void/50 px-2 py-1 font-mono text-[9.5px] text-mut"
            >
              <span className="text-ink">{criterionLabel(criterion.id, t)}</span>
              <span className="text-dim">
                {t("migration.comparison.weight", { weight: criterion.weight })}
              </span>
            </span>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Compatibility Matrix                                                    */
/* -------------------------------------------------------------------------- */

export function CompatibilityScreen({
  rows,
  t,
  onInspectEvidence,
}: {
  rows: CompatibilityMatrixRow[];
  t: TFn;
  onInspectEvidence?: (id: string) => void;
}) {
  const counts = rows.reduce<Record<CompatibilityStatus, number>>(
    (acc, row) => {
      acc[row.status] += 1;
      return acc;
    },
    { compatible: 0, partial: 0, incompatible: 0, unknown: 0 },
  );
  return (
    <div>
      <ScreenHeader
        title={t("migration.screen.compatibility")}
        subtitle={t("migration.compat.subtitle")}
        right={
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(COMPAT_KEYS) as CompatibilityStatus[]).map((status) => (
              <Tag key={status} className={COMPAT_STYLE[status]}>
                {t(COMPAT_KEYS[status])}: {counts[status]}
              </Tag>
            ))}
          </div>
        }
      />
      {rows.length === 0 ? (
        <EmptyLine text={t("migration.empty")} />
      ) : (
        <div className="max-h-[560px] overflow-auto border border-line bg-panel2/30">
          <table className="w-full border-collapse text-start font-mono text-[10.5px]">
            <thead className="sticky top-0 z-10 bg-void">
              <tr className="text-[9.5px] tracking-[0.08em] text-dim uppercase">
                <th className="px-3 py-2 text-start">{t("migration.compat.component")}</th>
                <th className="px-3 py-2 text-start">{t("migration.compat.current")}</th>
                <th className="px-3 py-2 text-start">{t("migration.compat.target")}</th>
                <th className="px-3 py-2 text-start">{t("migration.compat.status")}</th>
                <th className="px-3 py-2 text-start">{t("migration.compat.detail")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-line align-top">
                  <td className="px-3 py-2">
                    <div className="text-ink">{row.component}</div>
                    <div className="mt-0.5 text-[9px] text-dim uppercase">{row.category}</div>
                  </td>
                  <td className="px-3 py-2 text-mut">{row.current}</td>
                  <td className="px-3 py-2">
                    <UnknownValue value={row.target} t={t} />
                    <div className="mt-1 text-[9.5px] text-dim">
                      <UnknownValue value={row.targetEquivalent} t={t} />
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <Tag className={COMPAT_STYLE[row.status]}>
                      {t(COMPAT_KEYS[row.status])}
                    </Tag>
                    {row.blocking && (
                      <div className="mt-1">
                        <Tag className="border-ember/50 bg-ember/10 text-ember">
                          {t("migration.compat.blocking")}
                        </Tag>
                      </div>
                    )}
                  </td>
                  <td className="max-w-[360px] px-3 py-2 text-mut">
                    <div className="leading-relaxed">{row.detail}</div>
                    <div className="mt-1.5">
                      <EvidenceButtons
                        evidence={row.evidence}
                        t={t}
                        onInspect={onInspectEvidence}
                        max={3}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Dependency Blockers                                                     */
/* -------------------------------------------------------------------------- */

export function BlockersScreen({
  blockers,
  t,
  onInspectEvidence,
}: {
  blockers: BlockingDependency[];
  t: TFn;
  onInspectEvidence?: (id: string) => void;
}) {
  return (
    <div>
      <ScreenHeader
        title={t("migration.screen.blockers")}
        subtitle={t("migration.blockers.subtitle")}
        right={<Tag>{blockers.length} {t("migration.blockers.dependency")}</Tag>}
      />
      {blockers.length === 0 ? (
        <EmptyLine text={t("migration.blockers.empty")} />
      ) : (
        <div className="space-y-2.5">
          {blockers.map((blocker, index) => (
            <div
              key={`${blocker.dependency}-${index}`}
              className="border border-line bg-panel2/40 p-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-mono text-[13px] font-semibold text-ink">
                      {blocker.dependency}
                    </h4>
                    <UnknownValue value={blocker.version} t={t} />
                    <Tag className={SEVERITY_STYLE[blocker.severity] ?? ""}>
                      {blocker.severity}
                    </Tag>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-dim">
                    {blocker.file}
                    {typeof blocker.line === "number" ? `:${blocker.line}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] text-mut">
                  <span className="text-dim uppercase">{t("migration.blockers.replacement")}:</span>
                  <UnknownValue value={blocker.targetEquivalent} t={t} />
                </div>
              </div>
              <p className="mt-2 font-mono text-[11px] leading-relaxed text-mut">
                {blocker.reason}
              </p>
              <div className="mt-2">
                <EvidenceButtons
                  evidence={blocker.evidence}
                  t={t}
                  onInspect={onInspectEvidence}
                  max={5}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Cost & Risk Analysis                                                    */
/* -------------------------------------------------------------------------- */

export function CostRiskScreen({
  costRisk,
  scores,
  t,
  onInspectEvidence,
}: {
  costRisk: CostRiskAnalysis;
  scores: MigrationScores;
  t: TFn;
  onInspectEvidence?: (id: string) => void;
}) {
  const entries: {
    label: string;
    level: string;
    rationale: string;
    extra?: string;
  }[] = [
    {
      label: t("migration.cost.effort"),
      level: costRisk.migrationEffort.level,
      rationale: costRisk.migrationEffort.rationale,
      extra: `${t("migration.cost.affected")}: ${costRisk.migrationEffort.affectedModules}`,
    },
    {
      label: t("migration.cost.regressionRisk"),
      level: costRisk.regressionRisk.level,
      rationale: costRisk.regressionRisk.rationale,
    },
    {
      label: t("migration.cost.operationalCost"),
      level: costRisk.operationalCost.level,
      rationale: costRisk.operationalCost.rationale,
    },
    {
      label: t("migration.cost.maintenanceCost"),
      level: costRisk.longTermMaintenanceCost.level,
      rationale: costRisk.longTermMaintenanceCost.rationale,
    },
    {
      label: t("migration.cost.userBenefits"),
      level: costRisk.userVisibleBenefits.level,
      rationale: costRisk.userVisibleBenefits.rationale,
    },
  ];

  return (
    <div>
      <ScreenHeader
        title={t("migration.screen.cost")}
        subtitle={t("migration.cost.subtitle")}
      />
      <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {entries.map((entry) => {
          const unknown = entry.level === UNKNOWN || !LEVEL_KEYS[entry.level];
          return (
            <Card key={entry.label} title={entry.label}>
              <div className="flex flex-wrap items-center gap-2">
                {unknown ? (
                  <UnknownValue value={entry.level} t={t} />
                ) : (
                  <span className="font-display text-[20px] font-bold text-ink">
                    {levelLabel(entry.level, t)}
                  </span>
                )}
                <ProvenanceBadge kind={unknown ? "unknown" : "estimated"} t={t} />
              </div>
              <p className="mt-2 font-mono text-[10.5px] leading-relaxed text-mut">
                {entry.rationale}
              </p>
              {entry.extra && (
                <div className="mt-1.5 font-mono text-[9.5px] text-dim">{entry.extra}</div>
              )}
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Card title={t("migration.cost.scores")}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <KeyValue label={t("migration.cost.necessity")}>
              <ProvenanceValue value={scores.migrationNecessity} provenance="estimated" t={t} />
            </KeyValue>
            <KeyValue label={t("migration.cost.suitability")}>
              <ProvenanceValue value={scores.targetSuitability} provenance="estimated" t={t} />
            </KeyValue>
            <KeyValue label={t("migration.cost.benefits")}>
              <ProvenanceValue value={scores.expectedBenefits} provenance="estimated" t={t} />
            </KeyValue>
            <KeyValue label={t("migration.cost.complexity")}>
              <ProvenanceValue value={scores.migrationComplexity} provenance="estimated" t={t} />
            </KeyValue>
            <KeyValue label={t("migration.cost.regressionRisk")}>
              <ProvenanceValue value={scores.regressionRisk} provenance="estimated" t={t} />
            </KeyValue>
            <KeyValue label={t("migration.discoveryCoverage")}>
              <ProvenanceValue
                value={scores.discoveryCoverage ?? UNKNOWN}
                unit="%"
                provenance="measured"
                t={t}
              />
            </KeyValue>
            <KeyValue label={t("migration.decisionEvidenceCoverage")}>
              <ProvenanceValue
                value={scores.decisionEvidenceCoverage ?? scores.evidenceCoverage}
                unit="%"
                provenance="measured"
                t={t}
              />
            </KeyValue>
            <KeyValue label={t("migration.confidence")}>
              <Tag>{scores.confidence.toUpperCase()}</Tag>
            </KeyValue>
            <KeyValue label={t("migration.cost.affected")}>
              {scores.estimatedAffectedComponents.count}
            </KeyValue>
          </div>
          <p className="mt-2 font-mono text-[9.5px] leading-relaxed text-dim">
            {t("migration.decisionCoverageNote")}
          </p>
          {scores.estimatedAffectedComponents.modules.length > 0 && (
            <div className="mt-2 max-h-32 overflow-auto font-mono text-[10px] leading-relaxed text-dim">
              {scores.estimatedAffectedComponents.modules.map((mod) => (
                <div key={mod}>{mod}</div>
              ))}
            </div>
          )}
          {scores.blockingDependencies.length > 0 && (
            <div className="mt-2 font-mono text-[10px] text-mut">
              blockers: {scores.blockingDependencies.length}
            </div>
          )}
        </Card>

        <Card title={t("migration.cost.assumptions")}>
          {costRisk.assumptions.length === 0 ? (
            <EmptyLine text={t("migration.empty")} />
          ) : (
            <Bullets items={costRisk.assumptions} />
          )}
          <div className="mt-3">
            <EvidenceButtons
              evidence={costRisk.evidence}
              t={t}
              onInspect={onInspectEvidence}
              max={5}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. Evidence Inspector                                                      */
/* -------------------------------------------------------------------------- */

export function EvidenceScreen({
  evidence,
  selectedId,
  onSelect,
  filter,
  onFilterChange,
  t,
}: {
  evidence: MigrationEvidence[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  filter: EvidenceKind | "all";
  onFilterChange: (filter: EvidenceKind | "all") => void;
  t: TFn;
}) {
  const filtered = filter === "all" ? evidence : evidence.filter((item) => item.kind === filter);
  const selected = evidence.find((item) => item.id === selectedId) ?? null;
  const filters: (EvidenceKind | "all")[] = ["all", "file", "line", "dependency", "measurement"];
  return (
    <div>
      <ScreenHeader
        title={t("migration.screen.evidence")}
        subtitle={t("migration.evidence.subtitle")}
        right={<Tag>{evidence.length} {t("migration.evidence")}</Tag>}
      />
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <span className="me-1 font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
          {t("migration.evidence.filter")}:
        </span>
        {filters.map((kind) => {
          const count = kind === "all" ? evidence.length : evidence.filter((item) => item.kind === kind).length;
          const active = filter === kind;
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={active}
              onClick={() => onFilterChange(kind)}
              className={`border px-2 py-1 font-mono text-[10px] transition-colors ${
                active
                  ? "border-amber bg-amber/15 text-amber"
                  : "border-line bg-panel2/40 text-mut hover:border-amber/50 hover:text-amber"
              }`}
            >
              {kind === "all" ? t("migration.evidence.all") : t(EVIDENCE_KIND_KEYS[kind])} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="max-h-[520px] space-y-1.5 overflow-auto border border-line bg-panel2/30 p-2">
          {filtered.length === 0 ? (
            <EmptyLine text={evidence.length === 0 ? t("migration.empty") : t("migration.empty")} />
          ) : (
            filtered.map((item, index) => {
              const active = item.id === selectedId;
              return (
                <button
                  key={`${item.id}-${index}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(item.id)}
                  className={`block w-full border px-2.5 py-2 text-start transition-colors ${
                    active
                      ? "border-amber bg-amber/10"
                      : "border-line bg-void/40 hover:border-amber/50"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag className="border-sky/40 bg-sky/5 text-sky">
                      {t(EVIDENCE_KIND_KEYS[item.kind])}
                    </Tag>
                    <span className="font-mono text-[10px] text-dim">{item.source}</span>
                    {item.verification === "unverified" && (
                      <Tag className="border-amber/50 bg-amber/10 text-amber">
                        {t("migration.evidence.unverified")}
                      </Tag>
                    )}
                    {item.verification === "verified" && (
                      <Tag className="border-grass/50 bg-grass/10 text-grass">
                        {t("migration.evidence.verified")}
                      </Tag>
                    )}
                    <span className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-ink">
                      {item.dependency ?? item.metric ?? item.file ?? item.id}
                    </span>
                  </div>
                  <div className="mt-1 line-clamp-2 font-mono text-[10px] leading-relaxed text-mut">
                    {item.note}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="border border-line bg-panel2/40 p-3.5">
          {!selected ? (
            <EmptyLine text={t("migration.evidence.selectHint")} />
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Tag className="border-sky/40 bg-sky/5 text-sky">
                  {t(EVIDENCE_KIND_KEYS[selected.kind])}
                </Tag>
                <span className="break-all font-mono text-[11px] font-semibold text-ink">
                  {selected.id}
                </span>
              </div>
              <KeyValue label={t("migration.evidence.source")}>{selected.source}</KeyValue>
              {selected.verification && (
                <KeyValue label={t("migration.evidence.verification")}>
                  {selected.verification === "unverified" ? (
                    <Tag className="border-amber/50 bg-amber/10 text-amber">
                      {t("migration.evidence.unverified")}
                    </Tag>
                  ) : (
                    <Tag className="border-grass/50 bg-grass/10 text-grass">
                      {t("migration.evidence.verified")}
                    </Tag>
                  )}
                </KeyValue>
              )}
              {selected.verification === "unverified" && (
                <p className="font-mono text-[9.5px] leading-relaxed text-dim">
                  {t("migration.evidence.unverifiedNote")}
                </p>
              )}
              <div>
                <div className="mb-1 font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
                  {t("migration.evidence.note")}
                </div>
                <p className="font-mono text-[11px] leading-relaxed text-ink">
                  {selected.note}
                </p>
              </div>
              {selected.file && (
                <KeyValue label={t("migration.location")}>
                  {selected.file}
                  {typeof selected.line === "number" ? `:${selected.line}` : ""}
                </KeyValue>
              )}
              {selected.dependency && (
                <KeyValue label={t("migration.evidence.kind.dependency")}>
                  {selected.dependency}
                  {selected.version ? `@${selected.version}` : ""}
                </KeyValue>
              )}
              {selected.metric && (
                <KeyValue label={t("migration.evidence.kind.measurement")}>
                  {selected.metric}
                  {typeof selected.value === "number"
                    ? ` = ${formatNumber(selected.value)}${selected.unit ? ` ${selected.unit}` : ""}`
                    : ""}
                </KeyValue>
              )}
              <div className="flex flex-wrap gap-1.5">
                {selected.kind === "measurement" ? (
                  <ProvenanceBadge kind="measured" t={t} />
                ) : (
                  <Tag>{t("migration.evidence")}</Tag>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Final Recommendation                                                    */
/* -------------------------------------------------------------------------- */

export function RecommendationScreen({
  recommendation,
  currentTechnology,
  warnings,
  t,
  onInspectEvidence,
}: {
  recommendation: MigrationRecommendation;
  currentTechnology?: CurrentTechnologyAssessment | null;
  warnings?: MigrationWarning[] | null;
  t: TFn;
  onInspectEvidence?: (id: string) => void;
}) {
  const isInsufficient = recommendation.decision === "INSUFFICIENT_EVIDENCE";
  const mismatchMessages = currentMismatchMessages(currentTechnology, warnings, t);
  return (
    <div>
      <ScreenHeader
        title={t("migration.screen.recommendation")}
        subtitle={t("migration.rec.subtitle")}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <Tag>{t("migration.confidence")}: {recommendation.confidence.toUpperCase()}</Tag>
            <Tag className="border-line2 bg-void/50 text-mut">{t("migration.rec.optional")}</Tag>
          </div>
        }
      />
      {(currentTechnology || mismatchMessages.length > 0) && (
        <div className="mb-3 border border-line bg-panel2/40 p-3.5">
          <CurrentTechnologySummary
            currentTechnology={currentTechnology}
            warnings={warnings}
            t={t}
          />
        </div>
      )}
      <div
        className={`mb-3 border p-4 ${
          isInsufficient
            ? "border-sky/50 bg-sky/5"
            : "border-line bg-panel2/40"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-1 font-mono text-[9.5px] tracking-[0.12em] text-dim uppercase">
              {t("migration.rec.decision")}
            </div>
            <DecisionBadge decision={recommendation.decision} large />
            <h3 className="mt-2 font-display text-[22px] font-bold text-ink">
              {recommendation.title}
            </h3>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <Tag className="border-line2 bg-void/50 text-mut">{t("migration.rec.notBlocker")}</Tag>
            <EvidenceButtons
              evidence={recommendation.evidence}
              t={t}
              onInspect={onInspectEvidence}
              max={4}
            />
          </div>
        </div>
        <p className="mt-2 max-w-4xl font-mono text-[11.5px] leading-relaxed text-mut">
          {recommendation.summary}
        </p>
        {isInsufficient && (
          <div className="mt-3 border border-sky/50 bg-sky/10 px-3 py-2 font-mono text-[11px] leading-relaxed text-sky">
            {t("migration.rec.insufficient")}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Card title={t("migration.rec.why")}>
          <Bullets items={recommendation.rationale} />
        </Card>
        <Card title={t("migration.rec.solved")}>
          <Bullets items={recommendation.problemsSolved} />
        </Card>
        <Card title={t("migration.rec.lost")}>
          <Bullets items={recommendation.potentialLosses} />
        </Card>
        <Card title={t("migration.rec.newEvidence")}>
          <Bullets items={recommendation.evidenceThatCouldChangeDecision} />
        </Card>
        <Card title={t("migration.rec.ifNoMigration")}>
          <p className="font-mono text-[11px] leading-relaxed text-mut">
            {recommendation.ifNoMigration}
          </p>
        </Card>
        <Card title={t("migration.rec.rejected")}>
          {recommendation.alternativesRejected.length === 0 ? (
            <EmptyLine text={t("migration.empty")} />
          ) : (
            <div className="space-y-2">
              {recommendation.alternativesRejected.map((item) => (
                <div key={item.alternative} className="border border-line bg-void/40 px-2.5 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag>{item.alternative}</Tag>
                    <span className="font-mono text-[10.5px] text-mut">
                      {t(ALT_KEYS[item.alternative] ?? "migration.comparison.alternative")}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10.5px] leading-relaxed text-mut">
                    {item.reason}
                  </p>
                  <div className="mt-1.5">
                    <EvidenceButtons
                      evidence={item.evidence}
                      t={t}
                      onInspect={onInspectEvidence}
                      max={2}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 9. Migration Blueprint + benchmark approval                                */
/* -------------------------------------------------------------------------- */

function BenchmarkPanel({
  plan,
  t,
  confirmOpen,
  onOpenConfirm,
  onCancelConfirm,
  confirmChecked,
  onConfirmChange,
  onRun,
  running,
  message,
  error,
  onInspectEvidence,
}: {
  plan: BenchmarkPlan;
  t: TFn;
  confirmOpen: boolean;
  onOpenConfirm: () => void;
  onCancelConfirm: () => void;
  confirmChecked: boolean;
  onConfirmChange: (checked: boolean) => void;
  onRun: () => void;
  running: boolean;
  message: string | null;
  error: string | null;
  onInspectEvidence?: (id: string) => void;
}) {
  return (
    <Card title={t("migration.bench.plan")}>
      <p className="mb-2 font-mono text-[10px] leading-relaxed text-dim">
        {t("migration.bench.subtitle")}
      </p>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Tag>{plan.status}</Tag>
        <Tag>{t("migration.field.approval")}: {plan.approvalStatus}</Tag>
        <Tag className="border-sky/40 bg-sky/5 text-sky">
          {t("migration.field.explicitApproval")}: true
        </Tag>
      </div>
      <p className="font-mono text-[11px] leading-relaxed text-mut">{plan.objective}</p>
      {(plan.comparisonStatus ||
        plan.comparisonLabel ||
        typeof plan.currentMeasured === "number" ||
        typeof plan.targetMeasured === "number") && (
        <div
          data-testid="benchmark-comparison"
          className={`mt-2 border p-2.5 font-mono text-[10px] ${
            plan.comparisonStatus === "comparable" && plan.comparisonValid === true
              ? "border-grass/40 bg-grass/5"
              : "border-amber/40 bg-amber/5"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-dim uppercase">{t("migration.bench.comparisonStatus")}:</span>
            {plan.comparisonStatus && (
              <Tag
                className={
                  plan.comparisonStatus === "comparable"
                    ? "border-grass/50 bg-grass/10 text-grass"
                    : "border-amber/50 bg-amber/10 text-amber"
                }
              >
                {t(BENCH_COMPARISON_KEYS[plan.comparisonStatus])}
              </Tag>
            )}
            {plan.comparisonLabel && (
              <span className="font-semibold text-ink">{plan.comparisonLabel}</span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[9.5px] text-mut">
            {typeof plan.currentMeasured === "number" && (
              <span>
                {t("migration.bench.currentMeasured")}: {plan.currentMeasured}
              </span>
            )}
            {typeof plan.targetMeasured === "number" && (
              <span>
                {t("migration.bench.targetMeasured")}: {plan.targetMeasured}
              </span>
            )}
            {typeof plan.comparisonAvailable === "boolean" && (
              <span>
                {t("migration.bench.comparisonAvailable")}: {String(plan.comparisonAvailable)}
              </span>
            )}
            {typeof plan.comparisonValid === "boolean" && (
              <span>
                {t("migration.bench.comparisonValid")}: {String(plan.comparisonValid)}
              </span>
            )}
            {plan.runnerScope && (
              <span>
                {t("migration.bench.runnerScope")}:{" "}
                {t(BENCH_SCOPE_KEYS[plan.runnerScope] ?? "migration.bench.scope.unknown")}
              </span>
            )}
            {typeof plan.runnerMeasuresConnectedRepository === "boolean" && (
              <span>
                {t("migration.bench.runnerMeasuresRepo")}:{" "}
                {String(plan.runnerMeasuresConnectedRepository)}
              </span>
            )}
          </div>
          {plan.comparisonChecks && (
            <div className="mt-1.5 border-t border-line/70 pt-1.5 text-[9.5px] text-dim">
              <span className="uppercase">{t("migration.bench.checks")}: </span>
              <span>
                {t("migration.bench.check.bothTechnologiesMeasured")}:{" "}
                {String(plan.comparisonChecks.bothTechnologiesMeasured)} ·{" "}
                {t("migration.bench.check.sameWorkload")}: {String(plan.comparisonChecks.sameWorkload)} ·{" "}
                {t("migration.bench.check.sameHardware")}: {String(plan.comparisonChecks.sameHardware)} ·{" "}
                {t("migration.bench.check.sameEnvironment")}: {String(plan.comparisonChecks.sameEnvironment)}
              </span>
            </div>
          )}
          {plan.comparisonStatus !== "comparable" && (
            <p className="mt-1.5 text-[9.5px] leading-relaxed text-amber">
              {t("migration.bench.comparisonNotComparableNote")}
            </p>
          )}
          {plan.runnerMeasuresConnectedRepository === false && (
            <p
              data-testid="benchmark-runner-scope-note"
              className="mt-1.5 border border-amber/40 bg-amber/5 px-2 py-1.5 text-[9.5px] leading-relaxed text-amber"
            >
              {t("migration.bench.runnerDoesNotMeasureRepo")}
            </p>
          )}
        </div>
      )}
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Card title={t("migration.bench.workload")}>
          <span className="font-mono text-[10.5px] text-mut">{plan.workload}</span>
        </Card>
        <Card title={t("migration.bench.hardware")}>
          <span className="font-mono text-[10.5px] text-mut">{plan.hardware}</span>
        </Card>
        <Card title={t("migration.bench.methodology")}>
          <Bullets items={plan.methodology} />
        </Card>
        <Card title={t("migration.bench.safeRunner")}>
          <span className="break-words font-mono text-[10.5px] text-mut">
            {plan.existingSafeRunner}
          </span>
        </Card>
      </div>
      {plan.notes.length > 0 && (
        <div className="mt-2">
          <Bullets items={plan.notes} />
        </div>
      )}
      <div className="mt-2">
        <EvidenceButtons
          evidence={plan.evidence}
          t={t}
          onInspect={onInspectEvidence}
          max={4}
        />
      </div>

      <div className="mt-4 border-t border-line pt-3">
        {!confirmOpen ? (
          <button
            type="button"
            onClick={onOpenConfirm}
            disabled={running}
            className="btn-ops-solid !px-3 !py-2 !text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {running ? t("migration.bench.running") : t("migration.bench.request")}
          </button>
        ) : (
          <div className="border border-amber/50 bg-amber/5 p-3">
            <div className="font-mono text-[11px] font-bold tracking-[0.06em] text-amber uppercase">
              {t("migration.bench.confirmTitle")}
            </div>
            <p className="mt-1.5 font-mono text-[10.5px] leading-relaxed text-mut">
              {t("migration.bench.confirmBody")}
            </p>
            <label className="mt-2 flex cursor-pointer items-start gap-2 font-mono text-[10.5px] text-ink">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(event) => onConfirmChange(event.target.checked)}
                className="mt-0.5 accent-amber"
                data-testid="migration-benchmark-confirm-checkbox"
              />
              <span>{t("migration.bench.confirmCheck")}</span>
            </label>
            {!confirmChecked && (
              <p className="mt-1 font-mono text-[9.5px] text-dim">
                {t("migration.bench.confirmRequired")}
              </p>
            )}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onRun}
                disabled={!confirmChecked || running}
                aria-busy={running}
                className="btn-ops-solid !px-3 !py-2 !text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {running ? t("migration.bench.running") : t("migration.bench.run")}
              </button>
              <button
                type="button"
                onClick={onCancelConfirm}
                disabled={running}
                className="btn-ops !px-3 !py-2 !text-[10px]"
              >
                {t("migration.cancel")}
              </button>
            </div>
          </div>
        )}
        {message && (
          <p role="status" className="mt-2 border border-grass/40 bg-grass/5 px-2.5 py-2 font-mono text-[10.5px] text-grass">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-2 border border-ember/40 bg-ember/10 px-2.5 py-2 font-mono text-[10.5px] text-ember">
            {error}
          </p>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <span className="font-mono text-[10px] tracking-[0.1em] text-dim uppercase">
              {t("migration.bench.measuredResults")}
            </span>
            <ProvenanceBadge kind="measured" t={t} />
          </div>
          {plan.measured.length === 0 ? (
            <EmptyLine text={t("migration.bench.noResults")} />
          ) : (
            <div className="max-h-52 overflow-auto border border-line bg-void/40">
              <table className="w-full border-collapse text-start font-mono text-[10px]">
                <tbody>
                  {plan.measured.map((result) => (
                    <tr key={result.id} className="border-t border-line/70 align-top">
                      <td className="px-2.5 py-2">
                        <div className="text-ink">{result.metric}</div>
                        <div className="text-dim">
                          {formatNumber(result.value)} {result.unit}
                        </div>
                      </td>
                      <td className="px-2.5 py-2 text-mut">
                        <div>{result.technology} · {result.workload}</div>
                        <div className="text-dim">{result.hardware} · {result.environment}</div>
                        <div className="text-dim">{result.measuredAt}</div>
                      </td>
                      <td className="px-2.5 py-2">
                        <EvidenceButtons
                          evidence={result.evidence}
                          t={t}
                          onInspect={onInspectEvidence}
                          max={2}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <span className="font-mono text-[10px] tracking-[0.1em] text-dim uppercase">
              {t("migration.bench.estimates")}
            </span>
            <ProvenanceBadge kind="estimated" t={t} />
          </div>
          {plan.estimates.length === 0 ? (
            <EmptyLine text={t("migration.empty")} />
          ) : (
            <div className="max-h-52 space-y-1.5 overflow-auto">
              {plan.estimates.map((estimate, index) => (
                <div key={`${estimate.metric}-${index}`} className="border border-line bg-void/40 px-2.5 py-2 font-mono text-[10px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-ink">{estimate.metric}</span>
                    <UnknownValue value={estimate.value} unit={estimate.unit} t={t} />
                    <ProvenanceBadge kind="estimated" t={t} />
                  </div>
                  <div className="mt-1 text-mut">{estimate.basis}</div>
                  <div className="text-dim">{estimate.note}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export function BlueprintScreen({
  blueprint,
  benchmarkPlan,
  pocPlan,
  t,
  onInspectEvidence,
  benchmarkConfirmOpen,
  onOpenBenchmarkConfirm,
  onCancelBenchmarkConfirm,
  benchmarkConfirmChecked,
  onBenchmarkConfirmChange,
  onRunBenchmark,
  benchmarkRunning,
  benchmarkMessage,
  benchmarkError,
}: {
  blueprint: MigrationBlueprint;
  benchmarkPlan: BenchmarkPlan | null;
  pocPlan: PocPlan | null;
  t: TFn;
  onInspectEvidence?: (id: string) => void;
  benchmarkConfirmOpen: boolean;
  onOpenBenchmarkConfirm: () => void;
  onCancelBenchmarkConfirm: () => void;
  benchmarkConfirmChecked: boolean;
  onBenchmarkConfirmChange: (checked: boolean) => void;
  onRunBenchmark: () => void;
  benchmarkRunning: boolean;
  benchmarkMessage: string | null;
  benchmarkError: string | null;
}) {
  const plan = benchmarkPlan ?? blueprint.benchmarkPlan;
  const poc = pocPlan ?? blueprint.pocPlan;
  const hasContent =
    blueprint.kind !== "none" ||
    blueprint.summary.trim() !== "" ||
    blueprint.modulesToMigrate.length > 0 ||
    blueprint.optimizationPlan.length > 0;
  if (!hasContent) {
    return <EmptyLine text={t("migration.empty")} />;
  }

  const moduleRows: BlueprintModule[] = blueprint.modulesToMigrate;
  return (
    <div>
      <ScreenHeader
        title={t("migration.screen.blueprint")}
        subtitle={t("migration.blueprint.subtitle")}
        right={<Tag>{blueprint.kind}</Tag>}
      />

      <Card title={t("migration.blueprint.summary")} className="mb-3">
        <p className="font-mono text-[11px] leading-relaxed text-mut">{blueprint.summary}</p>
        <div className="mt-2">
          <EvidenceButtons
            evidence={blueprint.evidence}
            t={t}
            onInspect={onInspectEvidence}
            max={5}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {moduleRows.length > 0 && (
          <Card title={t("migration.blueprint.modules")}>
            <div className="max-h-56 overflow-auto">
              <table className="w-full border-collapse text-start font-mono text-[10.5px]">
                <tbody>
                  {moduleRows
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((mod) => (
                      <tr key={mod.module} className="border-t border-line/70 align-top">
                        <td className="py-1.5 pe-2 text-dim">{mod.order}</td>
                        <td className="py-1.5 pe-2">
                          <div className="break-all text-ink">{mod.module}</div>
                          <div className="text-dim">{mod.reason}</div>
                        </td>
                        <td className="py-1.5 text-end">
                          <Tag>{mod.action}</Tag>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {blueprint.componentsToKeep.length > 0 && (
          <Card title={t("migration.blueprint.keep")}>
            <div className="max-h-56 space-y-1.5 overflow-auto">
              {blueprint.componentsToKeep.map((item) => (
                <div key={item.component} className="border border-line bg-void/40 px-2.5 py-2 font-mono text-[10.5px]">
                  <div className="text-ink">{item.component}</div>
                  <div className="text-mut">{item.reason}</div>
                  <div className="text-dim">{item.strategy}</div>
                  <EvidenceButtons evidence={item.evidence} t={t} onInspect={onInspectEvidence} max={2} />
                </div>
              ))}
            </div>
          </Card>
        )}

        {blueprint.dependencyReplacements.length > 0 && (
          <Card title={t("migration.blueprint.replacements")}>
            <div className="max-h-56 overflow-auto">
              <table className="w-full border-collapse text-start font-mono text-[10.5px]">
                <tbody>
                  {blueprint.dependencyReplacements.map((item) => (
                    <tr key={item.dependency} className="border-t border-line/70 align-top">
                      <td className="py-1.5 pe-2 text-ink">
                        {item.dependency}
                        <div className="text-dim">
                          <UnknownValue value={item.currentVersion} t={t} />
                        </div>
                      </td>
                      <td className="py-1.5 pe-2">
                        <UnknownValue value={item.replacement} t={t} />
                      </td>
                      <td className="py-1.5 text-end">
                        <Tag>{item.action}</Tag>
                        <div className="mt-1 text-[9px] text-dim">
                          {t("migration.field.risk")}: <UnknownValue value={item.risk} t={t} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {blueprint.apiCompatibilityStrategy.length > 0 && (
          <Card title={t("migration.blueprint.api")}>
            <Bullets items={blueprint.apiCompatibilityStrategy} />
          </Card>
        )}

        {blueprint.sequence.length > 0 && (
          <Card title={t("migration.blueprint.sequence")} className="xl:col-span-2">
            <div className="space-y-2">
              {blueprint.sequence
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((step) => (
                  <div key={`${step.order}-${step.title}`} className="border border-line bg-void/40 px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-5 w-5 items-center justify-center border border-amber/50 bg-amber/10 font-mono text-[10px] font-bold text-amber">
                        {step.order}
                      </span>
                      <span className="font-display text-[14px] font-semibold text-ink">{step.title}</span>
                    </div>
                    <p className="mt-1.5 font-mono text-[10.5px] leading-relaxed text-mut">{step.description}</p>
                    {step.modules.length > 0 && (
                      <div className="mt-1.5 font-mono text-[9.5px] text-dim">
                        {t("migration.discovery.modules")}: {step.modules.join(", ")}
                      </div>
                    )}
                    <div className="mt-1.5 grid grid-cols-1 gap-1 font-mono text-[9.5px] text-mut sm:grid-cols-2">
                      <div>
                        <span className="text-dim uppercase">{t("migration.field.verify")}: </span>
                        {step.verification}
                      </div>
                      <div>
                        <span className="text-dim uppercase">{t("migration.field.rollback")}: </span>
                        {step.rollbackPoint}
                      </div>
                    </div>
                    <div className="mt-1.5">
                      <EvidenceButtons evidence={step.evidence} t={t} onInspect={onInspectEvidence} max={2} />
                    </div>
                  </div>
                ))}
            </div>
          </Card>
        )}

        {blueprint.testAndVerification.length > 0 && (
          <Card title={t("migration.blueprint.tests")}>
            <Bullets items={blueprint.testAndVerification} />
          </Card>
        )}

        {blueprint.featureParityChecklist.length > 0 && (
          <Card title={t("migration.blueprint.parity")}>
            <div className="max-h-56 overflow-auto">
              <table className="w-full border-collapse text-start font-mono text-[10px]">
                <tbody>
                  {blueprint.featureParityChecklist.map((item, index) => (
                    <tr key={`${item.feature}-${index}`} className="border-t border-line/70 align-top">
                      <td className="py-1.5 pe-2">
                        <div className="text-ink">{item.feature}</div>
                        <div className="text-dim">{item.currentBehavior} → {item.targetExpectation}</div>
                      </td>
                      <td className="py-1.5 pe-2 text-mut">{item.verification}</td>
                      <td className="py-1.5 text-end">
                        <Tag>{item.status}</Tag>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {blueprint.dataMigration.length > 0 && (
          <Card title={t("migration.blueprint.data")}>
            <div className="max-h-48 space-y-1.5 overflow-auto">
              {blueprint.dataMigration.map((item, index) => (
                <div key={`${item.store}-${index}`} className="border border-line bg-void/40 px-2.5 py-2 font-mono text-[10px]">
                  <div className="text-ink">{item.store}</div>
                  <div className="text-mut">{item.requirement}</div>
                  <div className="text-dim">{item.strategy} · {t("migration.field.rollback")}: {item.rollback}</div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {blueprint.rollbackStrategy.summary && (
          <Card title={t("migration.blueprint.rollback")}>
            <p className="font-mono text-[10.5px] leading-relaxed text-mut">
              {blueprint.rollbackStrategy.summary}
            </p>
            {blueprint.rollbackStrategy.steps.length > 0 && (
              <div className="mt-2">
                <Bullets items={blueprint.rollbackStrategy.steps} />
              </div>
            )}
            {blueprint.rollbackStrategy.triggers.length > 0 && (
              <div className="mt-2 font-mono text-[9.5px] text-dim">
                {t("migration.field.triggers")}: {blueprint.rollbackStrategy.triggers.join(" · ")}
              </div>
            )}
          </Card>
        )}

        {blueprint.risksAndBlockers.length > 0 && (
          <Card title={t("migration.blueprint.risks")}>
            <Bullets items={blueprint.risksAndBlockers} />
          </Card>
        )}

        {blueprint.optimizationPlan.length > 0 && (
          <Card title={t("migration.blueprint.optimization")} className="xl:col-span-2">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {blueprint.optimizationPlan.map((item) => (
                <div key={item.id} className="border border-line bg-void/40 p-3 font-mono text-[10px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag className={SEVERITY_STYLE[item.priority] ?? ""}>{item.priority}</Tag>
                    <Tag>{item.category}</Tag>
                    <span className="font-mono text-[11px] font-semibold text-ink">{item.title}</span>
                  </div>
                  <div className="mt-1.5 space-y-1 text-mut">
                    <div><span className="text-dim">{t("migration.field.problem")}: </span>{item.problem}</div>
                    <div><span className="text-dim">{t("migration.field.action")}: </span>{item.action}</div>
                    <div><span className="text-dim">{t("migration.field.expected")}: </span>{item.expectedOutcome}</div>
                    <div><span className="text-dim">{t("migration.field.verify")}: </span>{item.verification}</div>
                  </div>
                  {item.files.length > 0 && (
                    <div className="mt-1 text-[9.5px] text-dim">{item.files.join(", ")}</div>
                  )}
                  <div className="mt-1.5">
                    <EvidenceButtons evidence={item.evidence} t={t} onInspect={onInspectEvidence} max={2} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      {poc && (
        <div className="mt-3">
          <Card title={t("migration.poc.title")}>
            <div className="flex flex-wrap items-center gap-2">
              <Tag className="border-sky/40 bg-sky/5 text-sky">
                {t("migration.field.requiresApproval")}: true
              </Tag>
              <Tag>{t("migration.poc.timebox")}: {poc.timebox}</Tag>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <div className="mb-1 font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
                  {t("migration.poc.objective")}
                </div>
                <p className="font-mono text-[10.5px] leading-relaxed text-mut">{poc.objective}</p>
                <div className="mt-2 font-mono text-[10px] text-mut">
                  <span className="text-dim">{t("migration.field.scope")}: </span>{poc.scope.join(" · ")}
                </div>
                <div className="mt-1 font-mono text-[10px] text-dim">
                  {t("migration.field.nonGoals")}: {poc.nonGoals.join(" · ")}
                </div>
                <div className="mt-1 font-mono text-[10px] text-dim">
                  {t("migration.field.environment")}: {poc.environment}
                </div>
              </div>
              <div>
                <div className="mb-1 font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
                  {t("migration.poc.steps")}
                </div>
                <Bullets items={poc.steps} />
                <div className="mt-2 mb-1 font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
                  {t("migration.poc.success")}
                </div>
                <Bullets items={poc.successCriteria} />
                {poc.exitCriteria.length > 0 && (
                  <div className="mt-1 font-mono text-[9.5px] text-dim">
                    {t("migration.field.exit")}: {poc.exitCriteria.join(" · ")}
                  </div>
                )}
              </div>
            </div>
            <div className="mt-2">
              <EvidenceButtons evidence={poc.evidence} t={t} onInspect={onInspectEvidence} max={3} />
            </div>
          </Card>
        </div>
      )}

      <div className="mt-3">
        {plan ? (
          <BenchmarkPanel
            plan={plan}
            t={t}
            confirmOpen={benchmarkConfirmOpen}
            onOpenConfirm={onOpenBenchmarkConfirm}
            onCancelConfirm={onCancelBenchmarkConfirm}
            confirmChecked={benchmarkConfirmChecked}
            onConfirmChange={onBenchmarkConfirmChange}
            onRun={onRunBenchmark}
            running={benchmarkRunning}
            message={benchmarkMessage}
            error={benchmarkError}
            onInspectEvidence={onInspectEvidence}
          />
        ) : (
          <Card title={t("migration.bench.title")}>
            <EmptyLine text={t("migration.bench.noPlan")} />
          </Card>
        )}
      </div>
    </div>
  );
}


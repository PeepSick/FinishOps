import { redactSecrets } from "../git-safety";
import { redactDeep as redactValue } from "./redact";
import type { MigrationExportFormat, MigrationResponse } from "./types";

/** Repository text cannot inject new lines/headings or raw HTML into the report. */
function inertMarkdown<T>(value: T): T {
  if (typeof value === "string") return value.replace(/[\r\n]+/g, " ").replace(/</g, "&lt;") as T;
  if (Array.isArray(value)) return value.map((item) => inertMarkdown(item)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, inertMarkdown(item)])) as T;
  }
  return value;
}

export function exportMigrationJson(result: MigrationResponse): string {
  return JSON.stringify(redactValue(result), null, 2);
}

function mdCell(value: unknown): string {
  return String(value ?? "UNKNOWN").replace(/\|/g, "\\|").replace(/\r?\n/g, " ").slice(0, 220);
}

function evidenceRef(e: { id: string; kind: string; file?: string; line?: number; dependency?: string; note: string }): string {
  const where = e.file ? `${e.file}${e.line ? `:${e.line}` : ""}` : e.dependency ? `dependency:${e.dependency}` : "-";
  return `${e.id} (${e.kind}) ${where} — ${e.note}`;
}

export function exportMigrationMarkdown(result: MigrationResponse): string {
  const safe = inertMarkdown(redactValue(result));
  const lines: string[] = [];
  lines.push("# FinishOps Migration Advisor Report");
  lines.push("");
  lines.push(`Generated: ${safe.generatedAt}`);
  lines.push(`Repository: ${safe.repository.root}`);
  lines.push(`Target: ${safe.request.targetTechnology ?? "UNKNOWN (no target selected)"}`);
  if (safe.currentTechnology) {
    const current = safe.currentTechnology;
    lines.push(`Current technology: ${current.effective ?? "UNKNOWN"} (source: ${current.source}; verification: ${current.verification}; declared: ${current.declared ?? "none"}; detected: ${current.detected ?? "none"}; conflict: ${current.conflict ? "yes" : "no"})`);
  }
  for (const warning of safe.warnings ?? []) {
    lines.push(`Warning [${warning.code}]: ${warning.message}`);
  }
  lines.push(`Decision: **${safe.recommendation.decision}** — ${safe.recommendation.title}`);
  lines.push("");
  lines.push(`> ${safe.recommendation.summary}`);
  lines.push("");
  lines.push("## Scores");
  lines.push("");
  lines.push("| Score | Value |");
  lines.push("| --- | --- |");
  lines.push(`| Migration necessity | ${safe.scores.migrationNecessity} |`);
  lines.push(`| Target suitability | ${safe.scores.targetSuitability} |`);
  lines.push(`| Expected benefits | ${safe.scores.expectedBenefits} |`);
  lines.push(`| Migration complexity | ${safe.scores.migrationComplexity} |`);
  lines.push(`| Regression risk | ${safe.scores.regressionRisk} |`);
  lines.push(`| Repository discovery coverage | ${safe.scores.discoveryCoverage ?? "UNKNOWN"}% |`);
  lines.push(`| Decision evidence coverage (confidence basis) | ${safe.scores.decisionEvidenceCoverage ?? safe.scores.evidenceCoverage}% |`);
  lines.push(`| Confidence | ${safe.scores.confidence} |`);
  lines.push(`| Blocking dependencies | ${safe.scores.blockingDependencies.length} |`);
  lines.push(`| Estimated affected components | ${safe.scores.estimatedAffectedComponents.count} |`);
  lines.push("");
  lines.push("## Recommendation");
  lines.push("");
  lines.push("### Why this decision");
  for (const reason of safe.recommendation.rationale) lines.push(`- ${reason}`);
  lines.push("");
  lines.push("### Why other alternatives were rejected");
  for (const rejected of safe.recommendation.alternativesRejected) {
    lines.push(`- **${rejected.alternative}**: ${rejected.reason}`);
  }
  lines.push("");
  lines.push("### Problems this addresses");
  for (const item of safe.recommendation.problemsSolved) lines.push(`- ${item}`);
  lines.push("");
  lines.push("### Potential losses / compatibility risks");
  for (const item of safe.recommendation.potentialLosses) lines.push(`- ${item}`);
  lines.push("");
  lines.push(`**If no migration is done:** ${safe.recommendation.ifNoMigration}`);
  lines.push("");
  lines.push("### Evidence that could change this decision");
  for (const item of safe.recommendation.evidenceThatCouldChangeDecision) lines.push(`- ${item}`);
  lines.push("");
  lines.push("## Technology Discovery");
  lines.push("");
  lines.push(`Primary language: ${safe.repository.primaryLanguage}`);
  lines.push("");
  lines.push("| Technology | Category | Version | Evidence |");
  lines.push("| --- | --- | --- | --- |");
  for (const tech of safe.repository.technologies) {
    lines.push(`| ${mdCell(tech.name)} | ${tech.category} | ${mdCell(tech.version)} | ${mdCell(tech.evidence.map((e) => e.id).join(", "))} |`);
  }
  lines.push("");
  lines.push(`Files: ${safe.repository.fileCount}; modules: ${safe.repository.modules.length}; dependencies: ${safe.repository.dependencies.length}; tests: ${safe.repository.tests.totalTestFiles}; existing measurements: ${safe.repository.existingPerformance.length}.`);
  lines.push("");
  lines.push("## Migration Comparison (5 alternatives x 14 criteria)");
  lines.push("");
  lines.push("Higher criterion score is more favorable. All 14 criteria sum to 100 points; UNKNOWN criteria contribute 0, so weightedScore is coverage-penalised. rawWeightedScore is the trust-adjusted average over known criteria only; evidenceCoverage is the known weight share, and alternatives below 50% coverage cannot win. How unverified evidence is weighted is documented in docs/migration-advisor.md.");
  lines.push("");
  lines.push("| Alternative | Weighted score (selection) | Raw score | Evidence coverage | Confidence | Eliminated | Reason |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- |");
  for (const alt of safe.comparison.alternatives) {
    lines.push(`| ${alt.id} | ${alt.weightedScore} | ${alt.rawWeightedScore ?? "UNKNOWN"} | ${alt.evidenceCoverage ?? "UNKNOWN"}% | ${alt.confidence} | ${alt.eliminated ? "yes" : "no"} | ${mdCell(alt.eliminationReason ?? "-")} |`);
  }
  lines.push("");
  lines.push("### Criteria by alternative");
  lines.push("");
  lines.push("| Criterion | Weight | " + safe.comparison.alternatives.map((a) => a.id).join(" | ") + " |");
  lines.push("| --- | --- | " + safe.comparison.alternatives.map(() => "---").join(" | ") + " |");
  for (const criterion of safe.comparison.criteria) {
    const row = safe.comparison.alternatives.map((alt) => {
      const assessment = alt.criteria.find((c) => c.criterion === criterion.id);
      return assessment ? `${assessment.score}` : "UNKNOWN";
    });
    lines.push(`| ${criterion.id} | ${criterion.weight} | ${row.join(" | ")} |`);
  }
  lines.push("");
  lines.push("## Compatibility Matrix & Dependency Blockers");
  lines.push("");
  lines.push("| Component | Category | Current | Target | Status | Blocking | Detail |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- |");
  for (const row of safe.compatibilityMatrix) {
    lines.push(`| ${mdCell(row.component)} | ${row.category} | ${mdCell(row.current)} | ${mdCell(row.target)} | ${row.status} | ${row.blocking ? "yes" : "no"} | ${mdCell(row.detail)} |`);
  }
  lines.push("");
  if (safe.dependencyBlockers.length === 0) lines.push("No blocking dependency was identified from the source-backed table.");
  for (const blocker of safe.dependencyBlockers) {
    lines.push(`- **${blocker.dependency}** (${blocker.severity}) at ${blocker.file}${blocker.line ? `:${blocker.line}` : ""}: ${blocker.reason} Target equivalent: ${blocker.targetEquivalent}`);
  }
  lines.push("");
  lines.push("## Cost & Risk Analysis");
  lines.push("");
  lines.push(`- Migration effort: ${safe.costRisk.migrationEffort.level} — ${safe.costRisk.migrationEffort.rationale}`);
  lines.push(`- Regression risk: ${safe.costRisk.regressionRisk.level} — ${safe.costRisk.regressionRisk.rationale}`);
  lines.push(`- Operational cost: ${safe.costRisk.operationalCost.level} — ${safe.costRisk.operationalCost.rationale}`);
  lines.push(`- Long-term maintenance: ${safe.costRisk.longTermMaintenanceCost.level} — ${safe.costRisk.longTermMaintenanceCost.rationale}`);
  lines.push(`- User-visible benefits: ${safe.costRisk.userVisibleBenefits.level} — ${safe.costRisk.userVisibleBenefits.rationale}`);
  lines.push("");
  lines.push("## Blueprint");
  lines.push("");
  lines.push(`Kind: ${safe.blueprint.kind} — ${safe.blueprint.summary}`);
  lines.push("");
  if (safe.blueprint.modulesToMigrate.length > 0) {
    lines.push("### Modules to migrate");
    for (const mod of safe.blueprint.modulesToMigrate) lines.push(`${mod.order}. **${mod.module}** (${mod.action}) — ${mod.reason}`);
    lines.push("");
  }
  if (safe.blueprint.componentsToKeep.length > 0) {
    lines.push("### Components to keep");
    for (const kept of safe.blueprint.componentsToKeep) lines.push(`- **${kept.component}** — ${kept.reason} Strategy: ${kept.strategy}`);
    lines.push("");
  }
  if (safe.blueprint.dependencyReplacements.length > 0) {
    lines.push("### Dependency replacements");
    for (const dep of safe.blueprint.dependencyReplacements) {
      lines.push(`- ${dep.dependency}@${dep.currentVersion} → ${dep.replacement} [${dep.action}, risk ${dep.risk}]: ${dep.notes.join(" ")}`);
    }
    lines.push("");
  }
  lines.push("### API compatibility strategy");
  for (const item of safe.blueprint.apiCompatibilityStrategy) lines.push(`- ${item}`);
  lines.push("");
  lines.push("### Sequence");
  for (const step of safe.blueprint.sequence) {
    lines.push(`${step.order}. **${step.title}** — ${step.description} Verification: ${step.verification} Rollback: ${step.rollbackPoint}`);
  }
  lines.push("");
  lines.push("### Test & verification requirements");
  for (const item of safe.blueprint.testAndVerification) lines.push(`- ${item}`);
  lines.push("");
  lines.push("### Feature parity checklist");
  for (const item of safe.blueprint.featureParityChecklist) {
    lines.push(`- [${item.status}] **${item.feature}** — current: ${item.currentBehavior}; target: ${item.targetExpectation}; verify: ${item.verification}`);
  }
  lines.push("");
  if (safe.blueprint.dataMigration.length > 0) {
    lines.push("### Data migration requirements");
    for (const req of safe.blueprint.dataMigration) {
      lines.push(`- **${req.store}** — ${req.requirement} Strategy: ${req.strategy} Rollback: ${req.rollback}`);
    }
    lines.push("");
  }
  lines.push("### Rollback strategy");
  lines.push(`${safe.blueprint.rollbackStrategy.summary}`);
  for (const step of safe.blueprint.rollbackStrategy.steps) lines.push(`- ${step}`);
  lines.push(`Triggers: ${safe.blueprint.rollbackStrategy.triggers.join("; ")}`);
  lines.push(`Data rollback: ${safe.blueprint.rollbackStrategy.dataRollback}`);
  lines.push("");
  lines.push("### Risks & blockers");
  for (const item of safe.blueprint.risksAndBlockers) lines.push(`- ${item}`);
  lines.push("");
  if (safe.blueprint.optimizationPlan.length > 0) {
    lines.push("### Optimization plan");
    for (const item of safe.blueprint.optimizationPlan) {
      lines.push(`- **[${item.priority}/${item.category}] ${item.title}** — ${item.problem} Action: ${item.action} Verification: ${item.verification}`);
    }
    lines.push("");
  }
  lines.push("## Benchmark & PoC");
  lines.push("");
  if (safe.benchmarkPlan) {
    lines.push(`Benchmark status: ${safe.benchmarkPlan.status}; approval: ${safe.benchmarkPlan.approvalStatus}; explicit approval required: yes`);
    lines.push(`Comparison: ${safe.benchmarkPlan.comparisonStatus ?? "UNKNOWN"} — ${safe.benchmarkPlan.comparisonLabel ?? "comparison invalid or unavailable"}`);
    lines.push(`Comparison valid: ${safe.benchmarkPlan.comparisonValid === true ? "yes" : "no"}; current measurements: ${safe.benchmarkPlan.currentMeasured ?? 0}; target measurements: ${safe.benchmarkPlan.targetMeasured ?? 0}; runner scope: ${safe.benchmarkPlan.runnerScope ?? "UNKNOWN"}; runner measures connected repository: ${safe.benchmarkPlan.runnerMeasuresConnectedRepository === true ? "yes" : "no"}`);
    lines.push(`Objective: ${safe.benchmarkPlan.objective}`);
    lines.push(`Methodology: ${safe.benchmarkPlan.methodology.join(" ")}`);
    lines.push(`Measured results (recorded values only; current-vs-target comparison requires matching workload, hardware and environment): ${safe.benchmarkPlan.measured.length}`);
    for (const measured of safe.benchmarkPlan.measured) {
      lines.push(`- ${measured.metric}: ${measured.value} ${measured.unit} (${measured.technology}, ${measured.source}; workload: ${mdCell(measured.workload)}; hardware: ${mdCell(measured.hardware)}; environment: ${mdCell(measured.environment)})`);
    }
    lines.push("Estimates (explicitly not measurements; UNKNOWN unless measured):");
    for (const est of safe.benchmarkPlan.estimates) {
      lines.push(`- ${est.metric}: ${est.value} ${est.unit} — ${est.note}`);
    }
  } else {
    lines.push("Benchmark plan: none (not requested or insufficient evidence). No benchmark was run.");
  }
  if (safe.pocPlan) {
    lines.push("");
    lines.push("### PoC plan");
    lines.push(`Objective: ${safe.pocPlan.objective}`);
    for (const step of safe.pocPlan.steps) lines.push(`- ${step}`);
    lines.push(`Success criteria: ${safe.pocPlan.successCriteria.join("; ")}`);
    lines.push(`Exit criteria: ${safe.pocPlan.exitCriteria.join("; ")}`);
  }
  lines.push("");
  lines.push("## Evidence Inspector");
  lines.push("");
  lines.push("| ID | Kind | Source | Verification | File / Dependency | Line | Measurement | Note |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const e of safe.evidence) {
    const measurement = e.metric ? `${e.metric}=${e.value ?? "UNKNOWN"} ${e.unit ?? ""}` : "-";
    lines.push(`| ${e.id} | ${e.kind} | ${e.source} | ${e.verification ?? "unverified"} | ${mdCell(e.file ?? e.dependency ?? "-")} | ${e.line ?? "-"} | ${mdCell(measurement)} | ${mdCell(e.note)} |`);
  }
  lines.push("");
  lines.push("## Limitations");
  for (const limitation of safe.limitations) lines.push(`- ${limitation}`);
  lines.push("");
  lines.push("## Safety");
  lines.push(`- Read-only: ${safe.safety.readOnly}; files modified: ${safe.safety.filesModified}; dependency installation: ${safe.safety.dependencyInstallation}`);
  lines.push(`- External code transfer: ${safe.safety.externalCodeTransfer}; benchmark executed: ${safe.safety.benchmarkExecuted}`);
  lines.push(`- Repository instructions treated as untrusted data: ${safe.safety.repositoryInstructionsTreatedAsUntrusted}; secrets redacted: ${safe.safety.secretsRedacted}`);
  lines.push(`- Release blocker: ${safe.safety.releaseBlocker} (Migration Advisor is optional)`);
  lines.push("");
  lines.push("---");
  lines.push("Generated by FinishOps Migration Advisor. Measured values and estimates are shown separately; UNKNOWN values are not guessed.");
  lines.push("");
  return lines.join("\n");
}

export function exportMigration(result: MigrationResponse, format: MigrationExportFormat): string {
  if (format === "json") return exportMigrationJson(result);
  if (format === "markdown") return exportMigrationMarkdown(result);
  return redactSecrets(JSON.stringify(result));
}

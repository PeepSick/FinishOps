"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/dictionary";
import {
  type DiscoveryResponse,
  type EvidenceKind,
  type MigrationExportFormat,
  type MigrationRequest,
  type MigrationResponse,
} from "@/lib/migration/types";
import {
  downloadExportFile,
  exportMigrationReport,
  fetchMigrationDiscovery,
  fetchMigrationJob,
  formatDateTime,
  requestBenchmarkApproval,
  requestFromNormalized,
  runMigrationAnalysis,
} from "./api";
import { EmptyLine, ProvenanceBadge } from "./evidence";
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
} from "./screens";

type ScreenId =
  | "discovery"
  | "target"
  | "comparison"
  | "compatibility"
  | "blockers"
  | "cost"
  | "evidence"
  | "recommendation"
  | "blueprint";

const TABS: { id: ScreenId; key: MessageKey; index: string }[] = [
  { id: "discovery", key: "migration.screen.discovery", index: "01" },
  { id: "target", key: "migration.screen.target", index: "02" },
  { id: "comparison", key: "migration.screen.comparison", index: "03" },
  { id: "compatibility", key: "migration.screen.compatibility", index: "04" },
  { id: "blockers", key: "migration.screen.blockers", index: "05" },
  { id: "cost", key: "migration.screen.cost", index: "06" },
  { id: "evidence", key: "migration.screen.evidence", index: "07" },
  { id: "recommendation", key: "migration.screen.recommendation", index: "08" },
  { id: "blueprint", key: "migration.screen.blueprint", index: "09" },
];

/**
 * Remount key for the Migration Advisor panel. Changes whenever the active
 * project (connected root, scanned root or project id) changes, so stale
 * discovery/analysis from the previous project and 409 connect errors are
 * discarded and the panel reloads against the new project.
 */
export function migrationPanelKey(
  projectRoot: string | null,
  scanRoot: string | null | undefined,
  projectId: number | null | undefined,
): string {
  return [projectRoot ?? "", scanRoot ?? "", projectId ?? ""].join("::");
}

function emptyRequest(targetTechnology: string, currentTechnology: string): MigrationRequest {
  return {
    targetTechnology: targetTechnology.trim() ? targetTechnology.trim() : null,
    currentTechnology: currentTechnology.trim() || null,
    analysisDepth: "standard",
    includeBenchmarkPlan: true,
    includePocPlan: true,
    approveBenchmarkRun: false,
    preservePublicApi: true,
  };
}

export function MigrationAdvisorPanel() {
  const { t, intl } = useI18n();
  const [screen, setScreen] = useState<ScreenId>("discovery");
  const [discovery, setDiscovery] = useState<DiscoveryResponse | null>(null);
  const [analysis, setAnalysis] = useState<MigrationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentTech, setCurrentTech] = useState("");
  const [targetTech, setTargetTech] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState<MigrationExportFormat | null>(null);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(null);
  const [evidenceFilter, setEvidenceFilter] = useState<EvidenceKind | "all">("all");
  const [benchmarkConfirmOpen, setBenchmarkConfirmOpen] = useState(false);
  const [benchmarkConfirmChecked, setBenchmarkConfirmChecked] = useState(false);
  const [benchmarkRunning, setBenchmarkRunning] = useState(false);
  const [benchmarkMessage, setBenchmarkMessage] = useState<string | null>(null);
  const [benchmarkError, setBenchmarkError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const benchmarkRunRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadDiscovery = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const result = await fetchMigrationDiscovery();
    if (!mountedRef.current) return;
    if (result.ok) {
      setDiscovery(result.data);
    } else {
      setLoadError(result.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // Do not trigger synchronous setState during the initial load effect; start after paint.
    const timer = window.setTimeout(() => void loadDiscovery(), 0);
    return () => window.clearTimeout(timer);
  }, [loadDiscovery]);

  async function analyze(
    request: MigrationRequest,
    nextScreen?: ScreenId,
  ): Promise<void> {
    if (analyzing) return;
    setAnalyzing(true);
    setFormError(null);
    setActionError(null);
    setStatusMessage(null);
    const result = await runMigrationAnalysis(request);
    if (!mountedRef.current) return;
    if (result.ok) {
      setAnalysis(result.data);
      setDiscovery((prev) =>
        prev
          ? {
              ...prev,
              generatedAt: result.data.generatedAt,
              repository: result.data.repository,
              safety: result.data.safety,
            }
          : {
              generatedAt: result.data.generatedAt,
              repository: result.data.repository,
              safety: result.data.safety,
            },
      );
      setCurrentTech(result.data.request.currentTechnology ?? "");
      setTargetTech(result.data.request.targetTechnology ?? "");
      setSelectedEvidenceId(null);
      setEvidenceFilter("all");
      setBenchmarkConfirmOpen(false);
      setBenchmarkConfirmChecked(false);
      setBenchmarkMessage(null);
      setBenchmarkError(null);
      setStatusMessage(t("migration.analyzeDone"));
      if (nextScreen) setScreen(nextScreen);
    } else {
      setFormError(result.error);
      setActionError(result.error);
    }
    setAnalyzing(false);
  }

  function handleAnalyzeFromForm(): void {
    void analyze(emptyRequest(targetTech, currentTech), "recommendation");
  }

  async function refresh(): Promise<void> {
    setActionError(null);
    setStatusMessage(null);
    if (analysis) {
      const request = requestFromNormalized(analysis.request);
      setAnalyzing(true);
      setFormError(null);
      const result = await runMigrationAnalysis(request);
      if (!mountedRef.current) return;
      if (result.ok) {
        setAnalysis(result.data);
        setStatusMessage(t("migration.analyzeDone"));
        setBenchmarkMessage(null);
        setBenchmarkError(null);
      } else {
        setActionError(result.error);
      }
      setAnalyzing(false);
    } else {
      await loadDiscovery();
    }
  }

  function inspectEvidence(id: string): void {
    setSelectedEvidenceId(id);
    setEvidenceFilter("all");
    setScreen("evidence");
  }

  async function handleExport(format: MigrationExportFormat): Promise<void> {
    if (!analysis || exporting) return;
    setExporting(format);
    setActionError(null);
    setStatusMessage(null);
    const request = requestFromNormalized(analysis.request);
    const result = await exportMigrationReport(format, request);
    if (!mountedRef.current) return;
    if (result.ok) {
      downloadExportFile(result.data.filename, result.data.content, result.data.contentType);
      setStatusMessage(t("migration.exportDone", { file: result.data.filename }));
    } else {
      setActionError(result.error || t("migration.exportError"));
    }
    setExporting(null);
  }

  function openBenchmarkConfirm(): void {
    setBenchmarkMessage(null);
    setBenchmarkError(null);
    setBenchmarkConfirmChecked(false);
    setBenchmarkConfirmOpen(true);
  }

  function cancelBenchmarkConfirm(): void {
    if (benchmarkRunning) return;
    setBenchmarkConfirmOpen(false);
    setBenchmarkConfirmChecked(false);
    setBenchmarkError(null);
  }

  async function runBenchmark(): Promise<void> {
    if (!benchmarkConfirmChecked || benchmarkRunning || !analysis) return;
    const runId = ++benchmarkRunRef.current;
    setBenchmarkRunning(true);
    setBenchmarkError(null);
    setBenchmarkMessage(null);
    const target = analysis.request.targetTechnology ?? null;
    const approval = await requestBenchmarkApproval(true, target);
    if (!mountedRef.current || runId !== benchmarkRunRef.current) return;
    if (!approval.ok) {
      setBenchmarkError(approval.error);
      setBenchmarkRunning(false);
      return;
    }
    setBenchmarkConfirmOpen(false);
    setBenchmarkConfirmChecked(false);
    const jobId = approval.data.jobId;
    if (!jobId) {
      setBenchmarkMessage(approval.data.message || t("migration.bench.jobDone"));
      setBenchmarkRunning(false);
      return;
    }
    setBenchmarkMessage(t("migration.bench.jobQueued", { id: jobId }));
    let failures = 0;
    let finished = false;
    for (let pollAttempt = 0; pollAttempt < 120 && !finished; pollAttempt += 1) {
      // Poll the real benchmark job through GET /api/jobs/:id until it completes.
      await new Promise((resolve) => setTimeout(resolve, 1000));
      if (!mountedRef.current || runId !== benchmarkRunRef.current) return;
      const job = await fetchMigrationJob(jobId);
      if (!job.ok) {
        failures += 1;
        if (failures >= 3) {
          setBenchmarkError(job.error);
          finished = true;
        }
        continue;
      }
      failures = 0;
      if (job.data.status === "completed") {
        setBenchmarkMessage(t("migration.bench.jobDone"));
        const refreshed = await runMigrationAnalysis(
          requestFromNormalized(analysis.request),
        );
        if (mountedRef.current && refreshed.ok) {
          setAnalysis(refreshed.data);
        }
        finished = true;
      } else if (job.data.status === "failed") {
        setBenchmarkError(job.data.error || t("migration.bench.jobFailed"));
        finished = true;
      }
    }
    if (!mountedRef.current || runId !== benchmarkRunRef.current) return;
    setBenchmarkRunning(false);
  }

  const benchmarkPlan = analysis
    ? (analysis.benchmarkPlan ?? analysis.blueprint.benchmarkPlan)
    : null;
  const pocPlan = analysis ? (analysis.pocPlan ?? analysis.blueprint.pocPlan) : null;

  if (loading && !discovery) {
    return (
      <div className="px-5 py-10 text-center font-mono text-[11px] text-mut">
        {t("migration.loading")}
      </div>
    );
  }

  if (!discovery && loadError) {
    return (
      <div className="px-5 py-6">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border border-ember/40 bg-ember/10 px-3 py-2.5"
        >
          <span className="font-mono text-[11px] text-ember">
            {t("migration.loadError")} {loadError}
          </span>
          <button
            type="button"
            onClick={() => void loadDiscovery()}
            disabled={loading}
            className="btn-ops !px-3 !py-1.5 !text-[10px]"
          >
            {loading ? t("migration.loading") : t("migration.retry")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* module header: tagline, safety, refresh and exports */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <div className="font-display text-[16px] font-semibold text-ink">
            {t("migration.tagline")}
          </div>
          <div className="mt-1 font-mono text-[10px] leading-relaxed text-dim">
            {t("migration.readOnly")}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {analysis && (
            <span className="me-1 font-mono text-[9.5px] text-dim">
              {t("migration.latest")}: {formatDateTime(analysis.generatedAt, intl)}
            </span>
          )}
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={analyzing || loading}
            aria-busy={analyzing || loading}
            className="btn-ops !px-2.5 !py-1.5 !text-[10px]"
          >
            {analyzing || loading ? t("migration.analyzing") : t("migration.refresh")}
          </button>
          <button
            type="button"
            onClick={() => void handleExport("markdown")}
            disabled={!analysis || exporting !== null}
            aria-busy={exporting === "markdown"}
            title={!analysis ? t("migration.noAnalysis") : undefined}
            className="btn-ops !px-2.5 !py-1.5 !text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {exporting === "markdown" ? t("migration.exporting") : t("migration.exportMd")}
          </button>
          <button
            type="button"
            onClick={() => void handleExport("json")}
            disabled={!analysis || exporting !== null}
            aria-busy={exporting === "json"}
            title={!analysis ? t("migration.noAnalysis") : undefined}
            className="btn-ops !px-2.5 !py-1.5 !text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {exporting === "json" ? t("migration.exporting") : t("migration.exportJson")}
          </button>
        </div>
      </div>

      {/* provenance legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-line bg-void/30 px-5 py-2 font-mono text-[9.5px] text-dim">
        <span className="inline-flex items-center gap-1.5">
          <ProvenanceBadge kind="measured" t={t} />
          <span>{t("migration.legendMeasured")}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ProvenanceBadge kind="estimated" t={t} />
          <span>{t("migration.legendEstimated")}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ProvenanceBadge kind="unknown" t={t} />
          <span>{t("migration.legendUnknown")}</span>
        </span>
      </div>

      {/* screen tabs */}
      <nav
        aria-label={t("migration.tabsAria")}
        className="flex flex-wrap gap-1 border-b border-line bg-void/30 px-5 py-2"
      >
        {TABS.map((tab) => {
          const active = screen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setScreen(tab.id)}
              className={`flex shrink-0 items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] transition-colors ${
                active
                  ? "border-amber bg-amber/10 text-amber"
                  : "border-line bg-panel2/40 text-mut hover:border-amber/50 hover:text-amber"
              }`}
            >
              <span className={active ? "text-amber" : "text-dim"}>{tab.index}</span>
              <span>{t(tab.key)}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-5">
        {actionError && (
          <div
            role="alert"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 border border-ember/40 bg-ember/10 px-3 py-2"
          >
            <span className="font-mono text-[10.5px] text-ember">
              {t("migration.actionError")} {actionError}
            </span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="font-mono text-[10px] text-ember/80 underline"
            >
              {t("migration.close")}
            </button>
          </div>
        )}
        {statusMessage && (
          <div
            role="status"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 border border-grass/40 bg-grass/5 px-3 py-2"
          >
            <span className="font-mono text-[10.5px] text-grass">{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="font-mono text-[10px] text-grass/80 underline"
            >
              {t("migration.close")}
            </button>
          </div>
        )}
        {loadError && discovery && (
          <div
            role="alert"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 border border-amber/40 bg-amber/10 px-3 py-2"
          >
            <span className="font-mono text-[10.5px] text-amber">
              {t("migration.loadError")} {loadError}
            </span>
            <button
              type="button"
              onClick={() => void loadDiscovery()}
              className="btn-ops !px-2.5 !py-1 !text-[10px]"
            >
              {t("migration.retry")}
            </button>
          </div>
        )}

        {screen === "discovery" && (
          <div>
            {discovery ? (
              <DiscoveryScreen
                repository={discovery.repository}
                t={t}
                intl={intl}
                onInspectEvidence={inspectEvidence}
                onGoTarget={() => setScreen("target")}
              />
            ) : (
              <EmptyLine text={t("migration.empty")} />
            )}
          </div>
        )}

        {screen === "target" && (
          <TargetScreen
            currentTech={currentTech}
            targetTech={targetTech}
            onCurrentChange={(value) => {
              setCurrentTech(value);
              setFormError(null);
            }}
            onTargetChange={(value) => setTargetTech(value)}
            onAnalyze={handleAnalyzeFromForm}
            busy={analyzing}
            formError={formError}
            discovery={discovery}
            analysis={analysis}
            t={t}
            intl={intl}
          />
        )}

        {screen !== "discovery" &&
          screen !== "target" &&
          !analysis && (
            <div className="space-y-3">
              <EmptyLine text={t("migration.noAnalysis")} />
              <p className="text-center font-mono text-[11px] leading-relaxed text-mut">
                {t("migration.noAnalysisBody")}
              </p>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setScreen("target")}
                  className="btn-ops-solid !px-3 !py-2 !text-[10px]"
                >
                  {t("migration.goTarget")}
                </button>
              </div>
            </div>
          )}

        {analysis && screen === "comparison" && (
          <ComparisonScreen
            comparison={analysis.comparison}
            scores={analysis.scores}
            t={t}
            onInspectEvidence={inspectEvidence}
          />
        )}

        {analysis && screen === "compatibility" && (
          <CompatibilityScreen
            rows={analysis.compatibilityMatrix}
            t={t}
            onInspectEvidence={inspectEvidence}
          />
        )}

        {analysis && screen === "blockers" && (
          <BlockersScreen
            blockers={analysis.dependencyBlockers}
            t={t}
            onInspectEvidence={inspectEvidence}
          />
        )}

        {analysis && screen === "cost" && (
          <CostRiskScreen
            costRisk={analysis.costRisk}
            scores={analysis.scores}
            t={t}
            onInspectEvidence={inspectEvidence}
          />
        )}

        {analysis && screen === "evidence" && (
          <EvidenceScreen
            evidence={analysis.evidence}
            selectedId={selectedEvidenceId}
            onSelect={setSelectedEvidenceId}
            filter={evidenceFilter}
            onFilterChange={setEvidenceFilter}
            t={t}
          />
        )}

        {analysis && screen === "recommendation" && (
          <RecommendationScreen
            recommendation={analysis.recommendation}
            currentTechnology={analysis.currentTechnology}
            warnings={analysis.warnings}
            t={t}
            onInspectEvidence={inspectEvidence}
          />
        )}

        {analysis && screen === "blueprint" && (
          <BlueprintScreen
            blueprint={analysis.blueprint}
            benchmarkPlan={benchmarkPlan}
            pocPlan={pocPlan}
            t={t}
            onInspectEvidence={inspectEvidence}
            benchmarkConfirmOpen={benchmarkConfirmOpen}
            onOpenBenchmarkConfirm={openBenchmarkConfirm}
            onCancelBenchmarkConfirm={cancelBenchmarkConfirm}
            benchmarkConfirmChecked={benchmarkConfirmChecked}
            onBenchmarkConfirmChange={setBenchmarkConfirmChecked}
            onRunBenchmark={() => void runBenchmark()}
            benchmarkRunning={benchmarkRunning}
            benchmarkMessage={benchmarkMessage}
            benchmarkError={benchmarkError}
          />
        )}
      </div>
    </div>
  );
}

export default MigrationAdvisorPanel;

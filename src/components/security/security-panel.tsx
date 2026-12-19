"use client";

import { useCallback, useEffect, useState } from "react";
import type { SecurityFinding, SecurityReadinessResult, SecurityReviewRun, ReviewerCategory, ReviewerProvenance } from "@/lib/security/types";
import { fetchSecurityState } from "@/lib/security/panel-loader";
import { IconShield, IconCheck, IconCross, IconAlert } from "../icons";

interface SecurityState {
  reviews: SecurityReviewRun[];
  latestReview: SecurityReviewRun | null;
  findings: SecurityFinding[];
  unresolvedFindings: SecurityFinding[];
  readiness: SecurityReadinessResult;
  reviewers: { name: string; label: string; category: ReviewerCategory; status: string }[];
  reviewerResults: { reviewer: string; provenance?: ReviewerProvenance }[];
}

const SEVERITY_COLOR: Record<string, string> = {
  critical: "text-ember",
  high: "text-amber",
  medium: "text-sky",
  low: "text-mut",
  info: "text-dim",
};

const SEVERITY_BG: Record<string, string> = {
  critical: "bg-ember/10 border-ember/30",
  high: "bg-amber/10 border-amber/30",
  medium: "bg-sky/10 border-sky/30",
  low: "bg-mut/10 border-mut/30",
  info: "bg-dim/10 border-dim/30",
};

const STATUS_LABEL: Record<string, string> = {
  new: "NEW",
  likely: "LIKELY",
  confirmed: "CONFIRMED",
  uncertain: "UNCERTAIN",
  false_positive: "FALSE +",
  resolved: "RESOLVED",
  accepted_risk: "RISK OK",
};

const CATEGORY_LABEL: Record<ReviewerCategory, string> = {
  cli: "CLI",
  local: "Local",
  api: "API",
};

const CATEGORY_COLOR: Record<ReviewerCategory, string> = {
  cli: "text-sky",
  local: "text-grass",
  api: "text-amber",
};

export function SecurityPanel({
  onSelectFinding,
}: {
  onSelectFinding: (finding: SecurityFinding) => void;
}) {
  const [state, setState] = useState<SecurityState | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [mode, setMode] = useState<"quick" | "standard" | "deep">("standard");
  const [selectedReviewer, setSelectedReviewer] = useState<string | null>(null);

  const applyLoadedState = useCallback((data: Partial<SecurityState>) => {
    setState((prev) => ({
      reviews: prev?.reviews || [],
      latestReview: prev?.latestReview || null,
      findings: prev?.findings || [],
      unresolvedFindings: prev?.unresolvedFindings || [],
      readiness: prev?.readiness || {
        score: 100,
        breakdown: {
          unresolvedCritical: 0,
          unresolvedHigh: 0,
          confirmedVulns: 0,
          staticAnalysis: 0,
          dependencyVulns: 0,
          exposedSecrets: 0,
          reviewerCoverage: 0,
          verificationCoverage: 0,
        },
        blocked: false,
        blockReasons: [],
      },
      reviewers: data.reviewers || [],
      reviewerResults: data.reviewerResults || [],
    }));
  }, []);

  const loadState = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const result = await fetchSecurityState<Partial<SecurityState>>();
    if (result.ok) {
      applyLoadedState(result.data);
    } else {
      setLoadError(result.error);
    }
    setLoading(false);
  }, [applyLoadedState]);

  useEffect(() => {
    let alive = true;
    void fetchSecurityState<Partial<SecurityState>>().then((result) => {
      if (!alive) return;
      if (result.ok) {
        applyLoadedState(result.data);
      } else {
        setLoadError(result.error);
      }
      setLoading(false);
    });
    return () => { alive = false; };
  }, [applyLoadedState]);

  const startReview = useCallback(async () => {
    setReviewing(true);
    setReviewError(null);
    try {
      const res = await fetch("/api/security/review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setState((prev) => ({
        reviews: [data.review, ...(prev?.reviews || [])],
        latestReview: data.review,
        findings: data.findings,
        unresolvedFindings: data.findings.filter(
          (f: SecurityFinding) => f.status !== "resolved" && f.status !== "false_positive",
        ),
        readiness: {
          score: data.review.overallScore,
          breakdown: {
            unresolvedCritical: data.review.criticalCount,
            unresolvedHigh: data.review.highCount,
            confirmedVulns: 0,
            staticAnalysis: 0,
            dependencyVulns: 0,
            exposedSecrets: 0,
            reviewerCoverage: 0,
            verificationCoverage: 0,
          },
          blocked: data.review.criticalCount > 0,
          blockReasons: data.review.criticalCount > 0
            ? [`${data.review.criticalCount} critical finding(s)`]
            : [],
        },
        reviewers: prev?.reviewers || [],
        reviewerResults: data.reviewerResults || [],
      }));
    } catch (err) {
      console.error("Security review failed:", err);
      setReviewError(err instanceof Error ? err.message : "Security review failed.");
    } finally {
      setReviewing(false);
    }
  }, [mode]);

  const score = state?.readiness?.score ?? 100;
  const scoreColor = score >= 80 ? "text-grass" : score >= 50 ? "text-amber" : "text-ember";
  const findings = state?.findings || [];
  const criticalCount = findings.filter((f) => f.severity === "critical").length;
  const highCount = findings.filter((f) => f.severity === "high").length;
  const mediumCount = findings.filter((f) => f.severity === "medium").length;
  const lowCount = findings.filter((f) => f.severity === "low").length;

  return (
    <div className="px-5 py-5">
      {loadError && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded border border-ember/40 bg-ember/10 px-3 py-2">
          <span className="font-mono text-[11px] text-ember">{loadError}</span>
          <button
            type="button"
            onClick={() => void loadState()}
            disabled={loading}
            className="rounded border border-ember/40 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ember transition hover:bg-ember/20 disabled:opacity-50"
          >
            {loading ? "Retrying..." : "Retry"}
          </button>
        </div>
      )}
      {reviewError && (
        <div role="alert" className="mb-4 rounded border border-ember/40 bg-ember/10 px-3 py-2 font-mono text-[11px] text-ember">
          Review failed: {reviewError}
        </div>
      )}
      {/* Score + Controls */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="relative">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 36 36">
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-line"
              />
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray={`${score}, 100`}
                className={scoreColor}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className={`font-mono text-[18px] font-bold ${scoreColor}`}>{score}</span>
            </div>
          </div>
          <div>
            <div className="font-display text-lg font-bold tracking-[0.02em]">
              Security Readiness
            </div>
            <div className="font-mono text-[11px] text-dim mt-0.5">
              Multi-Model AI Security Review
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as typeof mode)}
            className="rounded border border-line bg-panel px-2 py-1 font-mono text-[11px] text-ink"
          >
            <option value="quick">Quick</option>
            <option value="standard">Standard</option>
            <option value="deep">Deep</option>
          </select>
          <button
            onClick={() => void startReview()}
            disabled={reviewing}
            className="btn-ops-solid"
          >
            {reviewing ? (
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-ink border-t-transparent" />
                Reviewing...
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <IconShield size={14} />
                Start Review
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Reviewers */}
      <div className="mb-4">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase">Reviewers</span>
          {state?.reviewers?.map((r) => {
            const provenance = state.reviewerResults.find((rr) => rr.reviewer === r.name)?.provenance;
            return (
              <button
                key={r.name}
                onClick={() => setSelectedReviewer(selectedReviewer === r.name ? null : r.name)}
                className={`flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] transition-colors hover:border-amber/40 ${
                  r.status === "completed"
                    ? "border-grass/30 bg-grass/10 text-grass"
                    : r.status === "running"
                      ? "border-amber/30 bg-amber/10 text-amber"
                      : r.status === "failed"
                        ? "border-ember/30 bg-ember/10 text-ember"
                        : "border-line bg-panel text-dim"
                }`}
              >
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-full ${
                    r.status === "completed"
                      ? "bg-grass"
                      : r.status === "running"
                        ? "bg-amber animate-pulse"
                        : r.status === "failed"
                          ? "bg-ember"
                          : "bg-dim"
                  }`}
                />
              <span>{r.label}</span>
              <span className={`text-[8px] uppercase tracking-wider ${CATEGORY_COLOR[r.category]}`}>
                {CATEGORY_LABEL[r.category]}
              </span>
              {provenance?.model && (
                  <span className="text-[9px] opacity-70">· {provenance.model}</span>
                )}
              </button>
            );
          })}
          {(!state?.reviewers || state.reviewers.length === 0) && (
            <span className="font-mono text-[10px] text-dim">No reviewers configured</span>
          )}
        </div>

        {selectedReviewer && (() => {
          const r = state?.reviewers?.find((rev) => rev.name === selectedReviewer);
          const provenance = state?.reviewerResults.find((rr) => rr.reviewer === selectedReviewer)?.provenance;
          if (!r || !provenance) return null;
          return (
            <div className="mt-2 rounded border border-line bg-panel px-3 py-2 font-mono text-[10px]">
              <div className="text-dim mb-1">Provenance</div>
              <div className="space-y-0.5">
                <div>
                  <span className="text-dim">Reviewed via: </span>
                  <span className="text-ink">{provenance.adapter}{provenance.adapterVersion ? ` v${provenance.adapterVersion}` : ""}</span>
                </div>
                {provenance.model && (
                  <div>
                    <span className="text-dim">Actual model: </span>
                    <span className="text-amber">{provenance.model}</span>
                  </div>
                )}
                {provenance.modelProvider && (
                  <div>
                    <span className="text-dim">Provider: </span>
                    <span className="text-ink">{provenance.modelProvider}</span>
                  </div>
                )}
                {provenance.sessionId && (
                  <div>
                    <span className="text-dim">Session: </span>
                    <span className="text-ink">{provenance.sessionId.slice(0, 8)}...</span>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Severity Summary */}
      <div className="mb-4 flex items-center gap-3">
        {criticalCount > 0 && (
          <span className={`rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${SEVERITY_BG.critical} ${SEVERITY_COLOR.critical}`}>
            {criticalCount} Critical
          </span>
        )}
        {highCount > 0 && (
          <span className={`rounded border px-2 py-0.5 font-mono text-[11px] ${SEVERITY_BG.high} ${SEVERITY_COLOR.high}`}>
            {highCount} High
          </span>
        )}
        {mediumCount > 0 && (
          <span className={`rounded border px-2 py-0.5 font-mono text-[11px] ${SEVERITY_BG.medium} ${SEVERITY_COLOR.medium}`}>
            {mediumCount} Medium
          </span>
        )}
        {lowCount > 0 && (
          <span className={`rounded border px-2 py-0.5 font-mono text-[11px] ${SEVERITY_BG.low} ${SEVERITY_COLOR.low}`}>
            {lowCount} Low
          </span>
        )}
        {findings.length === 0 && (
          <span className="font-mono text-[11px] text-dim">No findings yet — run a review</span>
        )}
      </div>

      {/* Release Gate */}
      {state?.readiness?.blocked && (
        <div className="mb-4 rounded border border-ember/30 bg-ember/5 px-3 py-2">
          <div className="flex items-center gap-2">
            <IconCross size={14} className="text-ember" />
            <span className="font-mono text-[11px] font-bold text-ember">RELEASE BLOCKED</span>
          </div>
          {state.readiness.blockReasons.map((reason, i) => (
            <div key={i} className="mt-1 font-mono text-[10px] text-ember/70">{reason}</div>
          ))}
        </div>
      )}

      {/* Findings List */}
      {findings.length > 0 && (
        <div className="space-y-2">
          <div className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase">Findings</div>
          {findings.map((finding) => (
            <button
              key={finding.id}
              onClick={() => onSelectFinding(finding)}
              className={`w-full rounded border px-3 py-2 text-left transition-colors hover:border-amber/40 ${SEVERITY_BG[finding.severity]}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`font-mono text-[11px] font-bold ${SEVERITY_COLOR[finding.severity]}`}>
                    {finding.severity.toUpperCase()}
                  </span>
                  <span className="font-mono text-[12px] text-ink">{finding.title}</span>
                </div>
                <span className="font-mono text-[9px] tracking-wider text-dim">
                  {STATUS_LABEL[finding.status] || finding.status.toUpperCase()}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="font-mono text-[10px] text-dim">{finding.location.file}</span>
                {finding.reportedBy.length > 1 && (
                  <span className="rounded bg-grass/10 px-1 font-mono text-[9px] text-grass">CONSENSUS</span>
                )}
                {finding.reportedBy.length === 1 && (
                  <span className="rounded bg-amber/10 px-1 font-mono text-[9px] text-amber">UNIQUE</span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

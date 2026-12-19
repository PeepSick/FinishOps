"use client";

import { useCallback, useState } from "react";
import type { SecurityFinding } from "@/lib/security/types";
import { IconCheck, IconCross, IconShield } from "../icons";
import { useI18n } from "@/i18n/client";

const SEVERITY_COLOR: Record<string, string> = {
  critical: "text-ember",
  high: "text-amber",
  medium: "text-sky",
  low: "text-mut",
  info: "text-dim",
};

const STATUS_LABEL: Record<string, string> = {
  new: "NEW",
  likely: "LIKELY",
  confirmed: "CONFIRMED",
  uncertain: "UNCERTAIN",
  false_positive: "FALSE POSITIVE",
  resolved: "RESOLVED",
  accepted_risk: "ACCEPTED RISK",
};

const STATUS_COLOR: Record<string, string> = {
  new: "text-dim",
  likely: "text-amber",
  confirmed: "text-ember",
  uncertain: "text-sky",
  false_positive: "text-grass",
  resolved: "text-grass",
  accepted_risk: "text-mut",
};

export function FindingDetail({
  finding,
  onClose,
  onUpdate,
}: {
  finding: SecurityFinding;
  onClose: () => void;
  onUpdate: (updated: SecurityFinding) => void;
}) {
  const { t } = useI18n();
  const [verifying, setVerifying] = useState(false);
  const [resolving, setResolving] = useState(false);

  const handleVerify = useCallback(async () => {
    setVerifying(true);
    try {
      const res = await fetch("/api/security/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ findingId: finding.id, finding }),
      });
      const data = await res.json();
      if (data.verification) {
        const verifiedBy = [...finding.verifiedBy];
        if (!verifiedBy.includes(data.verification.verifier)) {
          verifiedBy.push(data.verification.verifier);
        }
        onUpdate({
          ...finding,
          verifiedBy,
          status:
            data.verification.result === "confirmed"
              ? "confirmed"
              : data.verification.result === "false_positive"
                ? "uncertain"
                : finding.status,
        });
      }
    } catch (err) {
      console.error("Verification failed:", err);
    } finally {
      setVerifying(false);
    }
  }, [finding, onUpdate]);

  const handleResolve = useCallback(async () => {
    setResolving(true);
    try {
      const res = await fetch("/api/security/resolve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ findingId: finding.id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}) as { error?: string });
        throw new Error(data.error || `Resolve failed (${res.status})`);
      }
      const data = await res.json();
      onUpdate(data.finding ?? { ...finding, status: "resolved" });
    } catch (err) {
      console.error("Resolve failed:", err);
    } finally {
      setResolving(false);
    }
  }, [finding, onUpdate]);

  const handleAcceptRisk = useCallback(async () => {
    const reason = window.prompt(t("security.riskReasonPrompt"));
    if (!reason || !reason.trim()) return;
    try {
      const res = await fetch("/api/security/accept-risk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ findingId: finding.id, reason: reason.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}) as { error?: string });
        throw new Error(data.error || `Accept risk failed (${res.status})`);
      }
      const data = await res.json();
      onUpdate(
        data.finding ?? { ...finding, status: "accepted_risk", resolutionReason: reason.trim() },
      );
    } catch (err) {
      console.error("Accept risk failed:", err);
    }
  }, [finding, onUpdate, t]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-void/80 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-2xl rounded-lg border border-line bg-panel p-6">
        {/* Header */}
        <div className="mb-4 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className={`font-mono text-[13px] font-bold ${SEVERITY_COLOR[finding.severity]}`}>
                {finding.severity.toUpperCase()}
              </span>
              <span className={`font-mono text-[10px] tracking-wider ${STATUS_COLOR[finding.status]}`}>
                {STATUS_LABEL[finding.status]}
              </span>
            </div>
            <h3 className="mt-1 font-display text-[18px] font-bold text-ink">
              {finding.title}
            </h3>
          </div>
          <button onClick={onClose} className="text-dim hover:text-ink">
            <IconCross size={18} />
          </button>
        </div>

        {/* Location */}
        <div className="mb-3 rounded border border-line bg-void px-3 py-2">
          <span className="font-mono text-[11px] text-dim">File: </span>
          <span className="font-mono text-[11px] text-ink">{finding.location.file}</span>
          {finding.location.lineStart && (
            <>
              <span className="font-mono text-[11px] text-dim"> : </span>
              <span className="font-mono text-[11px] text-ink">{finding.location.lineStart}</span>
            </>
          )}
        </div>

        {/* Description */}
        <div className="mb-3">
          <div className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase mb-1">Description</div>
          <p className="font-mono text-[12px] leading-relaxed text-ink/80">{finding.description}</p>
        </div>

        {/* Impact */}
        <div className="mb-3">
          <div className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase mb-1">Impact</div>
          <p className="font-mono text-[12px] leading-relaxed text-ink/80">{finding.impact}</p>
        </div>

        {/* Evidence */}
        {finding.evidence && (
          <div className="mb-3">
            <div className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase mb-1">Evidence</div>
            <pre className="overflow-x-auto rounded border border-line bg-void px-3 py-2 font-mono text-[11px] text-ink/80">
              {finding.evidence}
            </pre>
          </div>
        )}

        {/* Reported By */}
        <div className="mb-3 flex items-center gap-4">
          <div>
            <div className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase mb-1">Reported By</div>
            <div className="flex gap-1">
              {finding.reportedBy.map((r) => (
                <span key={r} className="rounded bg-amber/10 px-1.5 py-0.5 font-mono text-[10px] text-amber">
                  {r}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase mb-1">Verified By</div>
            <div className="flex gap-1">
              {finding.verifiedBy.length > 0 ? (
                finding.verifiedBy.map((v) => (
                  <span key={v} className="rounded bg-grass/10 px-1.5 py-0.5 font-mono text-[10px] text-grass">
                    {v}
                  </span>
                ))
              ) : (
                <span className="font-mono text-[10px] text-dim">Not yet verified</span>
              )}
            </div>
          </div>
        </div>

        {/* Confidence */}
        <div className="mb-4">
          <div className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase mb-1">Confidence</div>
          <div className="flex items-center gap-2">
            <div className="h-2 w-32 rounded-full bg-line">
              <div
                className="h-2 rounded-full bg-amber transition-all"
                style={{ width: `${finding.confidence}%` }}
              />
            </div>
            <span className="font-mono text-[11px] text-ink">{finding.confidence}%</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 border-t border-line pt-4">
          <button
            onClick={() => void handleVerify()}
            disabled={verifying}
            className="btn-ops flex items-center gap-1.5"
          >
            {verifying ? (
              <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-ink border-t-transparent" />
            ) : (
              <IconShield size={13} />
            )}
            {verifying ? "Verifying..." : "Verify"}
          </button>
          <button
            onClick={() => void handleResolve()}
            disabled={resolving}
            className="btn-ops flex items-center gap-1.5"
          >
            <IconCheck size={13} />
            {resolving ? "Resolving..." : "Mark Resolved"}
          </button>
          <button
            onClick={() => void handleAcceptRisk()}
            className="btn-ops flex items-center gap-1.5"
          >
            Accept Risk
          </button>
        </div>
      </div>
    </div>
  );
}

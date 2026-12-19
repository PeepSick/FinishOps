"use client";

import { useCallback, useEffect, useState } from "react";
import type { LogLine } from "@/lib/types";
import { IconCheck, IconCross, IconShield, IconAlert } from "./icons";

interface ShipCheck {
  name: string;
  status: "pass" | "warn" | "fail" | "missing";
  message: string;
  details?: string;
}

interface ShipDiagnosis {
  healthy: boolean;
  score: number;
  checks: ShipCheck[];
  commitsSinceRelease: number;
  lastReleaseTag: string | null;
  lastReleaseDate: string | null;
  daysSinceRelease: number;
  log: LogLine[];
}

const STATUS_ICON: Record<string, typeof IconCheck> = {
  pass: IconCheck,
  warn: IconAlert,
  fail: IconCross,
  missing: IconCross,
};

const STATUS_COLOR: Record<string, string> = {
  pass: "text-grass",
  warn: "text-amber",
  fail: "text-ember",
  missing: "text-dim",
};

export function ShipDoctorPanel({ onLog }: { onLog: (line: LogLine) => void }) {
  const [diagnosis, setDiagnosis] = useState<ShipDiagnosis | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchDiagnosis = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ship-doctor");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDiagnosis(data);
      data.log?.forEach((l: LogLine) => onLog(l));
    } catch (error) {
      const detail = error instanceof Error && error.message ? `: ${error.message}` : "";
      onLog({ ts: new Date().toTimeString().slice(0, 8), level: "fail", msg: `Ship Doctor failed to run${detail}` });
    } finally {
      setLoading(false);
    }
  }, [onLog]);

  useEffect(() => {
    fetchDiagnosis(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [fetchDiagnosis]);

  if (!diagnosis) {
    return (
      <div className="px-5 py-5">
        <div className="font-mono text-[11px] text-dim">Loading Ship Doctor...</div>
      </div>
    );
  }

  const scoreColor = diagnosis.score >= 80 ? "text-grass" : diagnosis.score >= 50 ? "text-amber" : "text-ember";

  return (
    <div className="px-5 py-5">
      {/* Score Header */}
      <div className="mb-4 flex items-center gap-4">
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
              strokeDasharray={`${diagnosis.score}, 100`}
              className={scoreColor}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`font-mono text-[18px] font-bold ${scoreColor}`}>
              {diagnosis.score}
            </span>
          </div>
        </div>
        <div>
          <div className="font-display text-lg font-bold tracking-[0.02em]">
            Ship Doctor
          </div>
          <div className={`font-mono text-[11px] ${diagnosis.healthy ? "text-grass" : "text-ember"}`}>
            {diagnosis.healthy ? "HEALTHY — Ready to ship" : "NEEDS ATTENTION"}
          </div>
        </div>
        <button
          onClick={fetchDiagnosis}
          disabled={loading}
          className="ml-auto btn-ops border-line text-[10px] text-dim hover:border-amber hover:text-amber disabled:opacity-40"
        >
          {loading ? "Scanning..." : "Re-scan"}
        </button>
      </div>

      {/* Alert Banner */}
      {diagnosis.commitsSinceRelease > 20 && (
        <div className="mb-4 border border-ember/50 bg-ember/10 px-4 py-3">
          <div className="flex items-center gap-2 font-mono text-[12px] font-bold text-ember">
            <IconAlert size={14} />
            You have {diagnosis.commitsSinceRelease} commits since the last release
          </div>
          <div className="mt-1 font-mono text-[10px] text-mut">
            Last release: {diagnosis.lastReleaseTag} ({diagnosis.daysSinceRelease} days ago)
          </div>
        </div>
      )}

      {/* Checks */}
      <div className="space-y-1.5">
        {diagnosis.checks.map((check) => {
          const Icon = STATUS_ICON[check.status];
          const color = STATUS_COLOR[check.status];
          return (
            <div
              key={check.name}
              className="flex items-start gap-3 border border-line bg-panel2/40 px-3 py-2"
            >
              <Icon size={12} className={`mt-0.5 shrink-0 ${color}`} />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-ink">{check.name}</span>
                  <span className={`font-mono text-[9px] uppercase ${color}`}>{check.status}</span>
                </div>
                <div className="font-mono text-[10px] text-mut">{check.message}</div>
                {check.details && (
                  <div className="font-mono text-[9px] text-dim">{check.details}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

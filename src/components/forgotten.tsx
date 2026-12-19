"use client";

import { useCallback, useEffect, useState } from "react";
import type { LogLine } from "@/lib/types";
import { IconCheck, IconCross, IconDoc } from "./icons";

interface ForgottenItem {
  name: string;
  category: "docs" | "release" | "publish" | "announce" | "quality";
  critical: boolean;
  description: string;
  fix?: string;
}

interface ForgottenWork {
  score: number;
  total: number;
  forgotten: ForgottenItem[];
  completed: string[];
  log: LogLine[];
}

const CATEGORY_LABEL: Record<string, string> = {
  docs: "Documentation",
  release: "Release",
  publish: "Publishing",
  announce: "Announcement",
  quality: "Quality",
};

const CATEGORY_COLOR: Record<string, string> = {
  docs: "border-sky/50 bg-sky/10 text-sky",
  release: "border-grass/50 bg-grass/10 text-grass",
  publish: "border-amber/50 bg-amber/10 text-amber",
  announce: "border-purple-400/50 bg-purple-400/10 text-purple-300",
  quality: "border-pink-400/50 bg-pink-400/10 text-pink-300",
};

export function ForgottenWorkPanel({ onLog }: { onLog: (line: LogLine) => void }) {
  const [work, setWork] = useState<ForgottenWork | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"forgotten" | "completed">("forgotten");

  const fetchWork = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/forgotten");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setWork(data);
      data.log?.forEach((l: LogLine) => onLog(l));
    } catch (error) {
      const detail = error instanceof Error && error.message ? `: ${error.message}` : "";
      onLog({ ts: new Date().toTimeString().slice(0, 8), level: "fail", msg: `Forgotten Work scan failed${detail}` });
    } finally {
      setLoading(false);
    }
  }, [onLog]);

  useEffect(() => {
    fetchWork(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [fetchWork]);

  if (!work) {
    return (
      <div className="px-5 py-5">
        <div className="font-mono text-[11px] text-dim">Scanning Forgotten Work...</div>
      </div>
    );
  }

  const scoreColor = work.score >= 80 ? "text-grass" : work.score >= 50 ? "text-amber" : "text-ember";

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
              strokeDasharray={`${work.score}, 100`}
              className={scoreColor}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`font-mono text-[18px] font-bold ${scoreColor}`}>
              {work.score}
            </span>
          </div>
        </div>
        <div>
          <div className="font-display text-lg font-bold tracking-[0.02em]">
            Forgotten Work™
          </div>
          <div className="font-mono text-[11px] text-mut">
            {work.forgotten.length} items forgotten · {work.completed.length} completed
          </div>
        </div>
        <button
          onClick={fetchWork}
          disabled={loading}
          className="ml-auto btn-ops border-line text-[10px] text-dim hover:border-amber hover:text-amber disabled:opacity-40"
        >
          {loading ? "Scanning..." : "Re-scan"}
        </button>
      </div>

      {/* Tabs */}
      <div className="mb-3 flex gap-1 border-b border-line">
        <button
          onClick={() => setTab("forgotten")}
          className={`px-3 py-1.5 font-mono text-[10.5px] tracking-[0.08em] uppercase transition-all ${
            tab === "forgotten"
              ? "border-b-2 border-ember text-ember"
              : "text-dim hover:text-mut"
          }`}
        >
          Forgotten ({work.forgotten.length})
        </button>
        <button
          onClick={() => setTab("completed")}
          className={`px-3 py-1.5 font-mono text-[10.5px] tracking-[0.08em] uppercase transition-all ${
            tab === "completed"
              ? "border-b-2 border-grass text-grass"
              : "text-dim hover:text-mut"
          }`}
        >
          Completed ({work.completed.length})
        </button>
      </div>

      {/* Forgotten Items */}
      {tab === "forgotten" && (
        <div className="space-y-2">
          {work.forgotten.map((item) => (
            <div
              key={item.name}
              className="border border-line bg-panel2/40 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <IconCross size={11} className="shrink-0 text-ember" />
                <span className="font-mono text-[11px] font-semibold text-ink">{item.name}</span>
                <span className={`px-1.5 py-0.5 font-mono text-[8px] uppercase ${CATEGORY_COLOR[item.category]}`}>
                  {CATEGORY_LABEL[item.category]}
                </span>
                {item.critical && (
                  <span className="px-1.5 py-0.5 font-mono text-[8px] uppercase border border-ember/50 bg-ember/10 text-ember">
                    critical
                  </span>
                )}
              </div>
              <div className="mt-1 font-mono text-[10px] text-mut">{item.description}</div>
              {item.fix && (
                <div className="mt-1 font-mono text-[9px] text-dim">Fix: {item.fix}</div>
              )}
            </div>
          ))}
          {work.forgotten.length === 0 && (
            <div className="py-4 text-center font-mono text-[11px] text-grass">
              Nothing forgotten — you&apos;re ready to ship!
            </div>
          )}
        </div>
      )}

      {/* Completed Items */}
      {tab === "completed" && (
        <div className="space-y-1.5">
          {work.completed.map((item) => (
            <div
              key={item}
              className="flex items-center gap-2 border border-line bg-panel2/40 px-3 py-1.5"
            >
              <IconCheck size={11} className="shrink-0 text-grass" />
              <span className="font-mono text-[11px] text-ink">{item}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { Snapshot } from "@/lib/types";

interface TimelineStep {
  id: string;
  label: string;
  icon: string;
  done: boolean;
  current?: boolean;
}

export function FinishTimeline({ snap }: { snap: Snapshot }) {
  const [steps, setSteps] = useState<TimelineStep[]>([]);

  useEffect(() => {
    if (!snap) return;

    const openTasks = snap.tasks.filter((t) => t.status !== "done").length;
    const allDone = snap.dod.every((d) => d.done);
    const hasRelease = !!snap.project.shippedAt;

    const newSteps: TimelineStep[] = [
      {
        id: "repo",
        label: "Repository",
        icon: "📁",
        done: true,
      },
      {
        id: "audit",
        label: "Audit",
        icon: "🔍",
        done: snap.project.auditedAt !== null,
        current: !snap.project.auditedAt,
      },
      {
        id: "queue",
        label: "Finish Queue",
        icon: "📋",
        done: openTasks === 0 && snap.project.auditedAt !== null,
        current: snap.project.auditedAt !== null && openTasks > 0,
      },
      {
        id: "dod",
        label: "Definition of Done",
        icon: "✅",
        done: allDone,
        current: !allDone && openTasks === 0,
      },
      {
        id: "doctor",
        label: "Ship Doctor",
        icon: "🏥",
        done: allDone && snap.scores.overall >= 90,
        current: allDone && snap.scores.overall < 90,
      },
      {
        id: "release",
        label: "Release",
        icon: "🚀",
        done: hasRelease,
        current: allDone && !hasRelease,
      },
      {
        id: "published",
        label: "Published",
        icon: "🎉",
        done: hasRelease,
        current: false,
      },
    ];

    setSteps(newSteps); // eslint-disable-line react-hooks/set-state-in-effect
  }, [snap]);

  const completedCount = steps.filter((s) => s.done).length;
  const progress = steps.length > 0 ? (completedCount / steps.length) * 100 : 0;

  return (
    <div className="px-5 py-5">
      {/* Progress Bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-[10px] tracking-[0.16em] text-dim uppercase">PROJECT</span>
          <span className="font-mono text-[14px] font-bold text-ink">{Math.round(progress)}%</span>
        </div>
        <div className="h-3 w-full bg-panel2/60 overflow-hidden">
          <div
            className="h-full bg-grass transition-all duration-1000 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="font-mono text-[10px] text-dim">{completedCount}/{steps.length} stages complete</span>
          <span className="font-mono text-[10px] text-dim">ETA {Math.max(0, (steps.length - completedCount) * 3)} min</span>
        </div>
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-[15px] top-0 bottom-0 w-[2px] bg-line" />

        {/* Steps */}
        <div className="space-y-1">
          {steps.map((step, i) => (
            <div key={step.id} className="relative flex items-center gap-4 py-2">
              {/* Circle */}
              <div
                className={`relative z-10 flex h-[32px] w-[32px] shrink-0 items-center justify-center border-2 transition-all duration-500 ${
                  step.done
                    ? "border-grass bg-grass/20"
                    : step.current
                      ? "border-amber bg-amber/20 animate-pulse"
                      : "border-line bg-panel2/40"
                }`}
              >
                {step.done ? (
                  <span className="text-[14px]">✓</span>
                ) : (
                  <span className="text-[14px]">{step.icon}</span>
                )}
              </div>

              {/* Content */}
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-[12px] font-semibold ${
                      step.done ? "text-grass" : step.current ? "text-amber" : "text-dim"
                    }`}
                  >
                    {step.label}
                  </span>
                  {step.done && (
                    <span className="px-1.5 py-0.5 font-mono text-[8px] uppercase border border-grass/50 bg-grass/10 text-grass">
                      done
                    </span>
                  )}
                  {step.current && (
                    <span className="px-1.5 py-0.5 font-mono text-[8px] uppercase border border-amber/50 bg-amber/10 text-amber">
                      current
                    </span>
                  )}
                </div>
              </div>

              {/* Connector */}
              {i < steps.length - 1 && (
                <div className="absolute left-[15px] top-[36px] h-[calc(100%-16px)] w-[2px] bg-line" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

"use client";

import type { TaskRow } from "@/lib/types";
import { Reveal } from "./chrome";
import { useI18n } from "@/i18n/client";
import {
  IconBolt,
  IconBranch,
  IconCheck,
  IconLock,
  IconShip,
  IconWrench,
} from "./icons";

/* ------------------------------------------------------------------ */
/* Policy strip — "No new features. Finishing only."                    */
/* ------------------------------------------------------------------ */

export function PolicyStrip() {
  const { t } = useI18n();
  return (
    <Reveal>
      <div className="relative overflow-hidden border border-line bg-panel/70">
        <div className="absolute inset-y-0 left-0 w-1 bg-amber" />
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-6 pr-6 pl-6 sm:pr-8 sm:pl-8">
          <div className="min-w-0">
            <div className="font-mono text-[10px] tracking-[0.24em] text-amber uppercase">
              {/* core principle */}
            </div>
            <p className="mt-2 font-display text-[clamp(24px,3.4vw,42px)] leading-[1.06] font-bold tracking-[0.01em]">
              {t("board.policy.titlePrefix")}{" "}
              <span className="text-amber">{t("board.policy.titleAccent")}</span>
            </p>
            <p className="mt-2.5 font-mono text-[11px] tracking-[0.05em] text-mut">
              No new features. Ship what you started. — scope:{" "}
              <span className="font-bold text-ember">LOCKED</span>
            </p>
          </div>

          <div className="flex items-center gap-7">
            <div className="text-center">
              <div className="font-display text-[54px] leading-none font-bold text-dim transition-colors hover:text-ember">
                0
              </div>
              <div className="mt-1.5 font-mono text-[9.5px] leading-snug tracking-[0.18em] text-dim uppercase">
                {t("board.policy.zeroLine1")}
                <br />
                {t("board.policy.zeroLine2")}
              </div>
            </div>
            <div className="stamp-in hidden rotate-[-8deg] border-2 border-ember/70 px-3 py-1.5 font-display text-xs font-bold tracking-[0.18em] text-ember uppercase sm:block">
              Complete only
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

/* ------------------------------------------------------------------ */
/* Next Action Board — "What should I do now?"                         */
/* ------------------------------------------------------------------ */

const SHORT_LABEL: Record<string, string> = {
  readme: "README",
  "api-docs": "API Docs",
  "edge-cases": "Edge Cases",
  "benchmark-report": "Benchmark",
  "security-md": "Security",
  "integration-tests": "Integration",
  "unit-tests": "Unit Tests",
  contributing: "Contrib + JSDoc",
  "release-notes": "Release Notes",
  docker: "Docker",
  "ci-pipeline": "CI/CD",
  versioning: "Versioning",
};



const PRIORITY_DOT: Record<string, string> = {
  critical: "bg-ember text-ember border-ember/60",
  high: "bg-amber text-amber border-amber/60",
  medium: "bg-sky text-sky border-sky/60",
  low: "bg-dim text-dim border-line2",
};

export function NextActionBoard({
  tasks,
  busy,
  finishingId,
  ready,
  shipped,
  onFinish,
  onGoQueue,
  onGoRelease,
}: {
  tasks: TaskRow[];
  busy: boolean;
  finishingId: number | null;
  ready: boolean;
  shipped: boolean;
  onFinish: (id: number) => void;
  onGoQueue: () => void;
  onGoRelease: () => void;
}) {
  const { t } = useI18n();
  const CHIP: Record<string, string> = {
    readme: "5 dk",
    "api-docs": "21 endpoint",
    "edge-cases": "12 failing",
    "benchmark-report": "0 run",
    "security-md": "1 issue",
    "integration-tests": "%55",
    "unit-tests": "%78",
    contributing: t("board.chip.missing"),
    "release-notes": "missing",
    docker: "healthcheck",
    "ci-pipeline": t("board.chip.noDeploy"),
    versioning: "v0.x",
  };
  const open = tasks.filter((t) => t.status !== "done");
  const visible = open.slice(0, 6);
  const rest = open.length - visible.length;

  /* empty states */
  if (open.length === 0) {
    return (
      <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-4 px-6 py-8 text-center">
        <span
          className={`flex h-14 w-14 items-center justify-center border ${
            shipped
              ? "border-grass/60 bg-grass/10 text-grass"
              : "border-amber/60 bg-amber/10 text-amber"
          }`}
        >
          {shipped ? <IconShip size={26} /> : <IconCheck size={26} />}
        </span>
        <div>
          <h3 className="font-display text-xl font-bold">
            {shipped ? t("board.empty.shippedTitle") : t("board.empty.readyTitle")}
          </h3>
          <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-mut">
            {shipped ? t("board.empty.shippedBody") : t("board.empty.readyBody")}
          </p>
        </div>
        {!shipped && (
          <button onClick={onGoRelease} className="btn-ops btn-ops-green">
            <IconShip size={12} />
            SHIP v1.0.0
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-line bg-panel2/50 px-4 py-2.5">
        <IconWrench size={12} className="text-amber" />
        <span className="font-mono text-[10.5px] tracking-[0.12em] text-mut uppercase">
          {t("board.next.header")}{" "}
          <span className="text-ink">
            {t("board.next.moves", { count: visible.length })}
          </span>
        </span>
        <span className="ml-auto font-mono text-[10px] text-dim uppercase">
          {t("board.next.priority")}
        </span>
      </div>

      <ul className="flex-1">
        {visible.map((task) => {
          const tone = PRIORITY_DOT[task.priority] ?? PRIORITY_DOT.low;
          const [bg, fg, bd] = tone.split(" ");
          const isRunning = finishingId === task.id;
          return (
            <li
              key={task.id}
              className="group flex items-center gap-3 border-b border-dashed border-line/80 px-4 py-[11px] transition-colors last:border-0 hover:bg-panel2/60"
            >
              <span className={`h-2 w-2 shrink-0 ${bg}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-display text-[14px] font-semibold tracking-[0.02em]">
                    {SHORT_LABEL[task.auditKey] ?? task.title}
                  </span>
                  <span
                    className={`hidden border px-1 py-px font-mono text-[8.5px] font-bold tracking-[0.14em] uppercase sm:inline ${fg} ${bd} bg-transparent`}
                  >
                    {task.priority}
                  </span>
                </div>
                <div className="truncate font-mono text-[9.5px] tracking-[0.04em] text-dim">
                  {task.title}
                </div>
              </div>

              <span
                className={`shrink-0 border px-2 py-1 font-mono text-[10.5px] font-bold tracking-[0.06em] ${fg} ${bd} bg-transparent`}
              >
                {isRunning ? "fixing…" : (CHIP[task.auditKey] ?? t("board.chip.missing"))}
              </span>

              <button
                onClick={() => onFinish(task.id)}
                disabled={busy}
                className="btn-ops shrink-0 !px-3 !py-1.5 opacity-75 group-hover:opacity-100"
              >
                <IconBolt size={10} />
                Fix
              </button>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-line bg-panel2/50 px-4 py-2.5">
        {rest > 0 ? (
          <button
            onClick={onGoQueue}
            className="flex w-full items-center gap-2 font-mono text-[10.5px] tracking-[0.1em] text-mut uppercase transition-colors hover:text-amber"
          >
            <span className="h-1 w-1 bg-amber" />
            {t("board.next.more", { count: rest })}
            <span aria-hidden>→</span>
          </button>
        ) : (
          <span className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.1em] text-dim uppercase">
            <span className="h-1 w-1 bg-grass" />
            {t("board.next.all")}
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Roadmap — PRD faz takibi                                            */
/* ------------------------------------------------------------------ */

const PHASE2_KEYS = [
  "api-docs",
  "ci-pipeline",
  "docker",
  "unit-tests",
  "integration-tests",
  "edge-cases",
  "benchmark-report",
  "contributing",
];

export function RoadmapPanel({ tasks }: { tasks: TaskRow[] }) {
  const { t } = useI18n();
  const phase2 = tasks.filter((t) => PHASE2_KEYS.includes(t.auditKey));
  const phase2Done = phase2.filter((t) => t.status === "done").length;
  const pct = phase2.length
    ? Math.round((phase2Done / phase2.length) * 100)
    : 0;

  const phases = [
    {
      name: "Phase 1 — Repository Audit",
      items: ["Audit", "Checklist", "README", "Release Notes", "Readiness"],
      state: "done" as const,
      pct: 100,
    },
    {
      name: "Phase 2 — Auto Completion",
      items: ["Auto Docs", "CI/CD", "Docker", "Tests", "Benchmarks"],
      state: "active" as const,
      pct,
    },
    {
      name: "Phase 3 — Multi Repository",
      items: ["GitHub", "GitLab", "Azure DevOps", "Enterprise"],
      state: "locked" as const,
      pct: 0,
    },
  ];

  return (
    <div className="flex flex-col gap-3 px-5 py-5">
      {phases.map((ph, i) => {
        const locked = ph.state === "locked";
        const done = ph.state === "done";
        return (
          <div
            key={ph.name}
            className={`border p-3.5 transition-colors ${
              locked
                ? "border-line/70 bg-panel2/30 opacity-55"
                : done
                  ? "border-grass/40 bg-grass/[0.04]"
                  : "border-amber/40 bg-amber/[0.04] hover:border-amber/70"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center border font-mono text-[9px] font-bold ${
                  done
                    ? "border-grass bg-grass text-[#06231a]"
                    : locked
                      ? "border-line2 text-dim"
                      : "border-amber text-amber"
                }`}
              >
                {done ? <IconCheck size={11} /> : locked ? <IconLock size={10} /> : i + 1}
              </span>
              <span className="font-display text-[13.5px] font-semibold tracking-[0.02em]">
                {ph.name}
              </span>
              <span
                className={`ml-auto font-mono text-[9.5px] font-bold tracking-[0.14em] uppercase ${
                  done ? "text-grass" : locked ? "text-dim" : "text-amber"
                }`}
              >
                {done ? "Shipped" : locked ? "Locked" : `%${ph.pct}`}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
              {ph.items.map((it) => (
                <span
                  key={it}
                  className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.05em] text-mut"
                >
                  <span
                    className={`h-1 w-1 ${
                      done ? "bg-grass" : locked ? "bg-dim/50" : "bg-amber"
                    }`}
                  />
                  {it}
                </span>
              ))}
            </div>

            {ph.state === "active" && (
              <div className="mt-3 h-1.5 overflow-hidden border border-line bg-[#0a0f16]">
                <div
                  className="h-full bg-amber"
                  style={{
                    width: `${ph.pct}%`,
                    transition: "width 0.8s cubic-bezier(0.16,1,0.3,1)",
                    boxShadow: "0 0 10px #FFB22455",
                  }}
                />
              </div>
            )}
          </div>
        );
      })}

      <p className="flex items-center gap-2 border-t border-line pt-3 font-mono text-[10px] tracking-[0.06em] text-dim">
        <IconBranch size={11} className="text-dim" />
        {t("board.roadmap.footer")}
      </p>
    </div>
  );
}

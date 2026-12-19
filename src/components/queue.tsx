"use client";

import type { DodItem, TaskRow } from "@/lib/types";
import { CATEGORY_LABEL } from "@/lib/ops";
import { RELEASE_TRUST_SIGNALS } from "@/lib/trust";
import { IconBolt, IconCheck } from "./icons";
import { useI18n } from "@/i18n/client";

const PRIORITY_STYLE: Record<string, { label: string; cls: string }> = {
  critical: { label: "Critical", cls: "border-ember/60 bg-ember/10 text-ember" },
  high: { label: "High", cls: "border-amber/60 bg-amber/10 text-amber" },
  medium: { label: "Medium", cls: "border-sky/60 bg-sky/10 text-sky" },
  low: { label: "Low", cls: "border-line2 bg-panel2 text-dim" },
};

function trustImpactsForTask(task: TaskRow) {
  const targets = new Set(
    (task.targets || task.auditKey)
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean),
  );
  return RELEASE_TRUST_SIGNALS.filter((signal) =>
    signal.doneKeys.every((key) => targets.has(key)),
  );
}

export function FinishQueue({
  tasks,
  busy,
  finishingId,
  lastDoneId,
  onFinish,
  onFinishAll,
}: {
  tasks: TaskRow[];
  busy: boolean;
  finishingId: number | null;
  lastDoneId: number | null;
  onFinish: (id: number) => void;
  onFinishAll: () => void;
}) {
  const { t, intl } = useI18n();
  const done = tasks.filter((t) => t.status === "done").length;
  const open = tasks.length - done;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-panel2/50 px-4 py-2.5">
        <span className="font-mono text-[10.5px] tracking-[0.1em] text-mut uppercase">
          <span className="font-bold text-ink tabular-nums">{done}</span>
          <span className="text-dim"> {t("queue.closedSuffix", { total: tasks.length })}</span>
          <span className="mx-2 text-dim">·</span>
          <span className={open > 0 ? "text-amber" : "text-grass"}>
            {open > 0 ? t("queue.openCount", { count: open }) : t("queue.empty")}
          </span>
        </span>
        <div className="ml-auto flex items-center gap-3">
          <div className="h-1.5 w-28 overflow-hidden border border-line bg-[#0a0f16]">
            <div
              className="h-full bg-grass"
              style={{
                width: `${tasks.length ? (done / tasks.length) * 100 : 0}%`,
                transition: "width 0.7s cubic-bezier(0.16,1,0.3,1)",
              }}
            />
          </div>
          <button
            onClick={onFinishAll}
            disabled={busy || open === 0}
            className="btn-ops btn-ops-solid"
          >
            <IconBolt size={11} />
            {busy ? t("queue.busy") : t("queue.finishProject")}
          </button>
        </div>
      </div>

      <ul>
        {tasks.map((task) => {
          const p = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE.low;
          const isDone = task.status === "done";
          const isRunning = finishingId === task.id;
          const impacts = trustImpactsForTask(task);
          const trustGain = impacts.reduce((sum, impact) => sum + impact.weight, 0);
          const trustNote = impacts.map((impact) => impact.impactNote).join(" ");
          return (
            <li
              key={task.id}
              className={`group grid grid-cols-[92px_1fr_auto] items-center gap-3 border-b border-line/70 px-4 py-2.5 transition-colors last:border-0 hover:bg-panel2/60 ${
                lastDoneId === task.id ? "flash-row" : ""
              } ${isDone ? "opacity-55" : ""}`}
            >
              <span
                className={`justify-self-start border px-1.5 py-0.5 text-center font-mono text-[9.5px] font-bold tracking-[0.12em] uppercase ${p.cls}`}
              >
                {p.label}
              </span>

              <div className="min-w-0">
                <div
                  className={`truncate text-[13px] font-medium ${
                    isDone ? "text-mut line-through decoration-dim/60" : ""
                  }`}
                >
                  {task.title}
                </div>
                <div className="mt-0.5 flex items-center gap-2 font-mono text-[9.5px] tracking-[0.1em] text-dim uppercase">
                  <span>{CATEGORY_LABEL[task.category] ?? task.category}</span>
                  <span className="text-dim/50">·</span>
                  <span>{task.debt} debt</span>
                  {isDone && task.doneAt && (
                    <>
                      <span className="text-dim/50">·</span>
                      <span className="text-grass">
                        {new Date(task.doneAt).toLocaleTimeString(intl, { hour12: false })}
                      </span>
                    </>
                  )}
                </div>
                {trustGain > 0 && (
                  <div className={`mt-1 flex items-start gap-1.5 font-mono text-[9.5px] leading-snug ${isDone ? "text-grass" : "text-amber"}`}>
                    <span className="shrink-0 font-bold">+{trustGain}%</span>
                    <span className="min-w-0 truncate normal-case tracking-normal">
                      {isDone
                        ? trustNote.replace(/ provides\.$/, " provided.").replace(/ completes\.$/, " completed.")
                        : trustNote}
                    </span>
                  </div>
                )}
                {isRunning && (
                  <div className="mt-1.5 h-1 w-full max-w-[260px] overflow-hidden bg-[#0a0f16]">
                    <div className="progress-slide h-full w-1/3 bg-amber" />
                  </div>
                )}
              </div>

              <div className="justify-self-end">
                {isDone ? (
                  <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.14em] text-grass uppercase">
                    <IconCheck size={12} /> {t("queue.done")}
                  </span>
                ) : isRunning ? (
                  <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-amber uppercase">
                    {t("queue.fixing")}
                  </span>
                ) : (
                  <button
                    onClick={() => onFinish(task.id)}
                    disabled={busy}
                    className="btn-ops !px-3 !py-1.5 opacity-70 group-hover:opacity-100"
                  >
                    {t("queue.finish")}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Definition of Done                                                  */
/* ------------------------------------------------------------------ */

export function DoDChecklist({ dod }: { dod: DodItem[] }) {
  const { t } = useI18n();
  const doneCount = dod.filter((d) => d.done).length;
  return (
    <div className="px-5 py-5">
      <ul className="flex flex-col gap-2.5">
        {dod.map((d) => (
          <li
            key={d.key}
            className={`flex items-center gap-3 border px-3 py-2.5 transition-all duration-300 ${
              d.done
                ? "border-grass/40 bg-grass/[0.06]"
                : "border-line bg-panel2/40"
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center border transition-all duration-300 ${
                d.done
                  ? "scale-100 border-grass bg-grass text-[#06231a]"
                  : "scale-90 border-line2 bg-transparent text-transparent"
              }`}
            >
              <IconCheck size={12} />
            </span>
            <div className="min-w-0 flex-1">
              <div
                className={`font-display text-[13px] font-semibold tracking-[0.03em] ${
                  d.done ? "text-grass" : "text-ink"
                }`}
              >
                {d.label}
              </div>
              <div className="truncate font-mono text-[9.5px] tracking-[0.08em] text-dim uppercase">
                {d.note}
              </div>
            </div>
            <span
              className={`font-mono text-[9.5px] font-bold tracking-[0.14em] uppercase ${
                d.done ? "text-grass" : "text-dim"
              }`}
            >
              {d.done ? "PASS" : "WAIT"}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
        <span className="font-mono text-[10.5px] tracking-[0.1em] text-dim uppercase">
          {t("queue.conditions", { done: doneCount, total: dod.length })}
        </span>
        <span className="rotate-[-2deg] border border-ember/60 px-2 py-0.5 font-display text-[10px] font-bold tracking-[0.16em] text-ember uppercase">
          {t("queue.noMerge")}
        </span>
      </div>
    </div>
  );
}

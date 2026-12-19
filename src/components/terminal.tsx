"use client";

import { useEffect, useRef } from "react";
import type { LogLine } from "@/lib/types";
import { IconPlay, IconTerminal } from "./icons";
import { useI18n } from "@/i18n/client";

const LEVEL_STYLE: Record<LogLine["level"], string> = {
  cmd: "text-sky",
  info: "text-mut",
  ok: "text-grass",
  warn: "text-amber",
  fail: "text-ember",
  done: "text-grass font-bold",
};

const LEVEL_TAG: Record<LogLine["level"], string> = {
  cmd: "CMD ",
  info: " ·  ",
  ok: " OK ",
  warn: "WARN",
  fail: "FAIL",
  done: "DONE",
};

export function AuditTerminal({
  lines,
  scanning,
  onRun,
  disabled,
  repo,
}: {
  lines: LogLine[];
  scanning: boolean;
  onRun: () => void;
  disabled?: boolean;
  repo: string;
}) {
  const { t } = useI18n();
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-line bg-panel2/70 px-4 py-2">
        <span className="h-2 w-2 rounded-full bg-ember/70" />
        <span className="h-2 w-2 rounded-full bg-amber/70" />
        <span className="h-2 w-2 rounded-full bg-grass/70" />
        <span className="ml-2 font-mono text-[11px] text-dim">
          finishops — audit.log
        </span>
        <span className="ml-auto font-mono text-[10px] tracking-[0.1em] text-dim uppercase">
          {scanning ? (
            <span className="text-amber">scanning…</span>
          ) : (
            "idle"
          )}
        </span>
      </div>

      <div
        ref={bodyRef}
        className="scanlines term-body relative h-[340px] overflow-y-auto bg-[#0a0f16] px-4 py-3 font-mono text-[11.5px] leading-[1.75] lg:h-[420px]"
      >
        {lines.map((l, i) => (
          <div key={i} className="rise-in flex gap-2.5 whitespace-pre-wrap">
            <span className="shrink-0 text-dim/70 tabular-nums">{l.ts}</span>
            <span
              className={`shrink-0 font-bold ${LEVEL_STYLE[l.level]} ${
                l.level === "info" ? "opacity-60" : ""
              }`}
            >
              [{LEVEL_TAG[l.level]}]
            </span>
            <span className={LEVEL_STYLE[l.level] === "text-mut" ? "text-mut/90" : LEVEL_STYLE[l.level]}>
              {l.msg}
            </span>
          </div>
        ))}
        <div className="flex gap-2.5">
          <span className="text-grass">finishops@release</span>
          <span className="text-dim">:~$</span>
          <span className="cursor-blink -ml-1 inline-block h-[15px] w-[8px] translate-y-[3px] bg-grass" />
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-line bg-panel2/70 px-4 py-2.5">
        <button
          onClick={onRun}
          disabled={scanning || disabled}
          className="btn-ops btn-ops-solid"
        >
          <IconPlay size={11} />
          {scanning ? t("terminal.scanning") : t("terminal.run")}
        </button>
        <span className="flex items-center gap-1.5 font-mono text-[10px] text-dim">
          <IconTerminal size={11} />
          audit_repository(&quot;{repo}@main&quot;)
        </span>
      </div>
    </div>
  );
}

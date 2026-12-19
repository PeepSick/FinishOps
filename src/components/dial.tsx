"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/ops";
import { useI18n } from "@/i18n/client";
import type { AuditItemRow } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Number tween hook                                                   */
/* ------------------------------------------------------------------ */

export function useTween(target: number, dur = 900) {
  const [val, setVal] = useState(target);
  const prev = useRef(target);

  useEffect(() => {
    const from = prev.current;
    const to = target;
    if (from === to) {
      setVal(to);
      return;
    }
    prev.current = to;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setVal(Math.round(from + (to - from) * e));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, dur]);

  return val;
}

/* ------------------------------------------------------------------ */
/* Readiness dial                                                      */
/* ------------------------------------------------------------------ */

export function ReadinessDial({
  overall,
  ready,
  shipped,
  auditedAt,
}: {
  overall: number;
  ready: boolean;
  shipped: boolean;
  auditedAt: string | null;
}) {
  const { t, intl } = useI18n();
  const shown = useTween(overall);
  const R = 86;
  const C = 2 * Math.PI * R;
  const offset = C * (1 - overall / 100);
  const tone =
    overall >= 90 ? "#3FDC97" : overall >= 60 ? "#FFB224" : "#FF5D5D";

  return (
    <div className="relative flex flex-col items-center px-6 pt-6 pb-5">
      <div className="relative">
        <svg width="212" height="212" viewBox="0 0 212 212">
          <circle
            cx="106"
            cy="106"
            r={R}
            fill="none"
            stroke="#1d2836"
            strokeWidth="10"
          />
          <circle
            cx="106"
            cy="106"
            r={R}
            fill="none"
            stroke={tone}
            strokeWidth="10"
            strokeLinecap="butt"
            strokeDasharray={C}
            strokeDashoffset={offset}
            transform="rotate(-90 106 106)"
            style={{
              transition: "stroke-dashoffset 1s cubic-bezier(0.16,1,0.3,1), stroke 0.6s",
              filter: `drop-shadow(0 0 10px ${tone}44)`,
            }}
          />
          {/* tick marks */}
          {Array.from({ length: 40 }).map((_, i) => {
            const a = (i / 40) * Math.PI * 2 - Math.PI / 2;
            const r1 = 98;
            const r2 = i % 10 === 0 ? 104 : 101;
            return (
              <line
                key={i}
                x1={106 + r1 * Math.cos(a)}
                y1={106 + r1 * Math.sin(a)}
                x2={106 + r2 * Math.cos(a)}
                y2={106 + r2 * Math.sin(a)}
                stroke={i % 10 === 0 ? "#5c7189" : "#2c3d52"}
                strokeWidth="1.5"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-display text-[56px] leading-none font-bold tabular-nums"
            style={{ color: tone, textShadow: `0 0 26px ${tone}55` }}
          >
            {shown}
          </span>
          <span className="mt-1 font-mono text-[10px] tracking-[0.22em] text-dim uppercase">
            / 100
          </span>
        </div>

        {/* stamps */}
        {shipped && (
          <div className="stamp-in absolute -top-1 -right-3 rotate-[-8deg] border-2 border-grass bg-void/80 px-2 py-0.5 font-display text-[11px] font-bold tracking-[0.14em] text-grass uppercase">
            Shipped
          </div>
        )}
        {!shipped && ready && (
          <div className="stamp-in absolute -top-1 -right-3 rotate-[-8deg] border-2 border-grass bg-void/80 px-2 py-0.5 font-display text-[11px] font-bold tracking-[0.14em] text-grass uppercase">
            Release Ready
          </div>
        )}
        {!shipped && !ready && (
          <div className="stamp-in absolute -top-1 -right-3 rotate-[-8deg] border-2 border-amber/80 bg-void/80 px-2 py-0.5 font-display text-[11px] font-bold tracking-[0.14em] text-amber uppercase">
            Not Ready
          </div>
        )}
      </div>

      <div className="mt-4 flex w-full items-center justify-between border-t border-line pt-3 font-mono text-[10.5px] tracking-[0.08em] text-dim uppercase">
        <span>Production Readiness Score™</span>
        <span className="tabular-nums">
          {auditedAt
            ? t("dial.audit.last", {
                time: new Date(auditedAt).toLocaleTimeString(intl, { hour12: false }),
              })
            : t("dial.audit.none")}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Category bars                                                       */
/* ------------------------------------------------------------------ */

export function CategoryBars({
  scores,
  items,
}: {
  scores: Record<string, number>;
  items: AuditItemRow[];
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      {CATEGORIES.map((c, idx) => {
        const v = scores[c.key] ?? 0;
        const tone = v >= 90 ? "bg-grass" : v >= 60 ? "bg-amber" : "bg-ember";
        const toneText =
          v >= 90 ? "text-grass" : v >= 60 ? "text-amber" : "text-ember";
        const word =
          v >= 100 ? "DONE" : v >= 90 ? "SOLID" : v >= 60 ? "PARTIAL" : "LOW";
        const count = items.filter((i) => i.category === c.key).length;
        return (
          <div key={c.key} className="group">
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className="font-display text-[13px] font-semibold tracking-[0.04em]">
                <span className="mr-2 font-mono text-[10px] text-dim">
                  0{idx + 1}
                </span>
                {c.label}
              </span>
              <span className="flex items-baseline gap-2">
                <span className={`font-mono text-[10px] font-semibold tracking-[0.12em] ${toneText}`}>
                  {word}
                </span>
                <span className="w-9 text-right font-mono text-sm font-bold tabular-nums group-hover:text-ink">
                  {v}
                </span>
              </span>
            </div>
            <div className="relative h-2 overflow-hidden border border-line bg-[#0a0f16]">
              <div
                className={`absolute inset-y-0 left-0 ${tone}`}
                style={{
                  width: `${v}%`,
                  transition: "width 0.9s cubic-bezier(0.16,1,0.3,1)",
                  boxShadow: v > 0 ? `0 0 12px ${v >= 90 ? "#3FDC9755" : v >= 60 ? "#FFB22455" : "#FF5D5D55"}` : undefined,
                }}
              />
              {/* segment notches */}
              <div className="pointer-events-none absolute inset-0 flex">
                {Array.from({ length: 10 }).map((_, i) => (
                  <span key={i} className="h-full flex-1 border-r border-void/70 last:border-0" />
                ))}
              </div>
            </div>
            <div className="mt-1 font-mono text-[9.5px] tracking-[0.08em] text-dim uppercase">
              {t("dial.category.count", { count, weight: c.weight })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Technical debt monitor                                              */
/* ------------------------------------------------------------------ */

export function DebtMonitor({
  records,
  open,
}: {
  records: { sprint: number; value: number }[];
  open: number;
}) {
  const { t } = useI18n();
  const shown = useTween(open);
  const W = 340;
  const H = 140;
  const PAD = { l: 26, r: 16, t: 18, b: 26 };

  const points = [...records, { sprint: (records.at(-1)?.sprint ?? 17) + 1, value: open, live: true }];
  const maxV = Math.max(20, ...points.map((p) => p.value));
  const x = (i: number) =>
    PAD.l + (i / Math.max(1, points.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) =>
    PAD.t + (1 - v / maxV) * (H - PAD.t - PAD.b);

  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.value)}`).join(" ");
  const area = `${path} L${x(points.length - 1)},${H - PAD.b} L${x(0)},${H - PAD.b} Z`;

  return (
    <div className="px-5 py-5">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <div className="font-mono text-[10px] tracking-[0.18em] text-dim uppercase">
            {t("dial.debt.open")}
          </div>
          <div
            className={`font-display text-4xl font-bold tabular-nums ${
              open === 0 ? "text-grass" : "text-ember"
            }`}
          >
            {shown}
          </div>
        </div>
        <div className="text-right font-mono text-[10px] leading-relaxed text-dim uppercase">
          <div>
            {t("dial.debt.target")} <span className="text-grass">0</span>
          </div>
          <div>{t("dial.debt.measure")}</div>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {/* grid */}
        {[0.25, 0.5, 0.75].map((g) => (
          <line
            key={g}
            x1={PAD.l}
            x2={W - PAD.r}
            y1={PAD.t + g * (H - PAD.t - PAD.b)}
            y2={PAD.t + g * (H - PAD.t - PAD.b)}
            stroke="#1d2836"
            strokeDasharray="3 4"
          />
        ))}
        <defs>
          <linearGradient id="debtFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF5D5D" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#FF5D5D" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#debtFill)" />
        <path
          d={path}
          fill="none"
          stroke="#FF5D5D"
          strokeWidth="2"
          strokeLinejoin="round"
          style={{ filter: "drop-shadow(0 0 6px #FF5D5D55)" }}
        />
        {points.map((p, i) => (
          <g key={i}>
            <circle
              cx={x(i)}
              cy={y(p.value)}
              r={(p as { live?: boolean }).live ? 4.5 : 3.2}
              fill={(p as { live?: boolean }).live ? "#FFB224" : "#0b1017"}
              stroke={(p as { live?: boolean }).live ? "#FFB224" : "#FF5D5D"}
              strokeWidth="2"
              className={(p as { live?: boolean }).live ? "glow-pulse" : ""}
            />
            <text
              x={x(i)}
              y={y(p.value) - 9}
              textAnchor="middle"
              fill={(p as { live?: boolean }).live ? "#FFB224" : "#8ca0b3"}
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {p.value}
            </text>
            <text
              x={x(i)}
              y={H - 8}
              textAnchor="middle"
              fill="#5c7189"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              S{p.sprint}
            </text>
          </g>
        ))}
      </svg>

      <p className="mt-3 border-t border-line pt-3 font-mono text-[10.5px] leading-relaxed text-dim">
        {t("dial.debt.note")}
      </p>
    </div>
  );
}

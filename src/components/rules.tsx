"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { API_ENDPOINTS, MCP_TOOLS } from "@/lib/ops";
import {
  RELEASE_TRUST_SIGNALS,
  buildDoneKeys,
  computeReleaseTrust,
} from "@/lib/trust";
import type { DenialRow } from "@/lib/types";
import { IconCheck, IconCross, IconTerminal } from "./icons";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/dictionary";

/* ------------------------------------------------------------------ */
/* Personas + AI rules                                                 */
/* ------------------------------------------------------------------ */

const PERSONAS: {
  role: string;
  quoteKey: MessageKey;
  permission: string;
  cls: string;
}[] = [
  {
    role: "Builder",
    quoteKey: "rules.persona.builder",
    permission: "CREATE",
    cls: "border-sky/50 text-sky bg-sky/10",
  },
  {
    role: "Architect",
    quoteKey: "rules.persona.architect",
    permission: "CREATE",
    cls: "border-sky/50 text-sky bg-sky/10",
  },
  {
    role: "Reviewer",
    quoteKey: "rules.persona.reviewer",
    permission: "FLAG",
    cls: "border-amber/50 text-amber bg-amber/10",
  },
  {
    role: "Customer",
    quoteKey: "rules.persona.customer",
    permission: "ASK",
    cls: "border-pink-400/50 text-pink-300 bg-pink-400/10",
  },
  {
    role: "FinishOps",
    quoteKey: "rules.persona.finishopops",
    permission: "COMPLETE",
    cls: "border-grass/50 text-grass bg-grass/10",
  },
];

const CUSTOMER_RULES: MessageKey[] = [
  "rules.customer.rule1",
  "rules.customer.rule2",
  "rules.customer.rule3",
  "rules.customer.rule4",
];

export function RulesPanel({
  denials,
  onDeny,
  denying,
}: {
  denials: DenialRow[];
  onDeny: (request: string) => void;
  denying: boolean;
}) {
  const { t, intl } = useI18n();
  const [text, setText] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || denying) return;
    onDeny(text.trim());
    setText("");
  };

  return (
    <div className="grid gap-6 px-5 py-5 lg:grid-cols-[1fr_1.15fr]">
      {/* personas */}
      <div>
        <div className="mb-3 font-mono text-[10px] tracking-[0.16em] text-dim uppercase">
          {t("rules.matrixTitle")}
        </div>
        <ul className="flex flex-col gap-2">
          {PERSONAS.map((p) => {
            const highlight = p.role === "FinishOps"
              ? "border-grass/40 bg-grass/[0.05]"
              : p.role === "Customer"
                ? "border-pink-400/40 bg-pink-400/[0.05]"
                : "border-line bg-panel2/40 hover:border-line2";
            return (
              <li
                key={p.role}
                className={`flex items-center gap-3 border px-3 py-2.5 transition-colors ${highlight}`}
              >
                <span className="w-20 font-display text-[13px] font-bold tracking-[0.03em]">
                  {p.role}
                  {p.role === "Customer" && (
                    <span className="ml-1 font-mono text-[8px] font-semibold tracking-[0.1em] text-pink-300 uppercase">
                      ext
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-mut italic">
                  “{t(p.quoteKey)}”
                </span>
                <span
                  className={`border px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-[0.14em] ${p.cls}`}
                >
                  {p.permission}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="mt-3 border-l-2 border-pink-400/80 bg-pink-400/[0.04] p-2.5 pl-3">
          <div className="mb-1 font-mono text-[9.5px] tracking-[0.18em] text-pink-300 uppercase">
            {/* customer voice */}
          </div>
          <ul className="flex flex-col gap-1 font-mono text-[10.5px] leading-relaxed text-mut">
            {CUSTOMER_RULES.map((key) => (
              <li key={key} className="flex gap-2">
                <span className="text-pink-300">▸</span> <span>{t(key)}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-3 border-l-2 border-amber pl-3 font-mono text-[10.5px] leading-relaxed text-mut">
          {t("rules.summary")}
        </p>
      </div>

      {/* request simulator + denial feed */}
      <div className="flex flex-col">
        <div className="mb-3 font-mono text-[10px] tracking-[0.16em] text-dim uppercase">
          {t("rules.simTitle")}
        </div>
        <form onSubmit={submit} className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("rules.placeholder")}
            className="min-w-0 flex-1 border border-line bg-[#0a0f16] px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim/70 focus:border-amber focus:outline-none"
          />
          <button type="submit" disabled={denying} className="btn-ops">
            {denying ? "…" : t("rules.send")}
          </button>
        </form>

        <ul className="mt-3 flex max-h-56 flex-col gap-2 overflow-y-auto pr-1">
          {denials.map((d) => (
            <li
              key={d.id}
              className="rise-in border border-line bg-panel2/40 px-3 py-2.5"
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 shrink-0 text-ember">
                  <IconCross size={12} />
                </span>
                <div className="min-w-0">
                  <div className="text-[12.5px] text-ink">
                    “{d.request}”
                    <span className="stamp-in ml-2 inline-block rotate-[-4deg] border border-ember px-1 py-px align-middle font-display text-[9px] font-bold tracking-[0.16em] text-ember uppercase">
                      Denied
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10.5px] text-mut">
                    <span className="text-grass">finishops:</span> {d.quote}
                  </div>
                  <div className="mt-0.5 font-mono text-[9px] tracking-[0.08em] text-dim uppercase">
                    {new Date(d.createdAt).toLocaleTimeString(intl, { hour12: false })}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* MCP tools + API surface                                             */
/* ------------------------------------------------------------------ */

export function McpPanel({
  onInvoke,
  invoked,
}: {
  onInvoke: (tool: string) => void;
  invoked: string | null;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-6 px-5 py-5 lg:grid-cols-2">
      <div>
        <div className="mb-3 flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-dim uppercase">
          <IconTerminal size={12} className="text-amber" />
          {t("rules.mcpTitle")}
        </div>
        <ul className="flex flex-col gap-1.5">
          {MCP_TOOLS.map((t) => (
            <li key={t.name}>
              <button
                onClick={() => onInvoke(t.name)}
                className={`group flex w-full items-center gap-3 border px-3 py-2 text-left transition-all ${
                  invoked === t.name
                    ? "border-amber bg-amber/10"
                    : "border-line bg-panel2/40 hover:border-amber/60 hover:bg-panel2"
                }`}
              >
                <span className="font-mono text-[12px] font-semibold text-amber group-hover:text-ink">
                  {t.name}
                </span>
                <span className="ml-auto hidden truncate font-mono text-[9.5px] tracking-[0.04em] text-dim sm:block">
                  {t.desc}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <div className="mb-3 font-mono text-[10px] tracking-[0.16em] text-dim uppercase">
          HTTP API
        </div>
        <ul className="flex flex-col gap-1.5">
          {API_ENDPOINTS.map((e) => (
            <li
              key={e.path + e.method}
              className="flex items-center gap-3 border border-line bg-panel2/40 px-3 py-2 transition-colors hover:border-line2"
            >
              <span
                className={`w-12 border px-1 py-0.5 text-center font-mono text-[9.5px] font-bold tracking-[0.1em] ${
                  e.method === "POST"
                    ? "border-amber/60 bg-amber/10 text-amber"
                    : "border-sky/60 bg-sky/10 text-sky"
                }`}
              >
                {e.method}
              </span>
              <span className="font-mono text-[12px] text-ink">
                /api{e.path}
              </span>
              <span className="ml-auto truncate font-mono text-[9.5px] text-dim">
                {e.desc}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 font-mono text-[10px] leading-relaxed text-dim">
          {t("rules.mcpNote")}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Manifesto                                                           */
/* ------------------------------------------------------------------ */


/* ------------------------------------------------------------------ */
/* Release Trust — rule-based now, optimizable with real telemetry later */
/* ------------------------------------------------------------------ */

/* animated number tween */
function AnimatedPct({ target, tone }: { target: number; tone: string }) {
  const [shown, setShown] = useState(target);
  const ref = useRef(target);

  useEffect(() => {
    const from = ref.current;
    const to = target;
    if (from === to) { setShown(to); return; }
    ref.current = to;
    let raf = 0;
    const t0 = performance.now();
    const dur = 700;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(from + (to - from) * e));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return (
    <span className={`font-display text-[48px] font-bold leading-none tabular-nums ${tone}`}>
      {shown}
      <span className="text-[26px] text-mut">%</span>
    </span>
  );
}

/* delta flash */
function DeltaBadge({ delta }: { delta: number }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (delta === 0) return;
    setVisible(true); // eslint-disable-line react-hooks/set-state-in-effect
    const t = setTimeout(() => setVisible(false), 2800);
    return () => clearTimeout(t);
  }, [delta]);
  if (!visible || delta === 0) return null;
  return (
    <span className="rise-in inline-flex items-center gap-1 border border-grass/60 bg-grass/10 px-2 py-0.5 font-mono text-[11px] font-bold text-grass">
      ▲ +{delta}%
    </span>
  );
}

/* radial arc gauge */
function ConfidenceGauge({ pct, color }: { pct: number; color: string }) {
  const R = 42;
  const C = 2 * Math.PI * R;
  return (
    <svg width={100} height={100} viewBox="0 0 100 100">
      <circle cx="50" cy="50" r={R} fill="none" stroke="#1d2836" strokeWidth="7" />
      <circle
        cx="50" cy="50" r={R} fill="none"
        stroke={color} strokeWidth="7" strokeLinecap="butt"
        strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)}
        transform="rotate(-90 50 50)"
        style={{ transition: "stroke-dashoffset 0.7s cubic-bezier(0.16,1,0.3,1), stroke 0.5s", filter: `drop-shadow(0 0 8px ${color}44)` }}
      />
    </svg>
  );
}

type HistoryEntry = { label: string; from: number; to: number; ts: number };

export function CustomerInterview({
  items,
  tasks,
  shipped,
}: {
  items: { key: string; completeness: number }[];
  tasks: { auditKey: string; targets: string; status: string }[];
  shipped: boolean;
}) {
  const { t } = useI18n();
  const done = buildDoneKeys(items, tasks);
  const pct = computeReleaseTrust(done, shipped);

  const prevPct = useRef(pct);
  const previousSignalIds = useRef(
    new Set(
      RELEASE_TRUST_SIGNALS
        .filter((s) => s.doneKeys.every((k) => done.has(k)))
        .map((s) => s.id),
    ),
  );
  const [delta, setDelta] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    const completedNow = RELEASE_TRUST_SIGNALS.filter((s) =>
      s.doneKeys.every((k) => done.has(k)),
    );
    const completedIds = new Set(completedNow.map((s) => s.id));

    if (pct !== prevPct.current) {
      const diff = pct - prevPct.current;
      setDelta(diff > 0 ? diff : 0);

      const newlyClosed = completedNow.filter(
        (signal) => !previousSignalIds.current.has(signal.id),
      );

      if (diff > 0 && newlyClosed.length > 0) {
        setHistory((h) => [
          {
            label: newlyClosed.map((s) => s.label).join(" + "),
            from: prevPct.current,
            to: pct,
            ts: Date.now(),
          },
          ...h.slice(0, 5),
        ]);
      }

      prevPct.current = pct;
    }

    previousSignalIds.current = completedIds;
  }, [pct, done]);

  const effectivePct = shipped ? 100 : pct;
  const color =
    effectivePct >= 80 ? "#3FDC97" :
    effectivePct >= 40 ? "#FFB224" :
    "#f9a8d4";
  const tone =
    effectivePct >= 80 ? "text-grass" :
    effectivePct >= 40 ? "text-amber" :
    "text-pink-300";
  const completedSignals = RELEASE_TRUST_SIGNALS.filter((s) =>
    s.doneKeys.every((k) => done.has(k)),
  );
  const openSignals = RELEASE_TRUST_SIGNALS.filter(
    (s) => !s.doneKeys.every((k) => done.has(k)),
  );
  const openCount = openSignals.length;
  const topContributors = (completedSignals.length > 0
    ? completedSignals
    : openSignals
  )
    .slice()
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4);

  return (
    <div className="flex h-full flex-col">
      {/* gauge row */}
      <div className="flex items-center gap-4 border-b border-line bg-panel2/40 px-5 py-4">
        <div className="relative flex items-center justify-center">
          <ConfidenceGauge pct={effectivePct} color={color} />
          <div className="absolute">
            <AnimatedPct target={effectivePct} tone={tone} />
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="font-mono text-[9px] tracking-[0.2em] text-pink-300 uppercase">
            Release Trust
          </div>
          <div className="flex items-center gap-2 min-h-[22px]">
            <DeltaBadge delta={delta} />
          </div>
          <div className="font-mono text-[10px] leading-snug text-mut">
            {shipped ? t("rules.trust.shipped")
             : effectivePct >= 80 ? t("rules.trust.high")
             : effectivePct >= 40 ? t("rules.trust.mid")
             : t("rules.trust.low")}
          </div>
          <div className="h-1.5 w-full overflow-hidden border border-line bg-[#0a0f16]">
            <div
              className={effectivePct >= 80 ? "h-full bg-grass" : effectivePct >= 40 ? "h-full bg-amber" : "h-full bg-pink-400"}
              style={{ width: `${effectivePct}%`, transition: "width 0.7s cubic-bezier(0.16,1,0.3,1)" }}
            />
          </div>
        </div>
      </div>

      {/* top contributors */}
      <div className="border-b border-line px-4 py-2.5">
        <div className="mb-2 font-mono text-[9px] tracking-[0.18em] text-dim uppercase">
          {completedSignals.length > 0
            ? t("rules.trust.topDone")
            : t("rules.trust.topOpen")}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {topContributors.map((signal) => {
            const doneSignal = signal.doneKeys.every((k) => done.has(k));
            return (
              <div
                key={signal.id}
                className={`group/reason relative flex items-center gap-1.5 border px-2 py-1 font-mono text-[9.5px] ${
                  doneSignal
                    ? "border-grass/40 bg-grass/[0.05] text-grass"
                    : "border-line bg-panel2/40 text-amber"
                }`}
              >
                <span className="font-bold">+{signal.weight}</span>
                <span className="truncate">{signal.label}</span>
                <span className="pointer-events-none absolute left-0 bottom-full z-20 mb-2 hidden w-56 border border-line2 bg-[#0a0f16] p-2 shadow-xl shadow-black/40 group-hover/reason:block">
                  <span className="mb-1 block font-mono text-[9px] font-bold tracking-[0.16em] text-amber uppercase">
                    {t("rules.trust.reason")}
                  </span>
                  {signal.reasons.map((reason) => (
                    <span key={reason} className="block font-mono text-[9.5px] leading-relaxed text-mut">
                      ✓ {reason}
                    </span>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* impact history */}
      {history.length > 0 && (
        <div className="border-b border-line px-4 py-2.5">
          <div className="mb-1.5 font-mono text-[9px] tracking-[0.2em] text-dim uppercase">
            {t("rules.trust.impact")}
          </div>
          <ul className="flex flex-col gap-1">
            {history.map((h, i) => (
              <li key={h.ts} className={`flex items-center gap-2 font-mono text-[10.5px] ${i === 0 ? "rise-in" : ""}`}>
                <span className="h-1 w-1 shrink-0 rounded-full bg-grass" />
                <span className="min-w-0 flex-1 truncate text-mut">{h.label}</span>
                <span className="ml-auto flex items-center gap-1 text-grass">
                  <span className="text-dim tabular-nums">{h.from}%</span>
                  <span className="text-dim">→</span>
                  <span className="font-bold tabular-nums">{h.to}%</span>
                  <span className="font-bold">▲+{h.to - h.from}%</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* signals list */}
      <div className="flex-1 overflow-y-auto">
        <ul className="divide-y divide-line/60">
          {RELEASE_TRUST_SIGNALS.map((s) => {
            const signalDone = s.doneKeys.every((k) => done.has(k)) || shipped;
            return (
              <li
                key={s.label}
                className={`group flex items-center gap-3 px-4 py-2.5 transition-all duration-300 ${signalDone ? "bg-grass/[0.04]" : "hover:bg-panel2/60"}`}
              >
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center border transition-all duration-200 ${signalDone ? "border-grass bg-grass text-[#06231a]" : "border-line2"}`}>
                  {signalDone && <IconCheck size={10} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`font-display text-[12.5px] font-semibold transition-colors ${signalDone ? "text-grass" : "text-ink"}`}>
                    {s.label}
                  </div>
                  <div className="mt-px font-mono text-[9px] tracking-[0.04em]">
                    {signalDone ? (
                      <span className="text-dim italic">{s.doneNote}</span>
                    ) : (
                      <>
                        <span className="text-ember/70 line-through">{s.before}</span>
                        <span className="mx-1 text-dim">→</span>
                        <span className="text-mut">{s.after}</span>
                      </>
                    )}
                  </div>
                  <div className="mt-1 hidden font-mono text-[9px] leading-relaxed text-mut/90 group-hover:block">
                    {s.impactNote}
                  </div>
                </div>
                <span className="group/reason relative shrink-0">
                  <span className={`inline-flex border px-1.5 py-px font-mono text-[9.5px] font-bold transition-all ${signalDone ? "border-grass/50 bg-grass/10 text-grass" : "border-line2 text-dim"}`}>
                    {signalDone ? "✓" : `+${s.weight}%`}
                  </span>
                  <span className="pointer-events-none absolute right-0 bottom-full z-20 mb-2 hidden w-52 border border-line2 bg-[#0a0f16] p-2 shadow-xl shadow-black/40 group-hover/reason:block">
                    <span className="mb-1 block font-mono text-[9px] font-bold tracking-[0.16em] text-amber uppercase">
                      {t("rules.trust.reason")}
                    </span>
                    {s.reasons.map((reason) => (
                      <span key={reason} className="block font-mono text-[9.5px] leading-relaxed text-mut">
                        ✓ {reason}
                      </span>
                    ))}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* footer */}
      <div className="flex items-center gap-2 border-t border-line bg-panel2/50 px-4 py-2.5">
        <span className={`font-mono text-[10px] font-bold tracking-[0.14em] uppercase ${effectivePct >= 100 || shipped ? "text-grass" : "text-pink-300"}`}>
          {effectivePct >= 100 || shipped
            ? t("rules.trust.ready")
            : t("rules.trust.missingSignals", { count: openCount })}
        </span>
        <span className="hidden font-mono text-[9px] tracking-[0.12em] text-dim uppercase sm:inline">
          rule-based weights · telemetry-ready
        </span>
        <span className="ml-auto rotate-[-1.5deg] border border-pink-300/60 px-2 py-0.5 font-display text-[9.5px] font-bold tracking-[0.14em] text-pink-300 uppercase">
          {t("rules.trust.stamp")}
        </span>
      </div>
    </div>
  );
}


export function Manifesto({ shipped }: { shipped: boolean }) {
  const { t } = useI18n();
  return (
    <footer className="relative mt-16 border-t border-line">
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6">
        <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="font-display text-[clamp(26px,4vw,46px)] leading-[1.08] font-bold tracking-[0.01em]">
              Ideas are optional.
              <br />
              <span className="text-amber">Releases are mandatory.</span>
            </p>
            <p className="mt-4 font-display text-[clamp(15px,1.6vw,19px)] leading-snug font-semibold text-mut">
              Ideas are cheap —{" "}
              <span className="text-ink">finished products build companies.</span>
            </p>
            <p className="mt-4 max-w-lg text-[13.5px] leading-relaxed text-mut">
              {t("rules.manifesto.body")}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {[
                "No new features",
                "Ship what you started",
                "Scope: locked",
                t("rules.manifesto.chip4"),
              ].map((chip) => (
                <span
                  key={chip}
                  className="border border-line2 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.14em] text-mut uppercase transition-colors hover:border-amber hover:text-amber"
                >
                  {chip}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-start gap-3 lg:items-end">
            <div
              className={`stamp-in rotate-[-6deg] border-[3px] px-5 py-2.5 font-display text-xl font-bold tracking-[0.2em] uppercase ${
                shipped
                  ? "border-grass text-grass"
                  : "border-amber/80 text-amber"
              }`}
            >
              {shipped ? t("rules.manifesto.stampDone") : t("rules.manifesto.stampOpen")}
            </div>
            <div className="font-mono text-[10px] tracking-[0.14em] text-dim uppercase">
              PRD-0001 · FinishOps™ · v1.0.0
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-5 font-mono text-[10px] tracking-[0.1em] text-dim uppercase">
          <span>{t("rules.manifesto.footer1")}</span>
          <span className="hidden sm:inline text-dim/50">◆</span>
          <span>{t("rules.manifesto.footer2")}</span>
          <span className="hidden sm:inline text-dim/50">◆</span>
          <span>{t("rules.manifesto.footer3")}</span>
          <span className="ml-auto">© 2026 FinishOps™</span>
        </div>
      </div>
    </footer>
  );
}

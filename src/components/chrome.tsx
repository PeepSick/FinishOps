"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Snapshot } from "@/lib/types";
import { computeReleaseTrustFromState } from "@/lib/trust";
import { useI18n } from "@/i18n/client";
import { LanguageSwitcher } from "./LanguageSwitcher";
import {
  IconAlert,
  IconBolt,
  IconCheck,
  IconCross,
  IconLock,
  IconMoon,
  IconReset,
  IconShip,
  Wordmark,
} from "./icons";

/* ------------------------------------------------------------------ */
/* Scroll reveal                                                       */
/* ------------------------------------------------------------------ */

export function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal ${inView ? "is-in" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Panel with corner ticks                                             */
/* ------------------------------------------------------------------ */

export function Panel({
  index,
  title,
  right,
  children,
  className = "",
  id,
}: {
  index: string;
  title: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={`tick-panel border border-line bg-panel/85 backdrop-blur-[2px] ${className}`}
    >
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <h2 className="font-mono text-[11px] font-medium tracking-[0.14em] text-mut uppercase">
          <span className="text-amber">{index}</span>
          <span className="mx-2 text-dim">{"//"}</span>
          {title}
        </h2>
        {right}
      </header>
      <div className="relative">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

export interface ToastItem {
  id: number;
  kind: "ok" | "err" | "info";
  msg: string;
}

export function Toasts({
  toasts,
  dismiss,
}: {
  toasts: ToastItem[];
  dismiss: (id: number) => void;
}) {
  const { t: translate } = useI18n();
  return (
    <div className="pointer-events-none fixed top-16 right-4 z-50 flex w-[344px] max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rise-in pointer-events-auto flex items-start gap-2.5 border px-3 py-2.5 font-mono text-[11px] leading-snug shadow-lg shadow-black/40 ${
            t.kind === "ok"
              ? "border-grass/50 bg-[#0b1f17] text-grass"
              : t.kind === "err"
                ? "border-ember/50 bg-[#241014] text-ember"
                : "border-sky/50 bg-[#0b1a24] text-sky"
          }`}
        >
          <span className="mt-[1px] shrink-0">
            {t.kind === "ok" ? (
              <IconCheck size={13} />
            ) : t.kind === "err" ? (
              <IconAlert size={13} />
            ) : (
              <IconShip size={13} />
            )}
          </span>
          <span className="flex-1">{t.msg}</span>
          <button
            onClick={() => dismiss(t.id)}
            className="shrink-0 opacity-50 transition-opacity hover:opacity-100"
            aria-label={translate("chrome.close")}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Top bar                                                             */
/* ------------------------------------------------------------------ */

export function TopBar({
  snap,
  scanning,
  autoFinishing,
  onReset,
  username,
  onLogout,
}: {
  snap: Snapshot | null;
  scanning: boolean;
  autoFinishing: boolean;
  onReset: () => void;
  username?: string;
  onLogout?: () => void;
}) {
  const { t, intl } = useI18n();
  const [clock, setClock] = useState("--:--:--");
  useEffect(() => {
    const tickClock = () =>
      setClock(
        new Date().toLocaleTimeString(intl, {
          hour12: false,
          timeZone: "UTC",
        }) + " UTC",
      );
    tickClock();
    const id = setInterval(tickClock, 1000);
    return () => clearInterval(id);
  }, [intl]);

  const busy = scanning || autoFinishing;
  const shipped = !!snap?.project.shippedAt;
  const trustScore = snap
    ? computeReleaseTrustFromState({
        items: snap.items,
        tasks: snap.tasks,
        shipped,
      }).score
    : 0;

  return (
    <div className="sticky top-0 z-40 border-b border-line bg-void/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 py-2.5 sm:px-6">
        <a href="#top" className="flex items-center gap-2.5">
          <Wordmark />
          <span className="font-display text-[15px] font-bold tracking-[0.08em]">
            FINISH<span className="text-amber">OPS</span>
            <span className="align-super text-[9px] text-dim">™</span>
          </span>
        </a>

        <span className="hidden font-mono text-[10px] tracking-[0.14em] text-dim uppercase md:inline">
          Autonomous Release Engineer
        </span>

        <div className="ml-auto flex items-center gap-2.5">
          {/* agent status — Builder sleeps, FinishOps works */}
          <div className="hidden items-stretch border border-line bg-panel md:flex">
            <span className="flex items-center gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-[0.08em] uppercase">
              <IconMoon size={11} className="text-dim" />
              <span className="text-mut">Builder</span>
              <span className="flex items-center gap-1 text-dim">
                <span className="h-1 w-1 rounded-full bg-dim/70" />
                Sleeping
                <span className="zz ml-0.5 text-dim">
                  z<span className="zz2">Z</span>
                </span>
              </span>
            </span>
            <span className="flex items-center gap-1.5 border-l border-line bg-panel2/60 px-2.5 py-1 font-mono text-[10px] tracking-[0.08em] uppercase">
              <IconBolt
                size={11}
                className={busy ? "text-amber" : "text-grass"}
              />
              <span className="text-mut">FinishOps</span>
              <span
                className={`flex items-center gap-1 font-bold ${
                  busy ? "text-amber" : "text-grass"
                }`}
              >
                <span
                  className={`h-1 w-1 rounded-full ${
                    busy ? "pulse-dot bg-amber" : "bg-grass"
                  }`}
                />
                {busy ? "Working" : "Active"}
              </span>
            </span>
          </div>

          {snap && (
            <span className="hidden items-center gap-2 border border-line bg-panel px-2.5 py-1 font-mono text-[11px] text-mut xl:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-sky" />
              {snap.project.repo}
              <span className="text-dim">·</span>
              <span className="text-dim">main</span>
            </span>
          )}

          {snap && (
            <div className="hidden items-stretch border border-line bg-panel lg:flex">
              <span className="flex items-baseline gap-1.5 px-2 py-1 font-mono text-[10px] uppercase">
                <span className="text-dim">Release Readiness</span>
                <span className="font-bold text-amber tabular-nums">{snap.scores.overall}</span>
              </span>
              <span className="flex items-baseline gap-1.5 border-l border-line px-2 py-1 font-mono text-[10px] uppercase">
                <span className="text-dim">Release Trust</span>
                <span className={`font-bold tabular-nums ${trustScore >= 80 ? "text-grass" : trustScore >= 40 ? "text-amber" : "text-pink-300"}`}>{trustScore}</span>
              </span>
            </div>
          )}

          <span
            className={`flex items-center gap-2 border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase ${
              shipped
                ? "border-grass/60 bg-grass/10 text-grass"
                : busy
                  ? "border-amber/60 bg-amber/10 text-amber"
                  : "border-line2 bg-panel text-mut"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                shipped ? "bg-grass" : busy ? "pulse-dot bg-amber" : "bg-dim"
              }`}
            />
            {shipped ? "Shipped" : busy ? "Working" : snap?.ready ? "Release Ready" : "Finishing"}
          </span>

          <span className="hidden border border-line bg-panel px-2.5 py-1 font-mono text-[11px] text-mut tabular-nums lg:inline">
            {clock}
          </span>

          {username && (
            <span className="hidden items-center gap-1.5 border border-line bg-panel px-2.5 py-1 font-mono text-[10px] text-mut lg:flex">
              <IconLock size={11} className="text-grass" />
              {username}
            </span>
          )}

          <LanguageSwitcher />

          {onLogout && (
            <button
              onClick={onLogout}
              className="btn-ops !px-2.5"
              title={t("chrome.logoutTitle")}
            >
              <IconCross size={12} />
              <span className="hidden sm:inline">{t("chrome.logout")}</span>
            </button>
          )}

          <button
            onClick={onReset}
            className="btn-ops !px-2.5"
            title={t("chrome.resetTitle")}
          >
            <IconReset size={12} />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Metrics ticker                                                      */
/* ------------------------------------------------------------------ */

export function Ticker({ snap }: { snap: Snapshot | null }) {
  const { t } = useI18n();
  if (!snap) return null;
  const openTasks = snap.tasks.filter((t) => t.status !== "done").length;
  const metrics: { k: string; v: string; tone?: string }[] = [
    { k: "Production Readiness", v: `${snap.scores.overall}`, tone: snap.scores.overall >= 80 ? "text-grass" : "text-amber" },
    { k: "Finish Queue", v: t("chrome.tickerJobs", { count: openTasks }), tone: openTasks > 0 ? "text-amber" : "text-grass" },
    { k: "Open TODO Debt", v: `${snap.debt.open}`, tone: snap.debt.open > 0 ? "text-ember" : "text-grass" },
    { k: "Test Coverage", v: `${snap.scores.categories.tests}%` },
    { k: "Doc Coverage", v: `${snap.scores.categories.documentation}%` },
    { k: "Security", v: `${snap.scores.categories.security}%` },
    { k: "Release Freq", v: snap.releases.length > 0 ? "1 / sprint" : "0 / sprint" },
    { k: "Denied Requests", v: `${snap.denials.length}`, tone: "text-ember" },
    { k: "Status", v: snap.project.shippedAt ? "SHIPPED" : snap.ready ? "RELEASE READY" : "IN PROGRESS" },
  ];

  const track = (key: string) => (
    <div key={key} className="flex shrink-0 items-center">
      {metrics.map((m, i) => (
        <span
          key={i}
          className="flex items-center gap-3 px-5 font-mono text-[10.5px] tracking-[0.1em] whitespace-nowrap uppercase"
        >
          <svg width="6" height="6" viewBox="0 0 8 8" className="text-amber/70">
            <path d="M4 0 8 4 4 8 0 4Z" fill="currentColor" />
          </svg>
          <span className="text-dim">{m.k}</span>
          <span className={`font-semibold ${m.tone ?? "text-ink"}`}>{m.v}</span>
        </span>
      ))}
    </div>
  );

  return (
    <div className="overflow-hidden border-b border-line bg-panel/60">
      <div className="ticker-track flex w-max" style={{ "--tw": "auto" } as CSSProperties}>
        {track("a")}
        {track("b")}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/icons";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/dictionary";

// ============================================================================
// Intro — public landing + login/registration (P0-5)
// page.tsx renders this when there is no session. Style tokens match the
// existing theme (bg-void / text-amber / tick-panel / btn-ops).
// ============================================================================

type Mode = "login" | "register";
type PaidPlan = "pro";

// Short messages shown on Stripe return (?billing=…).
const BILLING_MESSAGES: Record<string, { kind: "ok" | "err"; key: MessageKey }> = {
  success: { kind: "ok", key: "intro.flash.success" },
  cancel: { kind: "err", key: "intro.flash.cancel" },
  pending: { kind: "err", key: "intro.flash.pending" },
  error: { kind: "err", key: "intro.flash.error" },
};

export default function Intro() {
  const { t, locale } = useI18n();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<PaidPlan | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [flash, setFlash] = useState<{ kind: "ok" | "err"; key: MessageKey } | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const FEATURES: { title: string; body: string }[] = [
    { title: t("intro.features.audit.title"), body: t("intro.features.audit.body") },
    { title: t("intro.features.dod.title"), body: t("intro.features.dod.body") },
    { title: t("intro.features.security.title"), body: t("intro.features.security.body") },
    { title: t("intro.features.badge.title"), body: t("intro.features.badge.body") },
  ];

  const PLANS: {
    id: "free" | PaidPlan;
    name: string;
    price: string;
    period: string;
    items: string[];
    cta?: boolean;
  }[] = [
    {
      id: "free",
      name: t("intro.plans.free.name"),
      price: "$0",
      period: t("intro.plans.free.period"),
      items: [
        t("intro.plans.free.item1"),
        t("intro.plans.free.item2"),
        t("intro.plans.free.item3"),
        t("intro.plans.free.item4"),
        t("intro.plans.free.item5"),
      ],
    },
    {
      id: "pro",
      name: t("intro.plans.pro.name"),
      price: "$15",
      period: t("intro.plans.pro.period"),
      items: [
        t("intro.plans.pro.item1"),
        t("intro.plans.pro.item2"),
        t("intro.plans.pro.item3"),
        t("intro.plans.pro.item4"),
        t("intro.plans.pro.item5"),
      ],
      cta: true,
    },
  ];

  // Stripe return: ?billing=success|cancel → short notice, then the URL is cleaned.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("billing");
    if (!param) return;
    const info = BILLING_MESSAGES[param];
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    if (!info) return;
    // Show after first paint: keep server HTML and client HTML identical.
    const timer = window.setTimeout(() => setFlash(info), 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Starts Stripe Checkout; takes the user to the intended destination in every case.
  async function beginCheckout(target: PaidPlan): Promise<string> {
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan: target }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; code?: string };
      if (res.ok && typeof data.url === "string") return data.url;
      if (res.status === 503 || data.code === "BILLING_NOT_CONFIGURED") return "/?billing=pending";
      return "/?billing=error";
    } catch {
      return "/?billing=error";
    }
  }

  function scrollToForm() {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    document
      .querySelector<HTMLInputElement>(
        'input[autocomplete="new-username"], input[autocomplete="username"]',
      )
      ?.focus({ preventScroll: true });
  }

  function choosePlan(next: "free" | PaidPlan) {
    if (next === "free") {
      setPlan(null);
      scrollToForm();
      return;
    }
    setPlan(next);
    setMode("register");
    setError(null);
    scrollToForm();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(mode === "login" ? "/api/auth/login" : "/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          data.error ??
            (mode === "login" ? t("intro.auth.errorLogin") : t("intro.auth.errorRegister")),
        );
        return;
      }
      // Session cookie written. If a plan was selected, go straight to Stripe; otherwise to the console.
      if (plan) {
        setRedirecting(true);
        window.location.href = await beginCheckout(plan);
        return;
      }
      window.location.href = "/";
    } catch {
      setError(t("intro.auth.errorNetwork"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div key={locale} className="flex min-h-screen flex-col bg-void">
      {/* hero / intro */}
      <header className="mx-auto flex w-full max-w-[1100px] items-center justify-between gap-3 px-6 pt-8">
        <div className="flex items-center gap-2.5">
          <Wordmark />
          <span className="font-display text-[15px] font-bold tracking-[0.08em]">
            FINISH<span className="text-amber">OPS</span>
            <span className="align-super text-[9px] text-dim">™</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-[10px] tracking-[0.18em] text-dim uppercase sm:inline">
            {t("intro.header.tagline")}
          </span>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col items-center justify-center gap-12 px-6 py-16">
        <div className="max-w-2xl text-center">
          <div className="font-mono text-[11px] tracking-[0.24em] text-amber uppercase">
            {t("intro.hero.eyebrow")}
          </div>
          <h1 className="mt-4 font-display text-[clamp(34px,5vw,60px)] leading-[1.02] font-bold tracking-[0.01em]">
            {t("intro.hero.titlePrefix")}{" "}
            <span className="text-amber">{t("intro.hero.titleAccent")}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-[14px] leading-relaxed text-mut">
            {t("intro.hero.subtitle")}
          </p>
          <img
            src="/api/badge?type=readiness"
            alt={t("intro.hero.badgeAlt")}
            className="mx-auto mt-6"
            height={20}
          />
        </div>

        {flash && (
          <div
            role="status"
            className={`w-full max-w-sm border px-4 py-3 font-mono text-[11px] leading-relaxed ${
              flash.kind === "ok"
                ? "border-grass/50 bg-grass/10 text-grass"
                : "border-ember/40 bg-[#241014] text-ember"
            }`}
          >
            {t(flash.key)}
          </div>
        )}

        {/* login / register card */}
        <form
          ref={formRef}
          onSubmit={onSubmit}
          className="tick-panel w-full max-w-sm border border-line bg-panel/85 p-6 backdrop-blur-[2px]"
        >
          <div className="mb-4 flex items-center justify-between gap-2 font-mono text-[11px] tracking-[0.14em] uppercase text-mut">
            <span className="flex items-center gap-2">
              <Wordmark size={18} />
              {mode === "login" ? t("intro.auth.login") : t("intro.auth.register")}
            </span>
            <button
              type="button"
              className="text-dim underline-offset-2 hover:text-amber hover:underline"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError(null);
              }}
            >
              {mode === "login" ? t("intro.auth.toRegister") : t("intro.auth.toLogin")}
            </button>
          </div>

          {plan && (
            <div
              role="status"
              className="mb-4 border border-amber/40 bg-amber/5 px-3 py-2 font-mono text-[10px] leading-relaxed text-amber"
            >
              {t("intro.auth.planNote")}
              <button
                type="button"
                onClick={() => setPlan(null)}
                className="mt-2 block text-dim underline underline-offset-2 hover:text-amber"
              >
                {t("intro.auth.freeContinue")}
              </button>
            </div>
          )}

          <label className="mb-1 block font-mono text-[10px] tracking-[0.12em] uppercase text-dim">
            {t("intro.auth.username")}
          </label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete={mode === "login" ? "username" : "new-username"}
            className="mb-4 w-full border border-line bg-void px-3 py-2 font-mono text-[13px] text-ink outline-none focus:border-amber"
            placeholder={
              mode === "login"
                ? t("intro.auth.usernamePlaceholderLogin")
                : t("intro.auth.usernamePlaceholderRegister")
            }
          />

          <label className="mb-1 block font-mono text-[10px] tracking-[0.12em] uppercase text-dim">
            {t("intro.auth.password")}
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            className="mb-4 w-full border border-line bg-void px-3 py-2 font-mono text-[13px] text-ink outline-none focus:border-amber"
            placeholder={
              mode === "login"
                ? t("intro.auth.passwordPlaceholderLogin")
                : t("intro.auth.passwordPlaceholderRegister")
            }
          />

          {error && (
            <div className="mb-3 border border-ember/50 bg-[#241014] px-3 py-2 font-mono text-[11px] text-ember">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-ops w-full justify-center disabled:opacity-50"
          >
            {redirecting
              ? t("intro.auth.redirecting")
              : busy
                ? t("intro.auth.verifying")
                : mode === "login"
                  ? t("intro.auth.submitLogin")
                  : t("intro.auth.submitRegister")}
          </button>

          {mode === "register" && (
            <p className="mt-3 text-center font-mono text-[10px] tracking-[0.1em] text-dim">
              {plan
                ? t("intro.auth.planFooterPro")
                : t("intro.auth.planFooterFree")}
            </p>
          )}
        </form>

        {/* features */}
        <section className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-4" id="features">
          {FEATURES.map((f) => (
            <div key={f.title} className="border border-line bg-panel/60 p-4">
              <div className="font-mono text-[11px] tracking-[0.14em] uppercase text-amber">
                {f.title}
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-mut">{f.body}</p>
            </div>
          ))}
        </section>

        {/* pricing */}
        <section className="w-full" id="pricing">
          <div className="mb-5 text-center">
            <div className="font-mono text-[11px] tracking-[0.24em] text-amber uppercase">
              {t("intro.pricing.eyebrow")}
            </div>
            <h2 className="mt-2 font-display text-[clamp(22px,3vw,32px)] font-bold">
              {t("intro.pricing.heading")}
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {PLANS.map((p) => (
              <div
                key={p.id}
                className={`flex flex-col border p-5 ${
                  p.cta || plan === p.id ? "border-amber bg-panel/85" : "border-line bg-panel/60"
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-[12px] tracking-[0.16em] uppercase text-mut">
                    {p.name}
                  </span>
                  <span className="font-display text-[28px] font-bold text-ink">{p.price}</span>
                </div>
                <span className="font-mono text-[10px] tracking-[0.1em] uppercase text-dim">
                  {p.period}
                </span>
                <ul className="mt-4 flex-1 space-y-2 text-[13px] text-mut">
                  {p.items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="text-amber">›</span>
                      {item}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  aria-pressed={p.id === "free" ? undefined : plan === p.id}
                  disabled={busy}
                  onClick={() => choosePlan(p.id)}
                  className="btn-ops mt-5 justify-center text-center disabled:opacity-50"
                >
                  {p.id === "free"
                    ? t("intro.plans.ctaStart")
                    : plan === p.id
                      ? t("intro.plans.ctaSelected", { plan: p.name })
                      : t("intro.plans.ctaChoose", { plan: p.name })}
                </button>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-4 max-w-3xl text-center font-mono text-[10px] leading-relaxed tracking-[0.12em] text-dim">
            {t("intro.pricing.note")}
          </p>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-[1100px] px-6 pb-8">
        <div className="flex items-center justify-between border-t border-line pt-4 font-mono text-[10px] tracking-[0.16em] text-dim uppercase">
          <span>{t("intro.footer.tagline")}</span>
          <a
            href="https://github.com/PeepSick/FinishOps"
            className="hover:text-amber"
            target="_blank"
            rel="noreferrer"
          >
            GitHub ↗
          </a>
        </div>
      </footer>
    </div>
  );
}

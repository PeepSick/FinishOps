"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import type { LogLine, Snapshot } from "@/lib/types";
import { TopBar, Ticker, Panel, Reveal, Toasts, type ToastItem } from "@/components/chrome";
import { ReadinessDial, CategoryBars, DebtMonitor } from "@/components/dial";
import { AuditTerminal } from "@/components/terminal";
import { FinishQueue, DoDChecklist } from "@/components/queue";
import { FinishTimeline } from "@/components/timeline";
import { ReleasePanel } from "@/components/release";
import {
  CustomerInterview,
  Manifesto,
  McpPanel,
  RulesPanel,
} from "@/components/rules";
import { GitHubPanel } from "@/components/github";
import { ShipDoctorPanel } from "@/components/ship-doctor";
import { ForgottenWorkPanel } from "@/components/forgotten";
import { NextActionBoard, PolicyStrip, RoadmapPanel } from "@/components/board";
import { DocsTreePanel } from "@/components/docstree";
import { SecurityPanel, FindingDetail } from "@/components/security";
import { MigrationAdvisorPanel, migrationPanelKey } from "@/components/migration";
import { Wordmark } from "@/components/icons";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/dictionary";
import {
  computeReleaseTrustFromState,
  impactedSignalsForTargets,
} from "@/lib/trust";
import type { SecurityFinding } from "@/lib/security/types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const scrollTo = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });

const BOOT_MESSAGE_KEYS = [
  { level: "cmd" as const, key: "console.boot.line1" as const },
  { level: "info" as const, key: "console.boot.line2" as const },
  { level: "warn" as const, key: "console.boot.line3" as const },
  { level: "info" as const, key: "console.boot.line4" as const },
  { level: "done" as const, key: "console.boot.line5" as const },
];

export default function Console({ username }: { username: string }) {
  const { t } = useI18n();
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [lines, setLines] = useState<LogLine[]>([]);
  const [scanning, setScanning] = useState(false);
  const [autoFinishing, setAutoFinishing] = useState(false);
  const [finishingId, setFinishingId] = useState<number | null>(null);
  const [lastDoneId, setLastDoneId] = useState<number | null>(null);
  const [cutting, setCutting] = useState(false);
  const [denying, setDenying] = useState(false);
  const [invoked, setInvoked] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [selectedFinding, setSelectedFinding] = useState<SecurityFinding | null>(null);
  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNext, setPwNext] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [projectSource, setProjectSource] = useState("");
  const [projectRoot, setProjectRoot] = useState<string | null>(null);
  const [projectConnected, setProjectConnected] = useState(false);
  const [projectBusy, setProjectBusy] = useState(false);
  const [browsePath, setBrowsePath] = useState("");
  const [browseParent, setBrowseParent] = useState<string | null>(null);
  const [dirList, setDirList] = useState<string[]>([]);
  const [browseBusy, setBrowseBusy] = useState(false);
  const [badgeCopied, setBadgeCopied] = useState(false);
  const [githubToken, setGithubToken] = useState("");
  const [gitlabToken, setGitlabToken] = useState("");
  const [tokenBusy, setTokenBusy] = useState(false);
  const [tokenSaved, setTokenSaved] = useState(false);
  const [credsStatus, setCredsStatus] = useState<{
    github: boolean;
    gitlab: boolean;
  }>({ github: false, gitlab: false });

  const snapRef = useRef<Snapshot | null>(null);
  const readyAnnouncedRef = useRef(false);
  useEffect(() => {
    snapRef.current = snap;
    if (!snap?.ready) readyAnnouncedRef.current = false;
  }, [snap]);

  const pushToast = useCallback((kind: ToastItem["kind"], msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const addLine = useCallback((l: LogLine) => {
    setLines((prev) => [...prev.slice(-120), l]);
  }, []);

  const getNow = useCallback(() => new Date().toTimeString().slice(0, 8), []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/";
  }, []);

  // Startup logs use the language active at mount time; the console does not restart when the language changes.
  const [bootT] = useState<typeof t>(() => t);

  /* -------------------------------------------- boot -------------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const item of BOOT_MESSAGE_KEYS) {
        if (!alive) return;
        addLine({ ts: getNow(), level: item.level, msg: bootT(item.key) });
        await sleep(220);
      }
      const res = await fetch("/api/state");
      const data = await res.json();
      if (!alive) return;
      if (data.code === "TARGET_UNAVAILABLE") {
        addLine({ ts: getNow(), level: "fail", msg: data.error });
      }
      setSnap((data.snapshot ?? data) as Snapshot);
    })();
    return () => {
      alive = false;
    };
  }, [addLine, bootT, getNow]);

  /* -------------------------------------------- project source --- */
  useEffect(() => {
    fetch("/api/project")
      .then((r) => r.json())
      .then((d: { root?: string; connected?: boolean }) => {
        setProjectConnected(!!d.connected);
        if (d.root) setProjectRoot(d.root);
      })
      .catch(() => {});
  }, []);

  /* -------------------------------------------- actions ----------- */

  const runAudit = useCallback(async () => {
    if (scanning || autoFinishing) return;
    setScanning(true);
    try {
      const res = await fetch("/api/audit", { method: "POST" });
      const data = await res.json() as { jobId?: number; log?: LogLine[]; snapshot?: Snapshot; error?: string };
      if (!res.ok) {
        pushToast("err", data.error ?? t("console.toast.auditFailed"));
        return;
      }

      // Sync mode response (legacy ?sync=true)
      if (data.log && data.snapshot) {
        for (const l of data.log) {
          addLine(l);
          await sleep(62);
        }
        setSnap(data.snapshot);
        pushToast("info", t("console.toast.auditDone", { score: data.snapshot.scores.overall }));
        return;
      }

      // Async mode — poll for completion
      if (data.jobId) {
        addLine({ ts: getNow(), level: "cmd", msg: t("console.log.scanQueued", { id: data.jobId }) });
        addLine({ ts: getNow(), level: "info", msg: t("console.log.workerWorking") });

        let completed = false;
        while (!completed) {
          await sleep(1000);
          const pollRes = await fetch("/api/jobs/" + data.jobId);
          const job = (await pollRes.json()) as { job: { status: string; logs: LogLine[] } };

          if (job.job.status === "completed" || job.job.status === "failed") {
            completed = true;
            // Replay worker logs
            for (const l of job.job.logs) {
              addLine({ ts: getNow(), level: l.level, msg: l.msg });
            }

            if (job.job.status === "completed") {
              // Fetch fresh snapshot
              const snapRes = await fetch("/api/state");
              const body = await snapRes.json();
              const snap = (body.snapshot ?? body) as Snapshot;
              setSnap(snap);
              pushToast("info", t("console.toast.auditDone", { score: snap.scores.overall }));
            } else {
              pushToast("err", t("console.toast.auditFailed"));
            }
          }
        }
      }
    } catch {
      pushToast("err", t("console.toast.auditError"));
    } finally {
      setScanning(false);
    }
  }, [scanning, autoFinishing, addLine, pushToast, getNow, t]);

  const finishOne = useCallback(
    async (taskId?: number) => {
      const beforeSnap = snapRef.current;
      const beforeTrust = beforeSnap
        ? computeReleaseTrustFromState({
            items: beforeSnap.items,
            tasks: beforeSnap.tasks,
            shipped: !!beforeSnap.project.shippedAt,
          })
        : null;

      const body = taskId ? JSON.stringify({ taskId }) : "{}";
      const res = await fetch("/api/finish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      });
      if (!res.ok) {
        const failure = (await res.json().catch(() => ({}))) as { error?: string };
        pushToast("err", failure.error ?? `HTTP ${res.status}`);
        return;
      }
      const data = (await res.json()) as {
        finished: {
          id: number;
          title: string;
          debt: number;
          auditKey: string;
          targets: string;
        } | null;
        message?: string;
        snapshot: Snapshot;
      };

      const afterTrust = computeReleaseTrustFromState({
        items: data.snapshot.items,
        tasks: data.snapshot.tasks,
        shipped: !!data.snapshot.project.shippedAt,
      });

      if (data.finished) {
        setFinishingId(data.finished.id);
        await sleep(720);
        setFinishingId(null);
        setLastDoneId(data.finished.id);
        setTimeout(() => setLastDoneId(null), 1400);
        addLine({
          ts: getNow(),
          level: "done",
          msg: `fix: ${data.finished.title} … DONE 100% (-${data.finished.debt} debt)`,
        });

        const targets = (data.finished.targets || data.finished.auditKey)
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean);
        const impacted = beforeTrust
          ? impactedSignalsForTargets(targets, beforeTrust.doneKeys)
          : [];
        const trustDelta = beforeTrust
          ? afterTrust.score - beforeTrust.score
          : 0;

        if (trustDelta > 0 && impacted.length > 0) {
          const note = impacted.map((s) => s.doneNote).join(" ");
          pushToast("ok", `+${trustDelta}% Release Trust — ${note}`);
        }
      }

      setSnap(data.snapshot);

      if (data.snapshot.ready && !data.snapshot.project.shippedAt && !readyAnnouncedRef.current) {
        readyAnnouncedRef.current = true;
        [
          "README complete",
          "Tests passed",
          "Documentation verified",
          "Release Notes generated",
          "Definition of Done reached",
        ].forEach((msg) => addLine({ ts: getNow(), level: "ok", msg: `✓ ${msg}` }));
        addLine({ ts: getNow(), level: "done", msg: "Ready to ship." });
        addLine({ ts: getNow(), level: "cmd", msg: "$ finishops release" });
      }

      return data;
    },
    [addLine, pushToast, getNow],
  );

  const finishAll = useCallback(async () => {
    const queued = snapRef.current?.tasks.filter((t) => t.status !== "done");
    if (!queued?.length || autoFinishing || scanning) return;
    setAutoFinishing(true);
    addLine({ ts: getNow(), level: "cmd", msg: t("console.log.finishQueueDraining") });
    try {
      for (const t of queued) {
        setFinishingId(t.id);
        await sleep(520);
        await finishOne(t.id);
      }
      addLine({ ts: getNow(), level: "done", msg: t("console.log.finishQueueDone") });
      pushToast("ok", t("console.toast.queueDrained"));
    } finally {
      setAutoFinishing(false);
      setFinishingId(null);
    }
  }, [autoFinishing, scanning, finishOne, addLine, pushToast, getNow, t]);

  const cutRelease = useCallback(async () => {
    if (cutting) return;
    setCutting(true);
    addLine({ ts: getNow(), level: "cmd", msg: t("console.log.releaseChecking") });
    try {
      const res = await fetch("/api/release", { method: "POST" });
      const data = await res.json();
      if (!res.ok || data.denied) {
        addLine({ ts: getNow(), level: "fail", msg: `DENIED — ${data.quote ?? data.error}` });
        if (data.snapshot) setSnap(data.snapshot as Snapshot);
        pushToast("err", `DENIED: ${data.quote ?? data.error}`);
        return;
      }
      addLine({ ts: getNow(), level: "done", msg: t("console.log.releaseArtifacts", { tag: data.release.tag }) });
      setSnap(data.snapshot as Snapshot);
      pushToast("ok", t("console.toast.releaseCut", { tag: data.release.tag }));
    } catch {
      pushToast("err", t("console.toast.releaseFailed"));
    } finally {
      setCutting(false);
    }
  }, [cutting, addLine, pushToast, getNow, t]);

  const sendDeny = useCallback(
    async (request: string) => {
      setDenying(true);
      try {
        const res = await fetch("/api/deny", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ request }),
        });
        const data = await res.json();
        if (data.snapshot) setSnap(data.snapshot as Snapshot);
        addLine({ ts: getNow(), level: "fail", msg: `request DENIED — "${request}"` });
        pushToast("err", `DENIED: ${data.denial?.quote ?? t("console.toast.deniedDefault")}`);
      } finally {
        setDenying(false);
      }
    },
    [addLine, pushToast, getNow, t],
  );

  const changePassword = useCallback(async () => {
    if (!pwCurrent) {
      pushToast("err", t("console.toast.pwCurrentRequired"));
      return;
    }
    if (pwNext.length < 6) {
      pushToast("err", t("console.toast.pwNextMin"));
      return;
    }
    if (pwNext === pwCurrent) {
      pushToast("err", t("console.toast.pwSame"));
      return;
    }
    setPwBusy(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ current: pwCurrent, next: pwNext }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("err", data.error ?? t("console.toast.pwFailed"));
        return;
      }
      setPwCurrent("");
      setPwNext("");
      pushToast("ok", t("console.toast.pwUpdated"));
    } catch {
      pushToast("err", t("console.toast.pwFailed"));
    } finally {
      setPwBusy(false);
    }
  }, [pwCurrent, pwNext, pushToast, t]);

  const connectProject = useCallback(async () => {
    const source = projectSource.trim();
    if (!source) {
      pushToast("err", t("console.toast.projectSourceRequired"));
      return;
    }
    setProjectBusy(true);
    try {
      const res = await fetch("/api/project", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        root?: string;
      };
      if (!res.ok) {
        pushToast("err", data.error ?? t("console.toast.projectConnectFailed"));
        return;
      }
      if (data.root) setProjectRoot(data.root);
      setProjectConnected(true);
      pushToast("ok", t("console.toast.projectConnected"));
      void runAudit();
    } catch {
      pushToast("err", t("console.toast.projectConnectFailed"));
    } finally {
      setProjectBusy(false);
    }
  }, [projectSource, pushToast, runAudit, t]);

  const browseDir = useCallback(
    async (p: string) => {
      setBrowseBusy(true);
      try {
        const res = await fetch(
          "/api/project/ls?path=" + encodeURIComponent(p || "/var/www"),
        );
        const data = (await res.json()) as {
          error?: string;
          path?: string;
          parent?: string | null;
          dirs?: string[];
        };
        if (!res.ok) {
          pushToast("err", data.error ?? t("console.toast.dirFailed"));
          return;
        }
        setBrowsePath(data.path ?? p);
        setBrowseParent(data.parent ?? null);
        setDirList(data.dirs ?? []);
      } catch {
        pushToast("err", t("console.toast.dirFailed"));
      } finally {
        setBrowseBusy(false);
      }
    },
    [pushToast, t],
  );

  const selectDir = useCallback(
    async (d: string) => {
      setProjectSource(d);
      setBrowsePath(d);
      await browseDir(d);
    },
    [browseDir],
  );

  const copyBadge = useCallback(async () => {
    const host =
      typeof window !== "undefined" ? window.location.origin : "https://finishops"
    const md = [
      `[![FinishOps](${host}/api/badge?type=readiness)](${host})`,
      `[![DoD](${host}/api/badge?type=dod)](${host})`,
      `[![Tasks](${host}/api/badge?type=tasks)](${host})`,
      `[![Status](${host}/api/badge?type=shipped)](${host})`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(md);
      setBadgeCopied(true);
      setTimeout(() => setBadgeCopied(false), 2000);
    } catch {
      pushToast("err", t("console.toast.copyFailed"));
    }
  }, [pushToast, t]);

  const badgeHost =
    typeof window !== "undefined" ? window.location.origin : "https://finishops.app";
  const badgeMd = [
    `[![FinishOps](${badgeHost}/api/badge?type=readiness)](${badgeHost})`,
    `[![DoD](${badgeHost}/api/badge?type=dod)](${badgeHost})`,
    `[![Tasks](${badgeHost}/api/badge?type=tasks)](${badgeHost})`,
    `[![Status](${badgeHost}/api/badge?type=shipped)](${badgeHost})`,
  ].join("\n");

  const saveTokens = useCallback(async () => {
    setTokenBusy(true);
    try {
      const res = await fetch("/api/project/token", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ github: githubToken, gitlab: gitlabToken }),
      });
      const data = (await res.json()) as {
        error?: string;
        github?: boolean;
        gitlab?: boolean;
      };
      if (!res.ok) {
        pushToast("err", data.error ?? t("console.toast.tokenFailed"));
        return;
      }
      setCredsStatus({ github: !!data.github, gitlab: !!data.gitlab });
      setTokenSaved(true);
      setTimeout(() => setTokenSaved(false), 2000);
    } catch {
      pushToast("err", t("console.toast.tokenFailed"));
    } finally {
      setTokenBusy(false);
    }
  }, [githubToken, gitlabToken, pushToast, t]);

  useEffect(() => {
    fetch("/api/project/token")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setCredsStatus({ github: !!d.github, gitlab: !!d.gitlab }))
      .catch(() => {});
  }, []);

  const folderInputRef = useRef<HTMLInputElement>(null);

  const uploadFolder = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      setProjectBusy(true);
      try {
        const fd = new FormData();
        let added = 0;
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          const rel =
            (f as unknown as { webkitRelativePath?: string }).webkitRelativePath ||
            f.name;
          if (/[\\/](node_modules|\.git|\.next|\.workspaces)[\\/]/.test(rel)) continue;
          if (f.size > 1_500_000) continue;
          fd.append(rel, f, rel);
          added++;
        }
        if (added === 0) {
          pushToast("err", t("console.toast.uploadNone"));
          return;
        }
        const res = await fetch("/api/project/upload", { method: "POST", body: fd });
        const data = (await res.json()) as {
          error?: string;
          root?: string;
          files?: number;
        };
        if (!res.ok) {
          pushToast("err", data.error ?? t("console.toast.uploadFailed"));
          return;
        }
        if (data.root) setProjectRoot(data.root);
        setProjectConnected(true);
        pushToast("ok", t("console.toast.uploaded", { count: data.files ?? added }));
        void runAudit();
      } catch {
        pushToast("err", t("console.toast.uploadFailed"));
      } finally {
        setProjectBusy(false);
        e.target.value = "";
      }
    },
    [pushToast, runAudit, t],
  );

  const resetWorkspace = useCallback(async () => {
    const res = await fetch("/api/reset", { method: "POST" });
    if (!res.ok) {
      const failure = (await res.json().catch(() => ({}))) as { error?: string };
      pushToast("err", failure.error ?? `HTTP ${res.status}`);
      return;
    }
    const data = (await res.json()) as { snapshot: Snapshot };
    setSnap(data.snapshot);
    setLines(BOOT_MESSAGE_KEYS.map((m) => ({ ts: getNow(), level: m.level, msg: t(m.key) })));
    pushToast("info", t("console.toast.resetDone"));
  }, [pushToast, getNow, t]);

  const invokeMcp = useCallback(
    (tool: string) => {
      setInvoked(tool);
      setTimeout(() => setInvoked(null), 900);
      switch (tool) {
        case "audit_repository()":
          void runAudit();
          break;
        case "finish_project()":
          void finishAll();
          break;
        case "check_definition_of_done()": {
          scrollTo("dod");
          const s = snapRef.current;
          if (s) {
            const n = s.dod.filter((d) => d.done).length;
            const allDone = n === s.dod.length;
            pushToast(
              allDone ? "ok" : "info",
              t(allDone ? "console.toast.dodReady" : "console.toast.dodNotReady", {
                done: n,
                total: s.dod.length,
              }),
            );
          }
          break;
        }
        case "technical_debt()": {
          scrollTo("debt");
          const s = snapRef.current;
          if (s) pushToast("info", t("console.toast.debt", { open: s.debt.open }));
          break;
        }
        case "generate_release()":
        case "prepare_v1()":
          void cutRelease();
          break;
      }
    },
    [runAudit, finishAll, cutRelease, pushToast, t],
  );

  /* -------------------------------------------- render ------------ */

  if (!snap) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-void">
        <div className="flex flex-col items-center gap-4">
          <Wordmark size={44} />
          <div className="font-mono text-[12px] text-mut">
            {t("console.loading.title")}
            <span className="cursor-blink ml-1 inline-block h-[14px] w-[8px] translate-y-[2px] bg-grass" />
          </div>
          <div className="font-mono text-[10px] tracking-[0.2em] text-dim uppercase">
            {t("console.loading.sub")}
          </div>
        </div>
      </div>
    );
  }

  const openTasks = snap.tasks.filter((t) => t.status !== "done").length;

  return (
    <div className="min-h-screen">
      <TopBar
        snap={snap}
        scanning={scanning}
        autoFinishing={autoFinishing}
        onReset={() => void resetWorkspace()}
        username={username}
        onLogout={() => void logout()}
      />
      <Ticker snap={snap} />

      <main id="top" className="mx-auto max-w-[1440px] px-4 sm:px-6">
        {/* masthead */}
        <Reveal className="flex flex-wrap items-end justify-between gap-4 pt-10 pb-6">
          <div>
            <div className="font-mono text-[10.5px] tracking-[0.2em] text-amber uppercase">
              {t("console.masthead.kicker")}
            </div>
            <h1 className="mt-2 font-display text-[clamp(28px,3.6vw,44px)] leading-[1.05] font-bold tracking-[0.01em]">
              {t("console.masthead.titlePrefix")}{" "}
              <span className="text-amber">{t("console.masthead.titleAccent")}</span>
            </h1>
          </div>
          <p className="max-w-sm pb-1 text-[13px] leading-relaxed text-mut">
            <span className="font-display font-semibold text-ink">
              {snap.project.name}
            </span>{" "}
            — {snap.project.tagline}. {t("console.masthead.bodyTail")}
          </p>
        </Reveal>

        {/* policy strip — core principle, enlarged */}
        <PolicyStrip />

        {/* finish timeline — flagship journey from repo to release */}
        <Reveal delay={60}>
          <div className="mt-4 grid grid-cols-12 gap-4">
            <Panel index="00" title={t("console.panel.timeline")} className="col-span-12" id="timeline">
              <FinishTimeline snap={snap} />
            </Panel>
          </div>
        </Reveal>

        {/* project source + repo health badges */}
        <Reveal delay={60}>
          <div className="mt-4 grid grid-cols-12 gap-4">
            <Panel
              index="00b"
              title={t("console.panel.projectSource")}
              className="col-span-12 lg:col-span-6"
              id="project"
            >
              <div className="flex flex-col gap-3 px-5 py-4">
                <div className="font-mono text-[11px] text-dim">
                  {t("console.project.activeTarget")}{" "}
                  <span className="text-ink break-all">
                    {projectConnected
                      ? (projectRoot ?? t("console.project.loading"))
                      : t("console.project.notConnected")}
                  </span>
                </div>
                {!projectConnected && (
                  <div className="rounded border border-amber/40 bg-amber/10 px-3 py-2 font-mono text-[11px] text-amber">
                    {t("console.project.notConnectedNote")}
                  </div>
                )}
                <input
                  type="text"
                  placeholder={t("console.project.sourcePlaceholder")}
                  value={projectSource}
                  onChange={(e) => setProjectSource(e.target.value)}
                  className="w-full border border-line bg-[#0a0f16] px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim outline-none focus:border-grass"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={projectBusy}
                    onClick={() => void connectProject()}
                    className="border border-grass/60 bg-grass/10 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-grass transition hover:bg-grass/20 disabled:opacity-50"
                  >
                    {projectBusy ? t("console.project.connecting") : t("console.project.connect")}
                  </button>
                  <button
                    type="button"
                    disabled={browseBusy}
                    onClick={() => void browseDir(browsePath || "/var/www")}
                    className="border border-line bg-panel2/60 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition hover:bg-panel2 disabled:opacity-50"
                  >
                    {t("console.project.browse")}
                  </button>
                  <button
                    type="button"
                    disabled={projectBusy}
                    onClick={() => folderInputRef.current?.click()}
                    className="border border-line bg-panel2/60 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition hover:bg-panel2 disabled:opacity-50"
                  >
                    {t("console.project.upload")}
                  </button>
                  {snap.connected && (
                    <button
                      type="button"
                      onClick={() => window.open("/api/report?format=pdf", "_blank", "noopener,noreferrer")}
                      className="border border-amber/60 bg-amber/10 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-amber transition hover:bg-amber/20"
                    >
                      {t("console.project.report")}
                    </button>
                  )}
                  <input
                    ref={folderInputRef}
                    type="file"
                    // @ts-expect-error webkitdirectory is non-standard
                    webkitdirectory=""
                    directory=""
                    multiple
                    className="hidden"
                    onChange={(e) => void uploadFolder(e)}
                  />
                </div>
                {dirList.length > 0 && (
                  <div className="max-h-40 overflow-auto rounded border border-line bg-[#0a0f16] p-2">
                    <div className="mb-1 font-mono text-[10px] text-dim">{browsePath}</div>
                    {browseParent && (
                      <button
                        type="button"
                        onClick={() => void selectDir(browseParent)}
                        className="block w-full px-1 py-0.5 text-left font-mono text-[12px] text-amber hover:bg-panel2/60"
                      >
                        {t("console.project.parentDir")}
                      </button>
                    )}
                    {dirList.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => void selectDir(d)}
                        className="block w-full truncate px-1 py-0.5 text-left font-mono text-[12px] text-ink hover:bg-panel2/60"
                      >
                        {d}/
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-3 border-t border-line pt-3">
                  <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.12em] text-dim">
                    {t("console.project.privateTitle")}
                  </div>
                  <div className="mb-2 font-mono text-[10px] text-dim">
                    {t("console.project.privateNote", {
                      github: credsStatus.github
                        ? t("console.project.saved")
                        : t("console.project.empty"),
                      gitlab: credsStatus.gitlab
                        ? t("console.project.saved")
                        : t("console.project.empty"),
                    })}
                  </div>
                  <input
                    type="password"
                    placeholder="GitHub PAT (ghp_...)"
                    value={githubToken}
                    onChange={(e) => setGithubToken(e.target.value)}
                    className="mb-2 w-full border border-line bg-[#0a0f16] px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim outline-none focus:border-grass"
                  />
                  <input
                    type="password"
                    placeholder="GitLab PAT (glpat-...)"
                    value={gitlabToken}
                    onChange={(e) => setGitlabToken(e.target.value)}
                    className="mb-2 w-full border border-line bg-[#0a0f16] px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim outline-none focus:border-grass"
                  />
                  <button
                    type="button"
                    disabled={tokenBusy}
                    onClick={() => void saveTokens()}
                    className="self-start border border-grass/60 bg-grass/10 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-grass transition hover:bg-grass/20 disabled:opacity-50"
                  >
                    {tokenSaved
                      ? t("console.project.savedBtn")
                      : tokenBusy
                        ? t("console.project.saving")
                        : t("console.project.saveTokens")}
                  </button>
                </div>
              </div>
            </Panel>

            <Panel
              index="00c"
              title={t("console.panel.badges")}
              className="col-span-12 lg:col-span-6"
              id="badges"
            >
              <div className="flex flex-col gap-3 px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  {["readiness", "dod", "tasks", "shipped"].map((t) => (
                    <img
                      key={t}
                      src={`/api/badge?type=${t}`}
                      alt={t}
                      className="h-5"
                    />
                  ))}
                </div>
                <p className="font-mono text-[10px] text-dim">
                  {t("console.badges.paste")}
                </p>
                <pre className="max-h-28 overflow-auto rounded border border-line bg-[#0a0f16] p-2 font-mono text-[10px] text-ink">
                  {badgeMd}
                </pre>
                <button
                  type="button"
                  onClick={() => void copyBadge()}
                  className="self-start border border-grass/60 bg-grass/10 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-grass transition hover:bg-grass/20"
                >
                  {badgeCopied ? t("console.badges.copied") : t("console.badges.copy")}
                </button>
              </div>
            </Panel>
          </div>
        </Reveal>

        {/* deck */}
        <Reveal className="mt-4">
          <div className="grid grid-cols-12 gap-4">
            <Panel index="01" title={t("console.panel.readiness")} className="col-span-12 md:col-span-6 xl:col-span-4">
              <ReadinessDial
                overall={snap.scores.overall}
                ready={snap.ready}
                shipped={!!snap.project.shippedAt}
                auditedAt={snap.project.auditedAt}
              />
            </Panel>
            <Panel index="02" title={t("console.panel.completion")} className="col-span-12 md:col-span-6 xl:col-span-4">
              <CategoryBars scores={snap.scores.categories} items={snap.items} />
            </Panel>
            <Panel
              index="03"
              title={t("console.panel.auditor")}
              className="col-span-12 xl:col-span-4"
              right={
                <span className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase">
                  {t("console.auditor.items", { count: snap.items.length })}
                </span>
              }
            >
              <AuditTerminal
                lines={lines}
                scanning={scanning}
                onRun={() => void runAudit()}
                disabled={autoFinishing}
                repo={snap.project.repo}
              />
            </Panel>
          </div>
        </Reveal>

        {/* next actions + queue */}
        <Reveal delay={60}>
          <div className="mt-4 grid grid-cols-12 gap-4">
            <Panel
              index="04"
              title={t("console.panel.nextAction")}
              className="col-span-12 lg:col-span-4"
              right={
                <span className="font-mono text-[10px] tracking-[0.12em] text-amber uppercase">
                  {t("console.nextAction.now")}
                </span>
              }
            >
              <NextActionBoard
                tasks={snap.tasks}
                busy={autoFinishing || finishingId !== null}
                finishingId={finishingId}
                ready={snap.ready}
                shipped={!!snap.project.shippedAt}
                onFinish={(id) => void finishOne(id)}
                onGoQueue={() => scrollTo("queue")}
                onGoRelease={() => scrollTo("release")}
              />
            </Panel>
            <Panel
              index="04b"
              title={t("console.panel.docsTree")}
              className="col-span-12 lg:col-span-4"
              right={
                <span className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase">
                  docs/
                </span>
              }
            >
              <DocsTreePanel files={snap.scan.files} onJumpQueue={() => scrollTo("queue")} />
            </Panel>
            <Panel index="04c" title={t("console.panel.trust")} className="col-span-12 lg:col-span-4">
              <CustomerInterview
                items={snap.items.map((i) => ({ key: i.key, completeness: i.completeness }))}
                tasks={snap.tasks.map((t) => ({
                  auditKey: t.auditKey,
                  targets: t.targets,
                  status: t.status,
                }))}
                shipped={!!snap.project.shippedAt}
              />
            </Panel>
            <Panel
              index="05"
              title={t("console.panel.queue")}
              className="col-span-12 lg:col-span-8"
              id="queue"
              right={
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase">
                  <span className="text-ember">{snap.tasks.filter((t) => t.priority === "critical" && t.status !== "done").length} crit</span>
                  <span className="mx-1.5 text-dim">·</span>
                  <span className="text-amber">{snap.tasks.filter((t) => t.priority === "high" && t.status !== "done").length} high</span>
                  <span className="mx-1.5 text-dim">·</span>
                  <span className="text-dim">{t("console.queue.open", { count: openTasks })}</span>
                </span>
              }
            >
              <FinishQueue
                tasks={snap.tasks}
                busy={autoFinishing}
                finishingId={finishingId}
                lastDoneId={lastDoneId}
                onFinish={(id) => void finishOne(id)}
                onFinishAll={() => void finishAll()}
              />
            </Panel>
            <Panel index="06" title={t("console.panel.dod")} className="col-span-12 lg:col-span-4" id="dod">
              <DoDChecklist dod={snap.dod} />
            </Panel>
          </div>
        </Reveal>

        {/* release + debt */}
        <Reveal delay={60}>
          <div className="mt-4 grid grid-cols-12 gap-4">
            <Panel
              index="07"
              title={t("console.panel.release")}
              className="col-span-12 lg:col-span-8"
              id="release"
              right={
                snap.releases[0] ? (
                  <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-grass uppercase">
                    {snap.releases[0].tag} live
                  </span>
                ) : (
                  <span className="font-mono text-[10px] tracking-[0.12em] text-dim uppercase">
                    {t("console.release.locked")}
                  </span>
                )
              }
            >
              <ReleasePanel snap={snap} cutting={cutting} onCut={() => void cutRelease()} />
            </Panel>
            <Panel index="08" title={t("console.panel.roadmap")} className="col-span-12 lg:col-span-4">
              <RoadmapPanel tasks={snap.tasks} />
            </Panel>
          </div>
        </Reveal>

        {/* ship doctor + forgotten work */}
        <Reveal delay={60}>
          <div className="mt-4 grid grid-cols-12 gap-4">
            <Panel index="09" title={t("console.panel.shipDoctor")} className="col-span-12 lg:col-span-6" id="ship-doctor">
              <ShipDoctorPanel onLog={addLine} />
            </Panel>
            <Panel index="10" title={t("console.panel.forgotten")} className="col-span-12 lg:col-span-6" id="forgotten">
              <ForgottenWorkPanel onLog={addLine} />
            </Panel>
          </div>
        </Reveal>

        {/* security review */}
        <Reveal delay={60}>
          <div className="mt-4 grid grid-cols-12 gap-4">
            <Panel
              index="10b"
              title={t("console.panel.security")}
              className="col-span-12"
              id="security"
              right={
                <span className="font-mono text-[10px] tracking-[0.12em] text-ember uppercase">
                  {t("console.security.badge")}
                </span>
              }
            >
              <SecurityPanel onSelectFinding={(f) => setSelectedFinding(f)} />
            </Panel>
          </div>
        </Reveal>

        {/* migration advisor */}
        <Reveal delay={60}>
          <div className="mt-4 grid grid-cols-12 gap-4">
            <Panel
              index="10c"
              title={t("migration.panel.title")}
              className="col-span-12"
              id="migration"
              right={
                <span className="font-mono text-[10px] tracking-[0.12em] text-sky uppercase">
                  {t("migration.panel.badge")}
                </span>
              }
            >
              <MigrationAdvisorPanel
                key={migrationPanelKey(projectRoot, snap.scan.root, snap.project.id)}
              />
            </Panel>
          </div>
        </Reveal>

        {/* debt + rules */}
        <Reveal delay={60}>
          <div className="mt-4 grid grid-cols-12 gap-4">
            <Panel index="11" title={t("console.panel.debt")} className="col-span-12 lg:col-span-5" id="debt">
              <DebtMonitor records={snap.debt.records} open={snap.debt.open} />
            </Panel>
            <Panel index="12" title={t("console.panel.rules")} className="col-span-12 lg:col-span-7">
              <RulesPanel
                denials={snap.denials}
                onDeny={(r) => void sendDeny(r)}
                denying={denying}
              />
            </Panel>
          </div>
        </Reveal>

        {/* mcp/api + git platform + account */}
        <Reveal delay={60}>
          <div className="mt-4 grid grid-cols-12 gap-4">
            <Panel index="13" title={t("console.panel.mcp")} className="col-span-12 lg:col-span-4">
              <McpPanel onInvoke={invokeMcp} invoked={invoked} />
            </Panel>
            <Panel index="14" title={t("console.panel.git")} className="col-span-12 lg:col-span-4">
              <GitHubPanel onLog={addLine} onInvoke={invokeMcp} />
            </Panel>
            <Panel index="15" title={t("console.panel.account")} className="col-span-12 lg:col-span-4" id="account">
              <div className="flex flex-col gap-3 px-5 py-4">
                <div className="font-mono text-[11px] text-dim">
                  {t("console.account.signedIn")} <span className="text-ink">{username}</span>
                </div>
                <input
                  type="password"
                  placeholder={t("console.account.currentPassword")}
                  value={pwCurrent}
                  onChange={(e) => setPwCurrent(e.target.value)}
                  className="w-full border border-line bg-[#0a0f16] px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim outline-none focus:border-grass"
                />
                <input
                  type="password"
                  placeholder={t("console.account.newPassword")}
                  value={pwNext}
                  onChange={(e) => setPwNext(e.target.value)}
                  className="w-full border border-line bg-[#0a0f16] px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim outline-none focus:border-grass"
                />
                <button
                  type="button"
                  disabled={pwBusy}
                  onClick={() => void changePassword()}
                  className="self-start border border-grass/60 bg-grass/10 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-grass transition hover:bg-grass/20 disabled:opacity-50"
                >
                  {pwBusy ? t("console.account.updating") : t("console.account.changePassword")}
                </button>
              </div>
            </Panel>
          </div>
        </Reveal>

        {/* plan & billing */}
        <Reveal delay={60}>
          <div className="mt-4 grid grid-cols-12 gap-4">
            <Panel index="16" title={t("console.panel.billing")} className="col-span-12" id="billing">
              <BillingPanel onToast={pushToast} />
            </Panel>
          </div>
        </Reveal>
      </main>

      <Manifesto shipped={!!snap.project.shippedAt} />
      <Toasts toasts={toasts} dismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />

      {selectedFinding && (
        <FindingDetail
          finding={selectedFinding}
          onClose={() => setSelectedFinding(null)}
          onUpdate={(updated) => setSelectedFinding(updated)}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Plan and Billing (Stripe)                                          */
/* ------------------------------------------------------------------ */

type BillingStatus = {
  plan: string | null;
  planExpiresAt: string | null;
  configured: boolean;
  hasCustomer: boolean;
  subscriptionStatus: string | null;
};

const BILLING_TOASTS: Record<string, { kind: ToastItem["kind"]; key: MessageKey }> = {
  success: { kind: "ok", key: "billing.toast.success" },
  cancel: { kind: "err", key: "billing.toast.cancel" },
  pending: { kind: "err", key: "billing.toast.pending" },
  error: { kind: "err", key: "billing.toast.error" },
};

const PLAN_NAMES: Record<string, string> = { free: "Free", pro: "Pro", team: "Team" };

const SUB_LABELS: Record<string, MessageKey> = {
  active: "billing.sub.active",
  trialing: "billing.sub.trialing",
  past_due: "billing.sub.past_due",
  canceled: "billing.sub.canceled",
  unpaid: "billing.sub.unpaid",
  incomplete: "billing.sub.incomplete",
};

function formatBillingDate(value: string | null, intl: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(intl, { day: "2-digit", month: "2-digit", year: "numeric" });
}

function BillingPanel({ onToast }: { onToast: (kind: ToastItem["kind"], msg: string) => void }) {
  const { t, intl } = useI18n();
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"checkout" | "portal" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/billing/status", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as Partial<BillingStatus>;
      if (!res.ok) throw new Error(`status ${res.status}`);
      setStatus({
        plan: typeof data.plan === "string" ? data.plan : null,
        planExpiresAt: typeof data.planExpiresAt === "string" ? data.planExpiresAt : null,
        configured: data.configured === true,
        hasCustomer: data.hasCustomer === true,
        subscriptionStatus:
          typeof data.subscriptionStatus === "string" ? data.subscriptionStatus : null,
      });
      setError(null);
    } catch {
      setError(t("billing.readFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  // Fetch plan status after first paint (so the server HTML does not wait).
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Show the Stripe return (?billing=…) message once, then clean the URL.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("billing");
    if (!param) return;
    const info = BILLING_TOASTS[param];
    if (info) onToast(info.kind, t(info.key));
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    if (param === "success") {
      const timer = window.setTimeout(() => void load(), 0);
      return () => window.clearTimeout(timer);
    }
    return;
  }, [load, onToast, t]);

  async function go(target: "pro" | "portal") {
    setBusy(target === "portal" ? "portal" : "checkout");
    setError(null);
    setNote(null);
    try {
      const portal = target === "portal";
      const res = await fetch(portal ? "/api/billing/portal" : "/api/billing/checkout", {
        method: "POST",
        ...(portal
          ? {}
          : {
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ plan: target }),
            }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        code?: string;
        error?: string;
      };
      if (res.ok && typeof data.url === "string") {
        window.location.href = data.url;
        return;
      }
      if (res.status === 503 || data.code === "BILLING_NOT_CONFIGURED") {
        setNote(t("billing.notActiveAction"));
      } else if (res.status === 409) {
        setNote(t("billing.noSubscription"));
      } else {
        setError(data.error ?? t("billing.actionFailed"));
      }
    } catch {
      setError(t("billing.networkError"));
    } finally {
      setBusy(null);
    }
  }

  const plan = status?.plan?.toLowerCase() ?? "free";
  const paid = plan === "pro" || plan === "team";
  const expires = formatBillingDate(status?.planExpiresAt ?? null, intl);
  const subLabel = status?.subscriptionStatus
    ? (() => {
        const key = SUB_LABELS[status.subscriptionStatus];
        return key ? t(key) : status.subscriptionStatus;
      })()
    : null;
  const configured = status?.configured ?? false;

  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="font-mono text-[10px] tracking-[0.14em] text-dim uppercase">{t("billing.planLabel")}</span>
          <span className="font-display text-[22px] font-bold text-ink">
            {loading && !status ? "…" : (PLAN_NAMES[plan] ?? plan)}
          </span>
          {subLabel && (
            <span className="border border-line px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] text-mut uppercase">
              {subLabel}
            </span>
          )}
          {expires && (
            <span className="font-mono text-[11px] text-dim">
              {t("billing.expires", { date: expires })}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {paid ? (
            <button
              type="button"
              onClick={() => void go("portal")}
              disabled={busy !== null || !status}
              aria-busy={busy === "portal"}
              className="border border-grass/60 bg-grass/10 px-3 py-2 font-mono text-[11px] tracking-[0.12em] text-grass uppercase transition hover:bg-grass/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "portal" ? t("billing.opening") : t("billing.manage")}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void go("pro")}
                disabled={busy !== null || !configured}
                aria-busy={busy === "checkout"}
                className="border border-amber bg-amber/10 px-3 py-2 font-mono text-[11px] tracking-[0.12em] text-amber uppercase transition hover:bg-amber/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === "checkout" ? t("billing.redirecting") : t("billing.upgrade")}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void load();
            }}
            disabled={loading}
            className="border border-line px-3 py-2 font-mono text-[11px] tracking-[0.12em] text-mut uppercase transition hover:border-amber hover:text-amber disabled:opacity-50"
          >
            {loading ? t("billing.loading") : t("billing.refresh")}
          </button>
        </div>
      </div>

      {!loading && status && !configured && (
        <p className="font-mono text-[11px] leading-relaxed text-dim">
          {t("billing.notActive")}
        </p>
      )}

      {note && (
        <p
          role="status"
          className="border border-line bg-void px-3 py-2 font-mono text-[11px] leading-relaxed text-mut"
        >
          {note}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="border border-ember/40 bg-[#241014] px-3 py-2 font-mono text-[11px] leading-relaxed text-ember"
        >
          {error}
        </p>
      )}

      <p className="font-mono text-[10px] leading-relaxed text-dim">
        {t("billing.note")}
      </p>
    </div>
  );
}

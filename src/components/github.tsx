"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { LogLine } from "@/lib/types";
import { PLATFORMS, type PlatformKind, getStatus, commitAndPush, createIssue, listIssues, listReleases } from "@/lib/platform-client";
import { IconCheck, IconCross, IconGit, IconShip, IconTag } from "./icons";
import { useI18n } from "@/i18n/client";

interface GitStatus {
  branch: string;
  ahead: number;
  behind: number;
  dirty: boolean;
  staged: string[];
  modified: string[];
  untracked: string[];
}

interface Issue {
  number: number;
  title: string;
  state: "open" | "closed";
  labels: string[];
  createdAt: string;
  url: string;
}

interface Release {
  tag: string;
  name: string;
  publishedAt: string;
  url: string;
  body: string;
}

type Tab = "status" | "commit" | "issues" | "releases";

const PLATFORM_ICONS: Record<PlatformKind, string> = {
  github: "GH",
  gitlab: "GL",
  bitbucket: "BB",
  azure: "AZ",
  gitea: "GT",
  forgejo: "FJ",
};

const PLATFORM_COLORS: Record<PlatformKind, string> = {
  github: "border-sky/50 bg-sky/10 text-sky",
  gitlab: "border-amber/50 bg-amber/10 text-amber",
  bitbucket: "border-sky/50 bg-sky/10 text-sky",
  azure: "border-sky/50 bg-sky/10 text-sky",
  gitea: "border-green-500/50 bg-green-500/10 text-green-400",
  forgejo: "border-green-500/50 bg-green-500/10 text-green-400",
};

export function GitHubPanel({
  onLog,
  onInvoke,
}: {
  onLog: (line: LogLine) => void;
  onInvoke: (tool: string) => void;
}) {
  const { t, intl } = useI18n();
  const [tab, setTab] = useState<Tab>("status");
  const [platform, setPlatform] = useState<PlatformKind>("github");
  const [status, setStatus] = useState<GitStatus | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [commitMsg, setCommitMsg] = useState("");
  const [issueTitle, setIssueTitle] = useState("");
  const [issueBody, setIssueBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const result = await getStatus(platform);
      if (result.data) setStatus(result.data);
    } catch {
      setResult(t("github.statusFailed"));
    }
  }, [platform, t]);

  const fetchIssues = useCallback(async () => {
    try {
      const result = await listIssues("all", platform);
      setIssues(result.data || []);
    } catch {
      setResult(t("github.issuesFailed"));
    }
  }, [platform, t]);

  const fetchReleases = useCallback(async () => {
    try {
      const result = await listReleases(platform);
      setReleases(result.data || []);
    } catch {
      setResult(t("github.releasesFailed"));
    }
  }, [platform, t]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const res = await fetch("/api/github", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "status", platform }),
      });
      if (!alive) return;
      const data = await res.json();
      setStatus(data.status);
      if (data.platform) setPlatform(data.platform);
    })();
    return () => { alive = false; };
  }, [platform]);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (tab === "issues") {
        const res = await fetch("/api/github", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "list-issues", state: "all", platform }),
        });
        if (!alive) return;
        const data = await res.json();
        setIssues(data.data || []);
      }
      if (tab === "releases") {
        const res = await fetch("/api/github", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "list-releases", platform }),
        });
        if (!alive) return;
        const data = await res.json();
        setReleases(data.data || []);
      }
    })();
    return () => { alive = false; };
  }, [tab, platform]);

  const handleCommit = async (e: FormEvent) => {
    e.preventDefault();
    if (!commitMsg.trim() || loading) return;
    setLoading(true);
    setResult(null);
    try {
      const result = await commitAndPush(commitMsg, undefined, platform);
      if (result.error) {
        setResult(result.error);
      } else {
        result.log?.forEach((l: LogLine) => onLog(l));
        setResult(`✅ ${result.data?.hash?.slice(0, 7)} committed & pushed`);
        setCommitMsg("");
        fetchStatus();
      }
    } catch {
      setResult(t("github.commitFailed"));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateIssue = async (e: FormEvent) => {
    e.preventDefault();
    if (!issueTitle.trim() || loading) return;
    setLoading(true);
    setResult(null);
    try {
      const result = await createIssue(issueTitle, issueBody || undefined, undefined, platform);
      if (result.error) {
        setResult(result.error);
      } else {
        result.log?.forEach((l: LogLine) => onLog(l));
        setResult(`✅ Issue #${result.data?.number} created`);
        setIssueTitle("");
        setIssueBody("");
        fetchIssues();
      }
    } catch {
      setResult(t("github.issueFailed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-5 py-5">
      {/* platform selector */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[9px] tracking-[0.16em] text-dim uppercase">platform:</span>
        {PLATFORMS.map((p) => (
          <button
            key={p.kind}
            onClick={() => setPlatform(p.kind)}
            className={`flex items-center gap-1.5 border px-2 py-1 font-mono text-[10px] transition-all ${
              platform === p.kind
                ? PLATFORM_COLORS[p.kind]
                : "border-line bg-panel2/40 text-dim hover:border-line2"
            }`}
          >
            <span className="font-bold">{PLATFORM_ICONS[p.kind]}</span>
            {p.label}
          </button>
        ))}
      </div>

      {/* tabs */}
      <div className="mb-4 flex gap-1 border-b border-line">
        {(["status", "commit", "issues", "releases"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 font-mono text-[10.5px] tracking-[0.08em] uppercase transition-all ${
              tab === t
                ? "border-b-2 border-amber text-amber"
                : "text-dim hover:text-mut"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* result banner */}
      {result && (
        <div className="mb-3 border border-line bg-panel2/60 px-3 py-2 font-mono text-[11px] text-mut">
          {result}
        </div>
      )}

      {/* status tab */}
      {tab === "status" && status && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <div className="border border-line bg-panel2/40 px-3 py-2">
              <div className="font-mono text-[9px] tracking-[0.16em] text-dim uppercase">branch</div>
              <div className="mt-1 font-mono text-[13px] font-bold text-ink">{status.branch}</div>
            </div>
            <div className="border border-line bg-panel2/40 px-3 py-2">
              <div className="font-mono text-[9px] tracking-[0.16em] text-dim uppercase">ahead</div>
              <div className="mt-1 font-mono text-[13px] font-bold text-ink">{status.ahead}</div>
            </div>
            <div className="border border-line bg-panel2/40 px-3 py-2">
              <div className="font-mono text-[9px] tracking-[0.16em] text-dim uppercase">behind</div>
              <div className="mt-1 font-mono text-[13px] font-bold text-ink">{status.behind}</div>
            </div>
            <div className={`border px-3 py-2 ${status.dirty ? "border-amber/50 bg-amber/10" : "border-grass/50 bg-grass/10"}`}>
              <div className="font-mono text-[9px] tracking-[0.16em] text-dim uppercase">dirty</div>
              <div className={`mt-1 font-mono text-[13px] font-bold ${status.dirty ? "text-amber" : "text-grass"}`}>
                {status.dirty ? "YES" : "CLEAN"}
              </div>
            </div>
          </div>

          {(status.staged.length > 0 || status.modified.length > 0 || status.untracked.length > 0) && (
            <div className="border border-line bg-panel2/40 p-3">
              <div className="mb-2 font-mono text-[9px] tracking-[0.16em] text-dim uppercase">changes</div>
              <ul className="space-y-1">
                {status.staged.map((f) => (
                  <li key={f} className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="text-grass">staged</span> {f}
                  </li>
                ))}
                {status.modified.map((f) => (
                  <li key={f} className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="text-amber">modified</span> {f}
                  </li>
                ))}
                {status.untracked.map((f) => (
                  <li key={f} className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="text-dim">untracked</span> {f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            onClick={fetchStatus}
            className="btn-ops border-line text-[10px] text-dim hover:border-amber hover:text-amber"
          >
            Refresh
          </button>
        </div>
      )}

      {/* commit tab */}
      {tab === "commit" && (
        <form onSubmit={handleCommit} className="space-y-3">
          <div>
            <label className="mb-1 block font-mono text-[9px] tracking-[0.16em] text-dim uppercase">
              Commit Message
            </label>
            <input
              type="text"
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              placeholder="fix: something important"
              className="w-full border border-line bg-panel2/40 px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim/50 focus:border-amber focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !commitMsg.trim()}
            className="btn-ops btn-ops-green disabled:opacity-40"
          >
            <IconGit size={12} />
            {loading ? "Working..." : "Commit & Push"}
          </button>
          <p className="font-mono text-[10px] text-dim">
            {t("github.commitNote")}
          </p>
        </form>
      )}

      {/* issues tab */}
      {tab === "issues" && (
        <div className="space-y-4">
          <form onSubmit={handleCreateIssue} className="space-y-3 border-b border-line pb-4">
            <div>
              <label className="mb-1 block font-mono text-[9px] tracking-[0.16em] text-dim uppercase">
                Issue Title
              </label>
              <input
                type="text"
                value={issueTitle}
                onChange={(e) => setIssueTitle(e.target.value)}
                placeholder="bug: something broken"
                className="w-full border border-line bg-panel2/40 px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim/50 focus:border-amber focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[9px] tracking-[0.16em] text-dim uppercase">
                Description (optional)
              </label>
              <textarea
                value={issueBody}
                onChange={(e) => setIssueBody(e.target.value)}
                placeholder="Steps to reproduce..."
                rows={3}
                className="w-full resize-none border border-line bg-panel2/40 px-3 py-2 font-mono text-[12px] text-ink placeholder:text-dim/50 focus:border-amber focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !issueTitle.trim()}
              className="btn-ops border-line text-[10px] text-dim hover:border-amber hover:text-amber disabled:opacity-40"
            >
              Create Issue
            </button>
          </form>

          <div>
            <div className="mb-2 font-mono text-[9px] tracking-[0.16em] text-dim uppercase">
              {issues.length} issues
            </div>
            <ul className="space-y-1.5">
              {issues.map((issue) => (
                <li
                  key={issue.number}
                  className="flex items-center gap-3 border border-line bg-panel2/40 px-3 py-2 transition-colors hover:border-line2"
                >
                  <span className="font-mono text-[11px] text-dim">#{issue.number}</span>
                  <span className="flex-1 truncate font-mono text-[11px] text-ink">{issue.title}</span>
                  <span
                    className={`px-1.5 py-0.5 font-mono text-[9px] ${
                      issue.state === "open"
                        ? "border border-grass/50 bg-grass/10 text-grass"
                        : "border border-dim/30 bg-dim/10 text-dim"
                    }`}
                  >
                    {issue.state}
                  </span>
                </li>
              ))}
              {issues.length === 0 && (
                <li className="font-mono text-[11px] text-dim">No issues found</li>
              )}
            </ul>
          </div>
        </div>
      )}

      {/* releases tab */}
      {tab === "releases" && (
        <div className="space-y-3">
          <div className="mb-2 font-mono text-[9px] tracking-[0.16em] text-dim uppercase">
            {releases.length} releases
          </div>
          <ul className="space-y-2">
            {releases.map((rel) => (
              <li
                key={rel.tag}
                className="border border-line bg-panel2/40 p-3 transition-colors hover:border-line2"
              >
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5 border border-grass/60 bg-grass/10 px-2 py-0.5 font-mono text-[11px] font-bold text-grass">
                    <IconTag size={10} />
                    {rel.tag}
                  </span>
                  <span className="font-mono text-[12px] font-semibold text-ink">{rel.name}</span>
                  <span className="ml-auto font-mono text-[10px] text-dim">
                    {new Date(rel.publishedAt).toLocaleDateString(intl)}
                  </span>
                </div>
                {rel.body && (
                  <pre className="mt-2 max-h-24 overflow-y-auto font-mono text-[10px] leading-relaxed text-mut whitespace-pre-wrap">
                    {rel.body}
                  </pre>
                )}
              </li>
            ))}
            {releases.length === 0 && (
              <li className="font-mono text-[11px] text-dim">No releases found</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

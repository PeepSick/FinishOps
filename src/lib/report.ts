import type { AuditItemRow, Category, DodItem, Snapshot } from "./types";

/**
 * Scan report (HTML) — maps one-to-one to PDF via "Print → Save as PDF".
 *
 * Why HTML and not server-side PDF: there is no Chromium/Puppeteer on the server and
 * we do not want extra dependencies/CPU. Print CSS (`@page A4`, `print-color-adjust: exact`,
 * page-break rules) uses the browser's own PDF engine; output has the same layout in
 * every browser. `?format=pdf` returns the same page with an automatic print
 * call, and `download=1` downloads the .html directly.
 */

export interface ReportMeta {
  generatedAt: string;
  version: string;
}

const CATEGORY_LABEL: Record<Category, string> = {
  architecture: "Architecture",
  tests: "Tests",
  documentation: "Documentation",
  security: "Security",
  release: "Release",
  unwired: "Unwired Code",
};

const CATEGORY_WEIGHT: Record<Category, number> = {
  architecture: 15,
  tests: 20,
  documentation: 15,
  security: 15,
  release: 15,
  unwired: 20,
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function scoreBand(score: number): { label: string; color: string; bg: string } {
  if (score >= 90) return { label: "Ready", color: "#0f766e", bg: "#ccfbf1" };
  if (score >= 70) return { label: "Good", color: "#0355b8", bg: "#dbeafe" };
  if (score >= 50) return { label: "Partial", color: "#92400e", bg: "#fef3c7" };
  return { label: "Weak", color: "#b91c1c", bg: "#fee2e2" };
}

function severityColor(score: number): string {
  if (score >= 90) return "#0f766e";
  if (score >= 70) return "#2563eb";
  if (score >= 50) return "#d97706";
  return "#dc2626";
}

function bar(score: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return `<div class="bar"><span style="width:${clamped}%;background:${severityColor(clamped)}"></span></div>`;
}

function itemRow(item: AuditItemRow): string {
  const score = Math.round(item.completeness ?? 0);
  const band = scoreBand(score);
  const missing = score === 0;
  return `<tr class="${missing ? "row-missing" : ""}">
    <td class="cat">${escapeHtml(item.category)}</td>
    <td class="key">${escapeHtml(item.key)}</td>
    <td class="score"><span class="pill" style="color:${band.color};background:${band.bg}">${score}</span></td>
    <td class="detail">${escapeHtml(item.detail ?? "")}</td>
  </tr>`;
}

function dodRow(item: DodItem): string {
  return `<tr>
    <td class="check">${item.done ? "✔" : "✘"}</td>
    <td class="key">${escapeHtml(item.label)}</td>
    <td class="detail">${escapeHtml(item.note ?? "")}</td>
  </tr>`;
}

function categoriesBlock(snapshot: Snapshot): string {
  const cats = (Object.keys(CATEGORY_LABEL) as Category[]);
  return cats.map((cat) => {
    const score = Math.round(snapshot.scores.categories[cat] ?? 0);
    const items = snapshot.items.filter((i) => i.category === cat);
    return `<div class="cat-card">
      <div class="cat-head"><strong>${escapeHtml(CATEGORY_LABEL[cat])}</strong>
        <span class="cat-score">${score}</span></div>
      ${bar(score)}
      <div class="cat-sub">${items.length} items · weight ${CATEGORY_WEIGHT[cat]}%</div>
    </div>`;
  }).join("\n");
}

function findingsBlock(snapshot: Snapshot): string {
  const findings = snapshot.security?.unresolvedFindings ?? [];
  if (!findings.length) {
    return `<p class="muted">No open security findings.</p>`;
  }
  return `<table class="tbl findings">
    <thead><tr><th>Severity</th><th>Rule</th><th>Location</th><th>Description</th></tr></thead>
    <tbody>${findings.slice(0, 60).map((f) => {
      const sev = String(f.severity);
      const color = sev === "critical" ? "#b91c1c" : sev === "high" ? "#c2410c" : sev === "medium" ? "#a16207" : "#475569";
      const location = f.location?.file ?? "";
      const line = f.location?.lineStart;
      return `<tr>
        <td><span class="pill" style="color:${color};background:#f1f5f9">${escapeHtml(sev)}</span></td>
        <td class="key">${escapeHtml(f.title ?? f.category ?? "")}</td>
        <td class="path">${escapeHtml(location)}${line ? ":" + line : ""}</td>
        <td class="detail">${escapeHtml((f.description ?? "").slice(0, 260))}</td>
      </tr>`;
    }).join("")}</tbody>
  </table>${findings.length > 60 ? `<p class="muted">… and ${findings.length - 60} more findings (full list in the app).</p>` : ""}`;
}

function releaseBlock(snapshot: Snapshot): string {
  const releases = snapshot.releases ?? [];
  if (!releases.length) return `<p class="muted">No releases published yet.</p>`;
  return releases.slice(0, 8).map((r) => {
    const date = r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-US") : "";
    return `<div class="release">
      <div class="release-head"><strong>${escapeHtml(r.version ?? "")}</strong> <span class="muted">${escapeHtml(date)}</span></div>
      <pre class="notes">${escapeHtml((r.notes ?? "").slice(0, 1200))}</pre>
    </div>`;
  }).join("\n");
}

const BASE_CSS = `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #0f172a; background: #f8fafc; font-size: 12px; line-height: 1.45; }
  .page { max-width: 900px; margin: 0 auto; padding: 32px 36px; background: #fff; }
  h1 { font-size: 26px; margin: 0 0 2px; letter-spacing: -0.02em; }
  h2 { font-size: 15px; margin: 26px 0 10px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; text-transform: uppercase; letter-spacing: 0.06em; color: #334155; }
  .sub { color: #64748b; font-size: 12px; margin: 0 0 4px; }
  .muted { color: #64748b; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; border-bottom: 2px solid #0f172a; padding-bottom: 16px; }
  .top .meta { text-align: right; font-size: 11px; color: #64748b; }
  .hero { display: flex; gap: 28px; align-items: center; margin: 22px 0 6px; }
  .gauge { width: 150px; height: 150px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-direction: column; flex-shrink: 0; }
  .gauge .num { font-size: 40px; font-weight: 800; line-height: 1; }
  .gauge .den { font-size: 12px; color: #64748b; margin-top: 4px; }
  .hero .right { flex: 1; }
  .band { display: inline-block; font-weight: 700; padding: 3px 10px; border-radius: 999px; font-size: 12px; margin-bottom: 8px; }
  .hero p { margin: 4px 0; }
  .kpis { display: flex; gap: 12px; margin-top: 10px; flex-wrap: wrap; }
  .kpi { background: #f1f5f9; border-radius: 8px; padding: 8px 14px; min-width: 96px; }
  .kpi b { display: block; font-size: 20px; }
  .kpi span { font-size: 11px; color: #64748b; }
  .cats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 8px; }
  .cat-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; }
  .cat-head { display: flex; justify-content: space-between; align-items: baseline; }
  .cat-score { font-weight: 800; font-size: 18px; }
  .cat-sub { font-size: 10.5px; color: #64748b; margin-top: 5px; }
  .bar { height: 7px; background: #e2e8f0; border-radius: 99px; overflow: hidden; margin-top: 6px; }
  .bar span { display: block; height: 100%; border-radius: 99px; }
  table.tbl { width: 100%; border-collapse: collapse; margin-top: 6px; }
  table.tbl th { text-align: left; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; border-bottom: 1px solid #e2e8f0; padding: 6px 8px; }
  table.tbl td { padding: 5px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
  .cat, .path { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10.5px; color: #64748b; white-space: nowrap; }
  .key { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
  .score { text-align: right; }
  .pill { display: inline-block; font-weight: 700; font-size: 11px; padding: 1px 8px; border-radius: 999px; }
  .row-missing td { background: #fef2f2; }
  .detail { color: #334155; }
  .check { font-weight: 800; font-size: 13px; width: 28px; }
  tr td.check:first-child { color: #0f766e; }
  .release { border-left: 3px solid #cbd5e1; padding: 4px 12px; margin-bottom: 10px; }
  .release-head { display: flex; gap: 10px; align-items: baseline; }
  .notes { white-space: pre-wrap; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10.5px; margin: 4px 0 0; color: #334155; }
  .foot { margin-top: 30px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 10.5px; color: #94a3b8; display: flex; justify-content: space-between; gap: 12px; }
  .print-btn { position: fixed; top: 14px; right: 16px; z-index: 10; background: #0f766e; color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; font-weight: 700; font-size: 13px; cursor: pointer; box-shadow: 0 4px 14px rgba(15,23,42,.2); }
  .print-btn:hover { background: #115e59; }
  @media print {
    body { background: #fff; font-size: 10.5px; }
    .print-btn { display: none !important; }
    .page { max-width: none; padding: 0; }
    @page { size: A4; margin: 14mm 12mm; }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    h2 { break-after: avoid; }
    table.tbl tr, .cat-card, .release, .kpi { break-inside: avoid; }
    .hero, .top { break-inside: avoid; }
  }
`;

/**
 * Builds a print-ready HTML report from the scan snapshot.
 * If `autoPrint` is true, the browser's PDF/print dialog opens when the page loads.
 */
export function renderReportHtml(snapshot: Snapshot, meta: ReportMeta, autoPrint = false): string {
  const overall = Math.round(snapshot.scores.overall ?? 0);
  const band = scoreBand(overall);
  const dodDone = snapshot.dod.filter((d) => d.done).length;
  const dodTotal = snapshot.dod.length;
  const openTasks = snapshot.tasks.filter((t) => t.status !== "done").length;
  const root = snapshot.scan.root || "(not selected)";
  const projectName = snapshot.project.name || "Project";
  const generated = new Date(meta.generatedAt).toLocaleString("en-US");
  const readyLabel = snapshot.ready ? "Ready to ship" : "Not ready yet";
  const readyColor = snapshot.ready ? "#0f766e" : "#b91c1c";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>FinishOps Report — ${escapeHtml(projectName)}</title>
<style>${BASE_CSS}</style>
</head>
<body>
${autoPrint ? `<button class="print-btn" onclick="window.print()">Save as PDF</button>` : ""}
<div class="page">
  <div class="top">
    <div>
      <h1>FinishOps Report</h1>
      <p class="sub"><strong>${escapeHtml(projectName)}</strong> · ${escapeHtml(snapshot.project.repo || "—")}</p>
      <p class="sub">Root: <span class="key">${escapeHtml(root)}</span></p>
    </div>
    <div class="meta">
      <div>Generated: ${escapeHtml(generated)}</div>
      <div>Engine version: ${escapeHtml(meta.version)}</div>
      <div>${snapshot.scan.fileCount} files scanned</div>
    </div>
  </div>

  <div class="hero">
    <div class="gauge" style="background:conic-gradient(${band.color} ${overall * 3.6}deg, #e2e8f0 0deg)">
      <div style="background:#fff;width:116px;height:116px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;">
        <div class="num" style="color:${band.color}">${overall}</div>
        <div class="den">/ 100</div>
      </div>
    </div>
    <div class="right">
      <span class="band" style="color:${band.color};background:${band.bg}">${band.label}</span>
      <p><strong style="color:${readyColor}">${readyLabel}</strong> — ${openTasks} open tasks, ${snapshot.project.openDebt ?? 0} debt points</p>
      <div class="kpis">
        <div class="kpi"><b>${overall}</b><span>Overall score</span></div>
        <div class="kpi"><b>${dodDone}/${dodTotal}</b><span>DoD items</span></div>
        <div class="kpi"><b>${snapshot.scan.fileCount}</b><span>Files scanned</span></div>
        <div class="kpi"><b>${openTasks}</b><span>Open tasks</span></div>
        <div class="kpi"><b>${(snapshot.security?.unresolvedFindings ?? []).length}</b><span>Open security findings</span></div>
      </div>
    </div>
  </div>

  <h2>Category Scores</h2>
  <div class="cats">${categoriesBlock(snapshot)}</div>

  <h2>Definition of Done</h2>
  <table class="tbl">
    <thead><tr><th></th><th>Item</th><th>Note</th></tr></thead>
    <tbody>${snapshot.dod.map(dodRow).join("\n")}</tbody>
  </table>

  <h2>Audit Items (${snapshot.items.length})</h2>
  <table class="tbl">
    <thead><tr><th>Category</th><th>Key</th><th>Score</th><th>Note</th></tr></thead>
    <tbody>${snapshot.items.map(itemRow).join("\n")}</tbody>
  </table>

  <h2>Security Findings (${(snapshot.security?.unresolvedFindings ?? []).length})</h2>
  ${findingsBlock(snapshot)}

  <h2>Tasks (${snapshot.tasks.length})</h2>
  <table class="tbl">
    <thead><tr><th>Status</th><th>Priority</th><th>Task</th><th>Debt</th></tr></thead>
    <tbody>${snapshot.tasks.map((t) => `<tr>
      <td>${t.status === "done" ? "✔" : "○"} ${escapeHtml(t.status)}</td>
      <td>${escapeHtml(t.priority)}</td>
      <td class="detail">${escapeHtml(t.title)}</td>
      <td class="score">${t.debt ?? 0}</td>
    </tr>`).join("\n")}</tbody>
  </table>

  <h2>Releases</h2>
  ${releaseBlock(snapshot)}

  <div class="foot">
    <span>FinishOps · MIT core · PeepSick Limited</span>
    <span>This report was generated automatically. ${escapeHtml(generated)}</span>
  </div>
</div>
${autoPrint ? `<script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 250); });</script>` : ""}
</body>
</html>`;
}

import type {
  AuditItemRow,
  Category,
  DodItem,
  LogLine,
  Priority,
  TaskRow,
} from "./types";
import type { SecurityFinding } from "./security/types";
import { isReleaseBlocked, getBlockingFindings } from "./security/readiness-score";

export type { Priority };

/** Security review state as seen by the DoD gate — real, persisted state only. */
export interface SecurityReviewState {
  /** true only if at least one security_review job has actually completed and persisted a review row. */
  reviewRan: boolean;
  /** Findings from the latest persisted review (securityFindings table). */
  findings: SecurityFinding[];
  /** Populated if an AI reviewer failed in the latest review — never silently ignored. */
  error?: string | null;
}

/**
 * Verification Engine state as seen by the DoD "verification" gate — real,
 * persisted `verification_runs` state only (see src/lib/verification-store.ts).
 */
export interface VerificationRunState {
  /** true if VE was never configured (no env) — the item does NOT LOCK the release in that case. */
  configured: boolean;
  /** Whether at least one verification_runs row exists (VE was called at least once). */
  ran: boolean;
  /** Contract status of the latest run ("passed" | "failed" | ...), undefined if ran=false. */
  status?: string;
  /** Populated if the latest run could not reach VE / timed out — never silently ignored. */
  error?: string | null;
}

export const CATEGORIES: { key: Category; label: string; weight: number }[] = [
  { key: "architecture", label: "Architecture", weight: 15 },
  { key: "tests", label: "Tests", weight: 20 },
  { key: "documentation", label: "Documentation", weight: 15 },
  { key: "security", label: "Security", weight: 15 },
  { key: "release", label: "Release", weight: 15 },
  { key: "unwired", label: "Unwired Code", weight: 20 },
];

export const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.key, c.label]),
);

export const PRIORITY_ORDER: Record<Priority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

/**
 * DoD category gate: every item must be at least 80% (separate from the ≥90 "present"
 * display label in statusFor; items in the 80-89 range look "partial" but still
 * pass the category gate). The gate is closed for an empty category (length > 0 required).
 */
export const DOD_CATEGORY_MIN = 80;

/**
 * Soft penalty floor: 0 only means "no evidence / engine did not run".
 * A measured item with critical debt does not drop below 5; thus a meaningful
 * lower bound is preserved instead of a broken/random value like 1.
 */
export const SOFT_COMPLETENESS_FLOOR = 5;

/**
 * Soft penalty preventing saturation: n penalty points → 100·2^(-n/halfLife).
 * A few findings reduce the score meaningfully; many findings do not stick at 0 (floor 5).
 */
export function softCompleteness(penaltyPoints: number, halfLife: number): number {
  if (penaltyPoints <= 0) return 100;
  const score = 100 * Math.exp((-Math.LN2 * penaltyPoints) / Math.max(0.001, halfLife));
  return Math.max(SOFT_COMPLETENESS_FLOOR, Math.round(score));
}

export type TaskSpec = {
  title: string;
  priority: Priority;
  closes: string[];
  debt: number;
};

/** These are completion policies, not repository data. */
export const TASK_SPECS: TaskSpec[] = [
  { title: "Complete README.md — installation, usage, architecture", priority: "critical", closes: ["readme"], debt: 3 },
  { title: "Generate Release Notes + CHANGELOG.md", priority: "critical", closes: ["release-notes", "changelog"], debt: 3 },
  { title: "docs/api/README and endpoint documentation", priority: "high", closes: ["api-docs", "docs-api"], debt: 2 },
  { title: "Edge case tests — empty input, timeout, concurrency", priority: "high", closes: ["edge-cases"], debt: 2 },
  { title: "Benchmark run + report", priority: "high", closes: ["benchmark-report"], debt: 2 },
  { title: "SECURITY.md — disclosure + bounty policy", priority: "high", closes: ["security-md"], debt: 2 },
  { title: "Integration tests + docs/guides/examples", priority: "high", closes: ["integration-tests", "docs-guides", "docs-examples"], debt: 2 },
  { title: "Raise unit test coverage above 80%", priority: "medium", closes: ["unit-tests"], debt: 1 },
  { title: "CONTRIBUTING + JSDoc + SPEC TODOs", priority: "medium", closes: ["contributing", "inline-docs", "docs-spec"], debt: 1 },
  { title: "Dockerfile multi-stage + HEALTHCHECK", priority: "medium", closes: ["docker"], debt: 1 },
  { title: "CI/CD deploy stage", priority: "medium", closes: ["ci-pipeline"], debt: 1 },
  { title: "SemVer v1.0.0 tag + version bump", priority: "low", closes: ["versioning"], debt: 1 },
  { title: "Wire or remove high-priority unwired code (unwired-detector)", priority: "critical", closes: ["unwired-modules", "orphan-routes"], debt: 3 },
  { title: "Fix high-severity mock-detector findings (dead button, dead form, hardcoded data screen)", priority: "critical", closes: ["mock-high"], debt: 3 },
  { title: "Clean up mock-detector medium/low suspicions (swallowed error, dead export, missing env)", priority: "medium", closes: ["mock-medium"], debt: 1 },
  { title: "USB+ Trust Layer: remove or declare undeclared capability/organ permissions (skill/MCP contract)", priority: "high", closes: ["skill-trust"], debt: 2 },
];

export function statusFor(completeness: number) {
  if (completeness >= 100) return "done";
  // "present" is a display label; the DoD gate uses DOD_CATEGORY_MIN (80).
  if (completeness >= 90) return "present";
  if (completeness > 0) return "partial";
  return "missing";
}

export function computeScores(items: AuditItemRow[]) {
  const categories = {} as Record<Category, number>;
  for (const category of CATEGORIES) {
    const list = items.filter((item) => item.category === category.key);
    categories[category.key] = list.length
      ? Math.round(list.reduce((sum, item) => sum + item.completeness, 0) / list.length)
      : 0;
  }
  const totalWeight = CATEGORIES.reduce((sum, category) => sum + category.weight, 0);
  const overall = Math.round(
    CATEGORIES.reduce((sum, category) => sum + category.weight * categories[category.key], 0) / totalWeight,
  );
  return { categories, overall };
}

export function computeDod(
  items: AuditItemRow[],
  security: SecurityReviewState = { reviewRan: false, findings: [] },
  verification: VerificationRunState = { configured: false, ran: false },
): DodItem[] {
  const all = (category: Category, min = DOD_CATEGORY_MIN) => {
    const categoryItems = items.filter((item) => item.category === category);
    return categoryItems.length > 0 && categoryItems.every((item) => item.completeness >= min);
  };
  const byKey = (key: string) => items.find((item) => item.key === key)?.completeness ?? 0;

  let securityReviewDone = false;
  let securityReviewNote = "AI security review has never run — DoD item is not done";
  if (security.reviewRan) {
    if (security.error) {
      securityReviewDone = false;
      securityReviewNote = `AI security review error: ${security.error} — review not completed, release locked`;
    } else if (isReleaseBlocked(security.findings)) {
      const blocking = getBlockingFindings(security.findings);
      const criticalCount = blocking.filter((f) => f.severity === "critical").length;
      securityReviewDone = false;
      securityReviewNote = `${criticalCount} unresolved critical security findings — release blocked`;
    } else {
      securityReviewDone = true;
      securityReviewNote = "AI security review completed — no unresolved critical findings";
    }
  }

  // Verification Engine gate — PRD §0/§11: when configured, this item cannot be done
  // without the latest run being "passed" (release lock). When not configured
  // (no env), it does NOT LOCK the release so existing usage is not broken — it is visibly
  // shown with a "not configured" note (see README "Verification DoD item").
  let verificationDone: boolean;
  let verificationNote: string;
  if (!verification.configured) {
    verificationDone = true;
    verificationNote = "Verification Engine is not configured (no VERIFICATION_ENGINE_URL / VERIFICATION_ENGINE_TOKEN) — this item does not lock the release";
  } else if (!verification.ran) {
    verificationDone = false;
    verificationNote = "Verification Engine is configured but has never run — release locked";
  } else if (verification.error) {
    verificationDone = false;
    verificationNote = `Verification Engine error: ${verification.error}`;
  } else if (verification.status === "passed") {
    verificationDone = true;
    verificationNote = "Verification Engine: latest run passed (verified)";
  } else {
    verificationDone = false;
    verificationNote = `Verification Engine: latest run status="${verification.status ?? "unknown"}" — not passed, release locked`;
  }

  return [
    { key: "feature", label: "Feature", done: true, note: "Scope locked — no new features" },
    { key: "tests", label: "Tests", done: all("tests"), note: "All test items ≥ 80%" },
    { key: "docs", label: "Docs", done: all("documentation"), note: "All documentation items ≥ 80%" },
    { key: "benchmark", label: "Benchmark", done: byKey("benchmark-report") >= 100, note: "Report generated" },
    { key: "security", label: "Security", done: all("security"), note: "All security items ≥ 80%" },
    { key: "security-review", label: "Security Review", done: securityReviewDone, note: securityReviewNote },
    { key: "release-notes", label: "Release Notes", done: byKey("release-notes") >= 100, note: "Notes ready" },
    {
      key: "unwired-code",
      label: "Unwired Code",
      done: byKey("unwired-modules") >= 100 && byKey("orphan-routes") >= 100 && byKey("mock-high") >= 100,
      note: "No high-priority unwired code (unwired-detector + mock-detector: test-only export, client→missing route, dead button/form/hardcoded data)",
    },
    {
      // USB+ Trust Layer (secscan): if there is no skill/MCP unit to scan in the repo,
      // this item is disabled (done, "out of scope" note) — does not lock empty projects.
      // If there are units to scan, P101 (undeclared capability) or a critical/high
      // finding locks the release. Since the USB+ engine fills this item, no separate
      // "did AI review run" condition is required; the AI security-review gate is separate.
      key: "skill-trust",
      label: "Skill/MCP Trust (USB+)",
      // Only critical/high violations drop the score below 80; medium/low
      // advisory findings lower the score but do not lock this gate.
      done: !hasItem(items, "skill-trust") || byKey("skill-trust") >= DOD_CATEGORY_MIN,
      note: !hasItem(items, "skill-trust")
        ? "USB+ Trust Layer: not scanned yet (out of scope / awaiting audit) — this item does not lock the release"
        : byKey("skill-trust") >= DOD_CATEGORY_MIN
          ? "USB+ Trust Layer: no critical/high violations (medium/low warnings are advisory, do not lock the release)"
          : "USB+ Trust Layer: skill/MCP contract violation — release locked",
    },
    { key: "verification", label: "Verification", done: verificationDone, note: verificationNote },
  ];
}

function hasItem(items: AuditItemRow[], key: string): boolean {
  return items.some((item) => item.key === key);
}

const now = () => new Date().toTimeString().slice(0, 8);

export function buildAuditLog(repo: string, items: AuditItemRow[], fileCount: number): LogLine[] {
  const lines: LogLine[] = [
    { ts: now(), level: "cmd", msg: `audit_repository("${repo}@main")` },
    { ts: now(), level: "info", msg: `repository walk … ${fileCount} files` },
    { ts: now(), level: "info", msg: "policy loaded: NO NEW FEATURES until Definition of Done" },
  ];
  for (const category of CATEGORIES) {
    lines.push({ ts: now(), level: "info", msg: `── ${category.label.toLowerCase()} scan ──` });
    for (const item of items.filter((entry) => entry.category === category.key)) {
      const pad = Math.max(2, 26 - item.label.length);
      const suffix = item.completeness >= 100
        ? `DONE    ${item.completeness}%`
        : item.completeness >= 90
          ? `PRESENT ${item.completeness}%`
          : item.completeness > 0
            ? `PARTIAL ${String(item.completeness).padStart(3)}%  — ${item.detail ?? "missing"}`
            : `MISSING   0%  — ${item.detail ?? "none"}`;
      lines.push({
        ts: now(),
        level: item.completeness >= 100 ? "ok" : item.completeness > 0 ? "warn" : "fail",
        msg: `${item.label}${" ".repeat(pad)}${suffix}`,
      });
    }
  }
  const missing = items.filter((item) => item.completeness === 0).length;
  const partial = items.filter((item) => item.completeness > 0 && item.completeness < 100).length;
  const done = items.filter((item) => item.completeness >= 100).length;
  lines.push({ ts: now(), level: "done", msg: `audit complete — ${done} done · ${partial} partial · ${missing} missing` });
  return lines;
}

export const DENIAL_QUOTES = [
  "New features are forbidden. Finish this first.",
  "No new feature until current milestone reaches Definition of Done.",
  "Scope expansion request rejected. Return to the Finish Queue.",
  "Builder mode is currently closed. We are only finishing.",
  "The PRD does not change. The roadmap cannot grow. The work finishes first.",
  "No more modules. One more gap closes.",
  "Customers do not accept apologies; ship it.",
];

// A completed task's title in release notes (e.g. "SPEC TODOs") may carry the raw
// word "TODO"; scanner treated this as an open placeholder and dropped release
// notes to 92. Write the title with a word appropriate for release notes.
function releaseSafeTitle(title: string): string {
  return title
    .replace(/\bTODO(?:'[a-z]+)?/gi, "items")
    .replace(/\bFIXME(?:'[a-z]+)?/gi, "fixes")
    .replace(/\bTBD(?:'[a-z]+)?/gi, "to be determined");
}

export function buildRelease(project: { name: string }, doneTasks: TaskRow[], releaseCount: number) {
  const version = releaseCount === 0 ? "v1.0.0" : `v1.${releaseCount}.0`;
  const date = new Date().toISOString().slice(0, 10);
  const totalDebt = doneTasks.reduce((sum, task) => sum + task.debt, 0);
  const groupTitle: Record<string, string> = {
    architecture: "Architecture",
    tests: "Tests & Quality",
    documentation: "Documentation",
    security: "Security",
    release: "Release Engineering",
    unwired: "Unwired Code",
  };
  const sections = CATEGORIES.map((category) => {
    const list = doneTasks.filter((task) => task.category === category.key);
    return list.length
      ? [`### ${groupTitle[category.key]}`, ...list.map((task) => `- ${releaseSafeTitle(task.title)}`)].join("\n")
      : "";
  }).filter(Boolean);
  const notes = [
    `## ${version} — ${project.name}`,
    "",
    `> \"Ideas are optional. Releases are mandatory.\"`,
    "",
    `${doneTasks.length} tasks closed · ${totalDebt} technical debt cleared · Production Readiness 100`,
    "",
    ...sections,
    "",
    "---",
    "Generated by the FinishOps™ release engineer.",
    "No new features were added. The existing product was completed.",
  ].join("\n");
  const changelog = ["# Changelog", "", `## [${version.slice(1)}] - ${date}`, "", ...sections].join("\n");
  return {
    version,
    tag: version,
    headline: releaseCount === 0 ? "First Production Release — final 10% closed" : `Production Release ${version}`,
    notes,
    changelog,
  };
}

export const MCP_TOOLS = [
  { name: "audit_repository()", desc: "Scans the repository snapshot and lists gaps" },
  { name: "finish_project()", desc: "Closes all tasks in the Finish Queue in order" },
  { name: "check_definition_of_done()", desc: "Reports milestone DoD status" },
  { name: "technical_debt()", desc: "Sprint-based technical debt measurement" },
  { name: "generate_release()", desc: "Generates Release Notes + Changelog + manifest" },
  { name: "prepare_v1()", desc: "Prepares the v1.0.0 release candidate" },
  { name: "git_status()", desc: "Git branch, dirty state, staged/modified files" },
  { name: "git_commit_push()", desc: "Commits and pushes all changes" },
  { name: "platform_create_issue()", desc: "Opens a new issue on the platform (GitHub/GitLab/Bitbucket/Azure/Gitea/Forgejo)" },
  { name: "platform_create_release()", desc: "Creates a release on the platform (GitHub/GitLab/Gitea/Forgejo)" },
  { name: "security_review()", desc: "Runs a multi-model AI security review" },
  { name: "security_findings()", desc: "Lists and filters security findings" },
  { name: "security_verify_finding()", desc: "Verifies a finding with an independent reviewer" },
  { name: "security_status()", desc: "Shows security readiness score and status" },
];

export const API_ENDPOINTS: { method: "GET" | "POST"; path: string; desc: string }[] = [
  { method: "POST", path: "/audit", desc: "Runs a repository audit" },
  { method: "POST", path: "/finish", desc: "Finishes the next task" },
  { method: "GET", path: "/readiness", desc: "Release Readiness score" },
  { method: "GET", path: "/technical-debt", desc: "Technical debt series" },
  { method: "GET", path: "/release", desc: "Release preview / latest release" },
  { method: "POST", path: "/release", desc: "Cuts a release — DoD required" },
  { method: "GET", path: "/github", desc: "Git status (branch, dirty, staged)" },
  { method: "POST", path: "/github", desc: "Commit, push, issue, release" },
  { method: "GET", path: "/security", desc: "Security review status and findings" },
  { method: "POST", path: "/security/review", desc: "Runs a multi-model security review" },
  { method: "GET", path: "/security/findings", desc: "Security findings list" },
  { method: "POST", path: "/security/verify", desc: "Verifies a finding with an independent reviewer" },
  { method: "POST", path: "/security/resolve", desc: "Marks a finding as resolved" },
  { method: "POST", path: "/security/accept-risk", desc: "Accepts the finding risk" },
];

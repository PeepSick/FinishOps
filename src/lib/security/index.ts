import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  NormalizedFinding,
  ReviewCategory,
  ReviewMode,
  SecurityFinding,
  SecurityReviewRequest,
  SecurityReviewResult,
  SecurityReviewRun,
} from "./types";
import { buildSecurityPrompt } from "./prompt-builder";
import {
  getAvailableReviewers,
  setReviewerStatus,
} from "../reviewers/registry";
import type { RegisteredReviewer } from "../reviewers/registry";
import {
  scanUsbTrust,
  usbFindingsToSecurityFindings,
  type UsbScanReport,
} from "./usbplus";

const CATEGORIES: ReviewCategory[] = [
  "authentication",
  "input_security",
  "secrets_exposure",
];

const DEFAULT_BATCH_CHARS = 80_000;

/**
 * Prompt budget per reviewer batch. Local models (Ollama) often run with a far
 * smaller context than the default, so this is tunable:
 * FINISHOPS_REVIEW_BATCH_CHARS=20000 keeps a 8k/16k-context model from timing
 * out on the first batch.
 */
export function batchChars(): number {
  const raw = Number(process.env.FINISHOPS_REVIEW_BATCH_CHARS);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_BATCH_CHARS;
}

function getModeReviewers(mode: ReviewMode): number {
  switch (mode) {
    case "quick":
      return 1;
    case "standard":
      return 2;
    case "deep":
      return 3;
  }
}

function pickCategories(mode: ReviewMode): ReviewCategory[] {
  switch (mode) {
    case "quick":
      return ["full"];
    case "standard":
      return ["authentication", "input_security"];
    case "deep":
      return CATEGORIES;
  }
}

export function createBatches(
  files: { path: string; content: string }[],
  limit = batchChars(),
): { path: string; content: string }[][] {
  const batches: { path: string; content: string }[][] = [];
  let currentBatch: { path: string; content: string }[] = [];
  let currentSize = 0;

  for (const file of files) {
    if (currentSize + file.content.length > limit && currentBatch.length > 0) {
      batches.push(currentBatch);
      currentBatch = [];
      currentSize = 0;
    }
    currentBatch.push(file);
    currentSize += file.content.length;
  }

  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }

  return batches;
}

interface UsbTrustLayerRun {
  ran: boolean;
  report: UsbScanReport | null;
  findings: SecurityFinding[];
  reviewerResult: SecurityReviewResult;
}

/**
 * Converts the USB+ Trust Layer into a single reviewer result. Even on error it
 * does not throw: returns `ran: false`, and the caller continues with AI reviewers only
 * (USB+ is an optional layer and does not break the whole review).
 */
async function runUsbTrustLayer(projectRoot: string): Promise<UsbTrustLayerRun> {
  const started = Date.now();
  try {
    const report = await scanUsbTrust(projectRoot);
    const findings = usbFindingsToSecurityFindings(report);
    const reviewerResult: SecurityReviewResult = {
      reviewer: "usb-plus",
      findings,
      reviewTime: Date.now() - started,
      provenance: {
        adapter: "usb-plus",
        adapterVersion: report.tool.version,
        modelProvider: "deterministic",
        raw: {
          skills: report.scanned.skills,
          mcpServers: report.scanned.mcpServers,
          units: report.scanned.units,
          summary: report.summary,
        },
      },
    };
    return { ran: true, report, findings, reviewerResult };
  } catch (error) {
    return {
      ran: false,
      report: null,
      findings: [],
      reviewerResult: {
        reviewer: "usb-plus",
        findings: [],
        reviewTime: Date.now() - started,
        error: `usb-plus: ${(error as Error).message}`,
      },
    };
  }
}

export async function runSecurityReview(
  request: SecurityReviewRequest,
  projectRoot: string,
): Promise<{
  review: SecurityReviewRun;
  findings: SecurityFinding[];
  normalized: NormalizedFinding[];
  reviewerResults: SecurityReviewResult[];
}> {
  const reviewId = randomUUID();
  const mode = request.mode || "standard";

  const requestedCategories = pickCategories(mode);

  const available = await getAvailableReviewers();
  const selectedNames = request.reviewers?.length
    ? request.reviewers
    : available.map((r) => r.reviewer.name);

  const selectedReviewers = selectedNames
    .map((name) => available.find((r) => r.reviewer.name === name))
    .filter((r): r is RegisteredReviewer => !!r)
    .slice(0, getModeReviewers(mode));

  // USB+ Trust Layer: deterministic, free and always runs. Even without an AI
  // reviewer, contract violations (P101) are found; it is merged below so its
  // presence does not make the "no reviewer" error unnecessary.
  const usb = await runUsbTrustLayer(projectRoot);

  if (selectedReviewers.length === 0 && usb.findings.length === 0) {
    throw new Error("No reviewers available. Ensure at least one reviewer adapter is configured.");
  }

  const sourceFiles = await collectSourceFiles(projectRoot);
  const batches = createBatches(sourceFiles);

  const reviewerResults: SecurityReviewResult[] = [];

  const reviewerPromises = selectedReviewers.map(async (reg, idx) => {
    setReviewerStatus(reg.reviewer.name, "running");

    const category = requestedCategories[idx % requestedCategories.length] || "full";
    const prompt = buildSecurityPrompt(category, mode);
    const batchFindings: SecurityFinding[] = [];
    let totalReviewTime = 0;
    let batchProvenance: import("../security/types").ReviewerProvenance | undefined;

    for (let i = 0; i < batches.length; i++) {
      const result = await reg.reviewer.review({ mode, category, files: batches[i], prompt });
      batchFindings.push(...result.findings);
      totalReviewTime += result.reviewTime;
      if (result.provenance && !batchProvenance) batchProvenance = result.provenance;
      if (result.error) {
        setReviewerStatus(reg.reviewer.name, "failed");
        return { reviewer: reg.reviewer.name, findings: batchFindings, reviewTime: totalReviewTime, provenance: batchProvenance, error: result.error } as SecurityReviewResult;
      }
    }

    setReviewerStatus(reg.reviewer.name, "completed");
    return { reviewer: reg.reviewer.name, findings: batchFindings, reviewTime: totalReviewTime, provenance: batchProvenance } as SecurityReviewResult;
  });

  const settled = await Promise.allSettled(reviewerPromises);
  for (const r of settled) {
    if (r.status === "fulfilled") reviewerResults.push(r.value);
  }

  if (usb.ran) reviewerResults.push(usb.reviewerResult);

  const allFindings = reviewerResults.flatMap((r) => r.findings);

  const normalized = normalizeFindings(allFindings);

  const mergedFindings = mergeNormalizedFindings(normalized);

  const review: SecurityReviewRun = {
    id: reviewId,
    projectId: 0,
    mode,
    reviewers: [...selectedReviewers.map((r) => r.reviewer.name), ...(usb.ran ? ["usb-plus"] : [])],
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    overallScore: computeOverallScore(mergedFindings),
    findingCount: mergedFindings.length,
    criticalCount: mergedFindings.filter((f) => f.severity === "critical").length,
    highCount: mergedFindings.filter((f) => f.severity === "high").length,
    mediumCount: mergedFindings.filter((f) => f.severity === "medium").length,
    lowCount: mergedFindings.filter((f) => f.severity === "low").length,
  };

  return {
    review,
    findings: mergedFindings,
    normalized,
    reviewerResults,
  };
}

export async function runSecurityReviewWithFiles(
  request: SecurityReviewRequest,
  files: { path: string; content: string }[],
): Promise<{
  review: SecurityReviewRun;
  findings: SecurityFinding[];
  normalized: NormalizedFinding[];
  reviewerResults: SecurityReviewResult[];
}> {
  const reviewId = randomUUID();
  const mode = request.mode || "standard";
  const requestedCategories = pickCategories(mode);

  const available = await getAvailableReviewers();
  const selectedNames = request.reviewers?.length
    ? request.reviewers
    : available.map((r) => r.reviewer.name);

  const selectedReviewers = selectedNames
    .map((name) => available.find((r) => r.reviewer.name === name))
    .filter((r): r is RegisteredReviewer => !!r)
    .slice(0, getModeReviewers(mode));

  // WithFiles: benchmark path, file list comes from outside — USB+ Trust Layer
  // reads the real project tree, so it is not run here (avoid scanning the wrong repo).
  if (selectedReviewers.length === 0) {
    throw new Error("No reviewers available.");
  }

  const batches = createBatches(files);

  const reviewerResults: SecurityReviewResult[] = [];

  const reviewerPromises = selectedReviewers.map(async (reg, idx) => {
    setReviewerStatus(reg.reviewer.name, "running");

    const category = requestedCategories[idx % requestedCategories.length] || "full";
    const prompt = buildSecurityPrompt(category, mode);
    const batchFindings: SecurityFinding[] = [];
    let totalReviewTime = 0;
    let batchProvenance: import("../security/types").ReviewerProvenance | undefined;

    for (let i = 0; i < batches.length; i++) {
      const result = await reg.reviewer.review({ mode, category, files: batches[i], prompt });
      batchFindings.push(...result.findings);
      totalReviewTime += result.reviewTime;
      if (result.provenance && !batchProvenance) batchProvenance = result.provenance;
      if (result.error) {
        setReviewerStatus(reg.reviewer.name, "failed");
        return { reviewer: reg.reviewer.name, findings: batchFindings, reviewTime: totalReviewTime, provenance: batchProvenance, error: result.error } as SecurityReviewResult;
      }
    }

    setReviewerStatus(reg.reviewer.name, "completed");
    return { reviewer: reg.reviewer.name, findings: batchFindings, reviewTime: totalReviewTime, provenance: batchProvenance } as SecurityReviewResult;
  });

  const settled = await Promise.allSettled(reviewerPromises);
  for (const r of settled) {
    if (r.status === "fulfilled") reviewerResults.push(r.value);
  }

  const allFindings = reviewerResults.flatMap((r) => r.findings);
  const normalized = normalizeFindings(allFindings);
  const mergedFindings = mergeNormalizedFindings(normalized);

  const review: SecurityReviewRun = {
    id: reviewId,
    projectId: 0,
    mode,
    reviewers: selectedReviewers.map((r) => r.reviewer.name),
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    overallScore: computeOverallScore(mergedFindings),
    findingCount: mergedFindings.length,
    criticalCount: mergedFindings.filter((f) => f.severity === "critical").length,
    highCount: mergedFindings.filter((f) => f.severity === "high").length,
    mediumCount: mergedFindings.filter((f) => f.severity === "medium").length,
    lowCount: mergedFindings.filter((f) => f.severity === "low").length,
  };

  return {
    review,
    findings: mergedFindings,
    normalized,
    reviewerResults,
  };
}

export async function collectSourceFiles(
  root: string,
): Promise<{ path: string; content: string }[]> {
  const files: { path: string; content: string }[] = [];
  const ignoreDirs = new Set([
    ".git",
    "node_modules",
    ".next",
    "coverage",
    "dist",
    "build",
    ".turbo",
    "cli",
    "diger",
    ".yarn",
    ".cache",
    ".pnpm-store",
    ".venv",
    ".terraform",
    ".serverless",
    ".idea",
    ".vscode",
  ]);
  // CI/workflow configuration is a real attack surface (unpinned actions,
  // pull_request_target script injection) — it must be reviewed, so these
  // dot-directories are walked instead of skipped.
  const allowedDotDirs = new Set([".github", ".circleci", ".gitlab"]);
  const allowedDotFiles = new Set([
    ".eslintrc",
    ".eslintrc.js",
    ".eslintrc.cjs",
    ".eslintrc.json",
    ".eslintrc.mjs",
    ".prettierrc",
    ".prettierrc.js",
    ".prettierrc.json",
    ".releaserc",
    ".releaserc.json",
    ".releaserc.js",
    ".dockerignore",
    ".gitignore",
    ".editorconfig",
    ".nvmrc",
    ".node-version",
    ".browserslistrc",
  ]);
  const ignoreFiles = new Set([
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    ".env",
    ".env.local",
    ".env.production",
  ]);
  const includeExts = new Set([
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".json",
    ".env",
    ".yaml",
    ".yml",
  ]);

  async function walk(dir: string, relative: string) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (ignoreDirs.has(entry.name)) continue;
      if (ignoreFiles.has(entry.name)) continue;
      // Dot-directories/dot-files are skipped unless explicitly allowed (see above).
      if (entry.name.startsWith(".")) {
        const allowed = entry.isDirectory() ? allowedDotDirs : allowedDotFiles;
        if (!allowed.has(entry.name)) continue;
      }
      // Never ship env files to a reviewer model: they hold live credentials.
      if (!entry.isDirectory() && (entry.name === ".env" || entry.name.startsWith(".env."))) continue;

      const fullPath = path.join(dir, entry.name);
      const relPath = relative ? `${relative}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        await walk(fullPath, relPath);
      } else if (entry.isFile()) {
        // Real files only: symlink/FIFO/socket are not read. Otherwise a
        // symlink placed in the repo could read the target file's content and
        // send it to the review model.
        const ext = path.extname(entry.name).toLowerCase();
        if (includeExts.has(ext)) {
          try {
            const stat = await fs.stat(fullPath);
            if (stat.size > 500_000) continue;
            const content = await fs.readFile(fullPath, "utf-8");
            files.push({ path: relPath, content });
          } catch {
            // skip unreadable files
          }
        }
      }
    }
  }

  await walk(root, "");
  return files;
}

function normalizeFindings(findings: SecurityFinding[]): NormalizedFinding[] {
  return findings.map((f) => ({
    ...f,
    normalizedTitle: normalizeTitle(f.title),
    normalizedCategory: normalizeCategory(f.category),
    originalFindings: [f.id],
  }));
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeCategory(category: string): string {
  const c = category.toLowerCase();
  if (c.includes("auth") || c.includes("access") || c.includes("idor")) return "access_control";
  if (c.includes("inject") || c.includes("sql") || c.includes("xss")) return "injection";
  if (c.includes("secret") || c.includes("key") || c.includes("credential")) return "secret_exposure";
  if (c.includes("input") || c.includes("validation")) return "input_validation";
  return c;
}

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };

function mergeNormalizedFindings(
  normalized: NormalizedFinding[],
): SecurityFinding[] {
  const groups = new Map<string, NormalizedFinding[]>();

  for (const n of normalized) {
    const key = `${n.normalizedTitle}::${n.normalizedCategory}::${n.location.file}`;
    const existing = groups.get(key) || [];
    existing.push(n);
    groups.set(key, existing);
  }

  const merged: SecurityFinding[] = [];

  for (const group of groups.values()) {
    const allReporters = [...new Set(group.flatMap((g) => g.reportedBy))];
    const bestSeverity = group.reduce((best, curr) =>
      SEVERITY_ORDER[curr.severity] < SEVERITY_ORDER[best.severity] ? curr : best,
    ).severity;

    const avgConfidence = Math.round(
      group.reduce((sum, g) => sum + g.confidence, 0) / group.length,
    );

    merged.push({
      id: randomUUID().slice(0, 8),
      title: group[0].title,
      category: group[0].category,
      severity: bestSeverity,
      status: "new",
      confidence: avgConfidence,
      location: group[0].location,
      description: group[0].description,
      impact: group[0].impact,
      evidence: group[0].evidence,
      reportedBy: allReporters,
      verifiedBy: [],
      relatedFindings: group.flatMap((g) => g.originalFindings).slice(1),
      createdAt: new Date().toISOString(),
    });
  }

  return merged;
}

function computeOverallScore(findings: SecurityFinding[]): number {
  let score = 100;
  for (const f of findings) {
    switch (f.severity) {
      case "critical":
        score -= 40;
        break;
      case "high":
        score -= 20;
        break;
      case "medium":
        score -= 8;
        break;
      case "low":
        score -= 3;
        break;
    }
  }
  return Math.max(0, score);
}

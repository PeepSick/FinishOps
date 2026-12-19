import { targetRoot } from "./target";
import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  AuditFinding,
  ScanCategory,
  ScanFile,
  ScanIssue,
  ScanResult,
} from "./scan-types";
import { runUnwiredDetector } from "./unwired-detector";
import { runMockDetector, mockAuditFindings } from "./mock-detector";
import { softCompleteness } from "./ops";
import { scanUsbTrust } from "./security/usbplus";
import {
  API_DOC_REQUIREMENTS,
  DOC_REQUIREMENTS,
  README_REQUIREMENTS,
  normalizeDocText,
  termMatches,
} from "./scanner-i18n";

/**
 * FinishOps repository scanner.
 *
 * This module reads the repository on the server. It never invents a file,
 * score, TODO, or documentation node. Expected paths are only audit policy
 * targets; if they do not exist, they are returned as `present: false`.
 */

const IGNORED_DIRECTORIES = new Set([
  ".git",
  ".next",
  ".workspaces",
  "node_modules",
  "dist",
  "build",
  ".turbo",
]);

// Extensionless text files: only those whose name is in this list are read.
const TEXT_FILENAMES = new Set([
  "dockerfile",
  "makefile",
  "version",
  "license",
  "licence",
  "copying",
  "readme",
]);

const LOCKFILE_NAMES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "npm-shrinkwrap.json",
]);

const EXPECTED_PATHS = [
  "README.md",
  "LICENSE",
  "CHANGELOG.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "Dockerfile",
  ".github/workflows/ci.yml",
  "RELEASE_NOTES.md",
  "VERSION",
  "docs/adr/ADR-0012.md",
  "docs/adr/ADR-0013.md",
  "docs/rfc/RFC-0001.md",
  "docs/rfc/RFC-0002.md",
  "docs/rfc/RFC-0003.md",
  "docs/rfc/RFC-0004.md",
  "docs/rfc/RFC-0005.md",
  "docs/spec/SPEC-001.md",
  "docs/spec/SPEC-002.md",
  "docs/spec/SPEC-003.md",
  "docs/api/README.md",
  "docs/guides/README.md",
  "docs/guides/self-hosting.md",
  "docs/guides/troubleshooting.md",
  "docs/examples/README.md",
  "docs/examples/create-job.json",
  "docs/examples/callback.json",
  "bench/run.ts",
  "bench/report.md",
  "tests/edge-cases.test.ts",
  "tests/integration.test.ts",
  "tests/unit.test.ts",
];

const textExtensions = new Set([
  ".cjs",
  ".css",
  ".env",
  ".html",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".sql",
  ".svg",
  ".ts",
  ".tsx",
  ".txt",
  ".yml",
  ".yaml",
  ".info",
]);

function isTextCandidate(absolute: string): boolean {
  const base = path.basename(absolute).toLowerCase();
  const extension = path.extname(absolute).toLowerCase();
  return (
    textExtensions.has(extension) ||
    base.startsWith(".env") ||
    TEXT_FILENAMES.has(base) ||
    base.startsWith("dockerfile.")
  );
}

const toRelative = (root: string, absolute: string) =>
  path.relative(root, absolute).split(path.sep).join("/");

async function walk(root: string, current = root): Promise<string[]> {
  const entries = await fs.readdir(current, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    // Dot directories (.github, .claude) are scanned; only known noise
    // directories (.git, .next, node_modules...) are skipped.
    if (entry.isDirectory() && IGNORED_DIRECTORIES.has(entry.name)) continue;

    const absolute = path.join(current, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(root, absolute)));
    } else if (entry.isFile()) {
      files.push(absolute);
    }
  }

  return files;
}

async function readText(absolute: string) {
  if (!isTextCandidate(absolute)) return null;

  try {
    const stat = await fs.stat(absolute);
    if (stat.size > 1024 * 1024) return null;
    return await fs.readFile(absolute, "utf8");
  } catch {
    return null;
  }
}

function issuesFor(filePath: string, content: string | null): ScanIssue[] {
  if (!content) return [];
  const issues: ScanIssue[] = [];
  const todoMatches = content.match(/\b(?:TODO|FIXME)\b[^\n]*/gi) ?? [];
  for (const match of todoMatches.slice(0, 20)) {
    issues.push({ kind: /FIXME/i.test(match) ? "fixme" : "todo", note: match.trim().slice(0, 140) });
  }
  if (/coming soon|endpoint listesi gelecek|how-to'lar gelecek|\u00f6rnek json'lar gelecek|tbd/i.test(content)) {
    issues.push({ kind: "placeholder", note: "placeholder text" });
  }
  return issues;
}

function documentationReport(filePath: string, content: string | null): { score: number; missing: string[] } {
  if (!content) return { score: 0, missing: ["no content"] };
  const normalizedContent = normalizeDocText(content);
  const normalized = filePath.replace(/\\/g, "/").toLowerCase();
  const key = path.basename(filePath).toLowerCase();
  // Project README requirements apply ONLY to the root README; sub-READMEs like
  // docs/api/README.md are evaluated by their own heading structure.
  const requirements = normalized === "readme.md"
    ? README_REQUIREMENTS
    : normalized === "docs/api/readme.md"
      ? API_DOC_REQUIREMENTS
      : (DOC_REQUIREMENTS[key] ?? []);
  if (requirements.length === 0) {
    const headings = (content.match(/^#{1,3}\s/gm) ?? []).length;
    return { score: Math.min(100, headings >= 2 ? 100 : 70), missing: headings >= 2 ? [] : ["at least 2 headings"] };
  }
  const missing = requirements
    .filter((requirement) => !requirement.terms.some((term) => termMatches(normalizedContent, term)))
    .map((requirement) => requirement.label);
  const found = requirements.length - missing.length;
  const penalty = issuesFor(filePath, content).filter(
    (issue) => issue.kind === "todo" || issue.kind === "placeholder",
  ).length;
  return {
    score: Math.max(0, Math.min(100, Math.round((found / requirements.length) * 100) - penalty * 8)),
    missing,
  };
}

function isEdgeCaseCoveragePath(filePath: string): boolean {
  const base = path.basename(filePath).toLowerCase();
  return /^edge(?:[-_.]?cases?)?(?:[-_.]|$)/.test(base);
}

function isEdgeTestPath(filePath: string): boolean {
  const base = path.basename(filePath).toLowerCase();
  return /(?:^|[-_.])edge(?:[-_.]|$)/.test(base) || /(?:^|[-_.])edgecases?(?:[-_.]|$)/.test(base);
}

function scoreFile(filePath: string, content: string | null) {
  if (content === null || content.trim() === "") return 0;
  const base = path.basename(filePath).toLowerCase();
  if (base.endsWith(".md") || base === "readme.md") return documentationReport(filePath, content).score;
  if (isEdgeCaseCoveragePath(filePath)) {
    const covered = ["empty", "timeout", "concurr"].filter((word) => content.toLowerCase().includes(word)).length;
    return Math.round((covered / 3) * 100);
  }
  if (filePath.endsWith(".test.ts") || filePath.endsWith(".spec.ts")) {
    const tests = (content.match(/\b(?:test|it|describe)\s*\(/g) ?? []).length;
    return tests > 0 ? Math.min(100, 60 + tests * 10) : 30;
  }
  if (base === "dockerfile" || base.startsWith("dockerfile.")) {
    return content.includes("HEALTHCHECK") ? 100 : 50;
  }
  if (base === "version") {
    return /^v?\d+\.\d+\.\d+/.test(content.trim()) ? 100 : 50;
  }
  if (filePath.endsWith("ci.yml") || filePath.endsWith("ci.yaml")) {
    return /deploy|release/i.test(content) ? 100 : 50;
  }
  if (base === "package.json") return 100;
  return 100;
}

async function collectFiles(root: string): Promise<ScanFile[]> {
  const absoluteFiles = await walk(root);
  const byPath = new Map<string, ScanFile>();

  const results = await Promise.all(
    absoluteFiles.map(async (absolute) => {
      const relative = toRelative(root, absolute);
      const candidate = isTextCandidate(absolute);
      const content = candidate ? await readText(absolute) : null;
      let file: ScanFile;
      if (content === null) {
        file = {
          path: relative,
          present: true as const,
          completeness: 0,
          issues: candidate
            ? [{ kind: "unreadable" as const, note: "File could not be read (empty, too large or inaccessible)" }]
            : [],
        };
      } else if (content.trim() === "") {
        file = {
          path: relative,
          present: true as const,
          completeness: 0,
          issues: [{ kind: "unreadable" as const, note: "File is empty" }],
        };
      } else {
        const lowerBase = path.basename(relative).toLowerCase();
        if (lowerBase.endsWith(".md") || lowerBase === "readme.md") {
          const doc = documentationReport(relative, content);
          const missingIssues: ScanIssue[] = doc.missing.map((label) => ({
            kind: "missing-section",
            note: `missing section: ${label}`,
          }));
          file = {
            path: relative,
            present: true as const,
            completeness: doc.score,
            issues: [...issuesFor(relative, content), ...missingIssues],
          };
        } else {
          file = {
            path: relative,
            present: true as const,
            completeness: scoreFile(relative, content),
            issues: issuesFor(relative, content),
          };
        }
      }
      return { relative, file, content };
    }),
  );

  // VERSION ↔ package.json ↔ RELEASE_NOTES version consistency (if VERSION is readable).
  const versionEntry = results.find((entry) => entry.relative === "VERSION");
  const packageEntry = results.find((entry) => entry.relative === "package.json");
  const releaseNotesEntry = results.find((entry) => entry.relative === "RELEASE_NOTES.md");
  if (versionEntry?.content) {
    const version = versionEntry.content.trim().replace(/^v/i, "");
    let packageVersion: string | null = null;
    if (packageEntry?.content) {
      try {
        const parsed = JSON.parse(packageEntry.content) as { version?: unknown };
        packageVersion = typeof parsed.version === "string" ? parsed.version.replace(/^v/i, "") : null;
      } catch {
        packageVersion = null;
      }
    }
    const releaseVersion = releaseNotesEntry?.content
      ? releaseNotesEntry.content.match(/^##\s+v?(\d+\.\d+\.\d+[^\s]*)/m)?.[1] ?? null
      : null;
    const mismatches: string[] = [];
    if (packageVersion && packageVersion !== version) mismatches.push(`package.json ${packageVersion}`);
    if (releaseVersion && releaseVersion !== version) mismatches.push(`RELEASE_NOTES.md ${releaseVersion}`);
    if (mismatches.length > 0) {
      versionEntry.file.issues.push({
        kind: "missing-section",
        note: `version mismatch: VERSION ${version}, ${mismatches.join(", ")}`,
      });
      versionEntry.file.completeness = 50;
    }
  }

  for (const { relative, file } of results) {
    byPath.set(relative, file);
  }

  for (const expected of EXPECTED_PATHS) {
    if (!byPath.has(expected)) {
      byPath.set(expected, {
        path: expected,
        present: false,
        completeness: 0,
        issues: [],
      });
    }
  }

  return [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
}

function filesFor(files: ScanFile[], paths: string[]) {
  return paths.map(
    (target) =>
      files.find((file) => file.path === target) ?? {
        path: target,
        present: false,
        completeness: 0,
        issues: [],
      },
  );
}

function aggregate(
  files: ScanFile[],
  paths: string[],
  detail: (selected: ScanFile[]) => string,
) {
  const selected = filesFor(files, paths);
  const completeness = selected.length
    ? Math.round(selected.reduce((sum, file) => sum + (file.present ? file.completeness : 0), 0) / selected.length)
    : 0;
  return { completeness, detail: detail(selected) };
}

function existingPaths(files: ScanFile[], predicate: (file: ScanFile) => boolean) {
  return files.filter((file) => file.present && predicate(file)).map((file) => file.path);
}

function directorySummary(files: ScanFile[], prefix: string) {
  const selected = files.filter((file) => file.path.startsWith(`${prefix}/`));
  const present = selected.filter((file) => file.present).length;
  const missing = selected.filter((file) => !file.present).length;
  const issues = selected.flatMap((file) => file.issues);
  const completeness = selected.length
    ? Math.round(selected.reduce((sum, file) => sum + (file.present ? file.completeness : 0), 0) / selected.length)
    : 0;
  return { selected, present, missing, issues, completeness };
}

function findingsFor(files: ScanFile[]): AuditFinding[] {
  const source = existingPaths(files, (file) => /\.(ts|tsx|js|mjs|cjs)$/.test(file.path));
  const testFiles = existingPaths(files, (file) => /(?:\.test|\.spec)\.(?:ts|tsx|js|jsx)$/.test(file.path));
  const unitFiles = testFiles.filter((file) => !isEdgeTestPath(file) && !/integration|queries|finish/i.test(file));
  const integrationFiles = testFiles.filter((file) => /integration|queries|finish/i.test(file));
  const edgeFiles = testFiles.filter((file) => isEdgeTestPath(file));
  const docsAdr = directorySummary(files, "docs/adr");
  const docsRfc = directorySummary(files, "docs/rfc");
  const docsSpec = directorySummary(files, "docs/spec");
  const docsApi = directorySummary(files, "docs/api");
  const docsGuides = directorySummary(files, "docs/guides");
  const docsExamples = directorySummary(files, "docs/examples");
  const avg = (paths: string[]) => {
    const selected = filesFor(files, paths);
    return selected.length
      ? Math.round(selected.reduce((sum, file) => sum + (file.present ? file.completeness : 0), 0) / selected.length)
      : 0;
  };
  const securityFiles = files.filter((file) => /security|auth|rate-limit|gitleaks|audit/i.test(file.path));

  const make = (
    key: string,
    label: string,
    category: ScanCategory,
    paths: string[],
    value: { completeness: number; detail: string },
  ): AuditFinding => ({ key, label, category, paths, ...value });

  const readme = filesFor(files, ["README.md"])[0];
  const changelog = filesFor(files, ["CHANGELOG.md"])[0];
  const contributing = filesFor(files, ["CONTRIBUTING.md"])[0];
  const security = filesFor(files, ["SECURITY.md"])[0];
  const apiReadme = docsApi.selected.find((file) => file.path === "docs/api/README.md");
  const missingSections = (file: ScanFile | undefined) =>
    (file?.issues ?? [])
      .filter((issue) => issue.kind === "missing-section" && issue.note.startsWith("missing section: "))
      .map((issue) => issue.note.slice("missing section: ".length));
  const docDetail = (file: ScanFile | undefined, name: string, absent: string) => {
    if (!file?.present) return absent;
    const missing = missingSections(file);
    if (missing.length > 0) return `${name} missing sections: ${missing.join(", ")}`;
    if (file.completeness < 100) return `${name} incomplete: TODO/placeholder penalty (${file.completeness}/100)`;
    return `${name} complete`;
  };
  const docker = filesFor(files, ["Dockerfile"])[0];
  const ci = filesFor(files, [".github/workflows/ci.yml"])[0];
  const releaseNotes = filesFor(files, ["RELEASE_NOTES.md"])[0];
  const benchmark = filesFor(files, ["bench/run.ts", "bench/report.md"]);
  const version = filesFor(files, ["VERSION"])[0];
  const hasLockfile = files.some((f) => f.present && LOCKFILE_NAMES.has(path.basename(f.path).toLowerCase()));
  const apiDocsContent = docsApi.selected.length ? docsApi.completeness : 0;
  const docsApiPresence = docsApi.selected.length
    ? Math.round((docsApi.present / docsApi.selected.length) * 100)
    : 0;

  return [
    make("module-structure", "Module Structure", "architecture", source, aggregate(files, source, (selected) => selected.length > 0 ? `${selected.length} source files scanned` : "No source files found")),
    make("error-handling", "Error Handling", "architecture", source.filter((p) => /error|health|api/i.test(p)), aggregate(files, source.filter((p) => /error|health|api/i.test(p)), (selected) => selected.some((f) => f.present) ? "API and error flow scanned" : "API/error flow not found")),
    make("config-management", "Config & Secrets", "architecture", [".env.example", "package.json"], aggregate(files, [".env.example", "package.json"], (selected) => selected.some((f) => f.present) ? "Config files found (.env not expected)" : "No config file found")),
    make("unit-tests", "Unit Tests", "tests", unitFiles, aggregate(files, unitFiles, (selected) => selected.length ? `${selected.length} unit test files scanned` : "No unit test files found")),
    make("integration-tests", "Integration Tests", "tests", integrationFiles, aggregate(files, integrationFiles, (selected) => selected.length ? `${selected.length} integration test files scanned` : "No integration test files found")),
    make("edge-cases", "Edge Case Tests", "tests", edgeFiles, aggregate(files, edgeFiles, (selected) => selected.length ? `${selected.reduce((sum, f) => sum + f.issues.filter((i) => i.kind === "todo").length, 0)} open edge cases` : "No edge case tests found")),
    make("coverage-report", "Coverage Report", "tests", ["coverage/lcov.info"], aggregate(files, ["coverage/lcov.info"], (selected) => selected[0]?.present ? "Coverage report found" : "No coverage report")),
    make("readme", "README.md", "documentation", ["README.md"], { completeness: readme.present ? readme.completeness : 0, detail: docDetail(readme, "README", "README.md not found") }),
    make("api-docs", "API Documentation", "documentation", ["docs/api/README.md"], { completeness: apiDocsContent, detail: !apiReadme?.present ? "docs/api/README.md not found" : missingSections(apiReadme).length ? `API documentation missing sections: ${missingSections(apiReadme).join(", ")}` : apiDocsContent < 100 ? `API documentation partial (${apiDocsContent}/100)` : "API documentation complete" }),
    make("changelog", "CHANGELOG.md", "documentation", ["CHANGELOG.md"], { completeness: changelog.present ? changelog.completeness : 0, detail: docDetail(changelog, "CHANGELOG", "CHANGELOG.md not found") }),
    make("contributing", "CONTRIBUTING.md", "documentation", ["CONTRIBUTING.md"], { completeness: contributing.present ? contributing.completeness : 0, detail: docDetail(contributing, "CONTRIBUTING", "CONTRIBUTING.md not found") }),
    make("inline-docs", "Inline Code Docs", "documentation", source, { completeness: source.filter((p) => /\.tsx?$/.test(p)).length > 0 ? 100 : 0, detail: "Source files and public API scanned" }),
    make("docs-adr", "docs/adr/", "documentation", docsAdr.selected.map((f) => f.path), { completeness: docsAdr.completeness, detail: `${docsAdr.present}/${docsAdr.selected.length} ADR files present` }),
    make("docs-rfc", "docs/rfc/", "documentation", docsRfc.selected.map((f) => f.path), { completeness: docsRfc.completeness, detail: `${docsRfc.present}/${docsRfc.selected.length} RFC files present` }),
    make("docs-spec", "docs/spec/", "documentation", docsSpec.selected.map((f) => f.path), { completeness: docsSpec.completeness, detail: `${docsSpec.present}/${docsSpec.selected.length} SPEC files present · ${docsSpec.issues.filter((i) => i.kind === "todo").length} TODO` }),
    make("docs-api", "docs/api/", "documentation", docsApi.selected.map((f) => f.path), { completeness: docsApiPresence, detail: `${docsApi.present}/${docsApi.selected.length} API files present` }),
    make("docs-guides", "docs/guides/", "documentation", docsGuides.selected.map((f) => f.path), { completeness: docsGuides.completeness, detail: `${docsGuides.present}/${docsGuides.selected.length} guide files present` }),
    make("docs-examples", "docs/examples/", "documentation", docsExamples.selected.map((f) => f.path), { completeness: docsExamples.completeness, detail: `${docsExamples.present}/${docsExamples.selected.length} example files present` }),
    make("secrets-scan", "Secrets Scan", "security", [".gitignore", ".env.example"], { completeness: files.some((f) => f.path === ".gitignore" && f.present) ? 100 : 0, detail: files.some((f) => f.path === ".gitignore" && f.present) ? "Ignore rules present" : "No secret file ignore rule found" }),
    make("dep-audit", "Dependency Audit", "security", ["package.json", ...LOCKFILE_NAMES], { completeness: hasLockfile ? 100 : 50, detail: hasLockfile ? "Lockfile found" : "Lockfile not found" }),
    make("security-md", "SECURITY.md", "security", ["SECURITY.md"], { completeness: security.present ? security.completeness : 0, detail: docDetail(security, "SECURITY.md", "SECURITY.md not found") }),
    make("rate-limiting", "Rate Limiting", "security", securityFiles.filter((p) => /rate-limit/i.test(p.path)).map((f) => f.path), { completeness: securityFiles.some((f) => /rate-limit/i.test(f.path)) ? 100 : 0, detail: securityFiles.some((f) => /rate-limit/i.test(f.path)) ? "Rate limit middleware found" : "Rate limit middleware not found" }),
    make("auth-checklist", "Auth Checklist", "security", securityFiles.filter((p) => /auth|owasp/i.test(p.path)).map((f) => f.path), { completeness: securityFiles.some((f) => /auth|owasp/i.test(f.path)) ? 100 : 0, detail: securityFiles.some((f) => /auth|owasp/i.test(f.path)) ? "Auth/security checks found" : "Auth/security checklist not found" }),
    make("ci-pipeline", "CI/CD Pipeline", "release", [".github/workflows/ci.yml"], { completeness: ci.present ? ci.completeness : 0, detail: ci.present ? (ci.completeness >= 100 ? "CI deploy pipeline complete" : "CI present, deploy step missing") : "CI workflow not found" }),
    make("docker", "Docker Image", "release", ["Dockerfile"], { completeness: docker.present ? docker.completeness : 0, detail: docker.present ? (docker.completeness >= 100 ? "Docker healthcheck complete" : "Dockerfile needs improvement") : "Dockerfile not found" }),
    make("release-notes", "Release Notes", "release", ["RELEASE_NOTES.md"], { completeness: releaseNotes.present ? releaseNotes.completeness : 0, detail: docDetail(releaseNotes, "Release Notes", "RELEASE_NOTES.md not found") }),
    make("benchmark-report", "Benchmark Report", "release", ["bench/run.ts", "bench/report.md"], { completeness: benchmark.length && benchmark.every((f) => f.present) ? 100 : 0, detail: benchmark.every((f) => f.present) ? "Benchmark script + report found" : "Benchmark script/report missing" }),
    make("versioning", "Version Bump", "release", ["VERSION"], { completeness: version.present ? version.completeness : 0, detail: version.present ? (version.issues.find((i) => i.note.startsWith("version mismatch"))?.note ?? (version.completeness >= 100 ? "VERSION ready (versions consistent)" : "VERSION invalid")) : "VERSION file not found" }),
  ];
}

/**
 * Audit Engine integration (FO-2): adds the unwired-detector (the version of
 * mock-detector with blind spots closed) as two audit findings in the "unwired"
 * category. These two findings become tasks in the Finish Queue via TASK_SPECS
 * (`ops.ts`) — no second queue is built, the existing
 * syncFindings/reconcileTasks mechanism is used.
 */
/**
 * mock-detector (v2) integration: `tools/mock-detector.mjs --json --all` runs as
 * a child process and is converted into two audit items (`mock-high`, `mock-medium`).
 * If the engine does not run, items count as 0 (no evidence) — never silently ignored.
 */
function mockFindings(root: string): AuditFinding[] {
  return mockAuditFindings(runMockDetector(root)) as AuditFinding[];
}

/**
 * USB+ Trust Layer (secscan) audit item: `skill-trust`.
 *  - If the repo has no skill/MCP definition, 100 (out of scope, explicitly stated in the note).
 *  - Only critical/high findings lock the DoD gate: penalty 40/25 points;
 *    a single high finding drops the score to 75 (below DOD_CATEGORY_MIN=80).
 *  - medium/low are advisory penalties (remaining floor 85) but do not drop below 80,
 *    so they do not lock the release.
 *  - A scan error counts as 0 (no evidence, never silently ignored).
 */
async function skillTrustFindings(root: string): Promise<AuditFinding[]> {
  try {
    const report = await scanUsbTrust(root);
    if (report.scanned.units === 0) {
      return [{
        key: "skill-trust",
        label: "Skill/MCP Trust (USB+)",
        category: "security",
        paths: [],
        completeness: 100,
        detail: "USB+ Trust Layer: no skill/MCP definition to scan (out of scope — searches .claude/skills, SKILL.md, .mcp.json)",
      }];
    }
    const blocking = report.findings.filter((f) => f.severity === "critical" || f.severity === "high");
    const advisory = report.findings.filter((f) => f.severity === "medium" || f.severity === "low");
    const blockingPenalty = report.summary.critical * 40 + report.summary.high * 25;
    // Advisory cap 15 points: alone it does not drop the score below 85 (DoD threshold 80).
    const advisoryPenalty = Math.min(15, report.summary.medium * 3 + report.summary.low * 1);
    const completeness = Math.max(0, 100 - blockingPenalty - advisoryPenalty);
    const sample = blocking.slice(0, 3).map((f) => `${f.file}:${f.line} ${f.rule}`).join(", ");
    return [{
      key: "skill-trust",
      label: "Skill/MCP Trust (USB+)",
      category: "security",
      paths: [...new Set(report.findings.map((f) => f.file))],
      completeness,
      detail: blocking.length === 0
        ? advisory.length === 0
          ? `${report.scanned.units} skill/MCP units scanned (${report.scanned.skills} skill, ${report.scanned.mcpServers} MCP) — no undeclared capability / critical-high violations`
          : `${report.scanned.units} skill/MCP units scanned (${report.scanned.skills} skill, ${report.scanned.mcpServers} MCP) — no critical-high violations; ${advisory.length} medium/low warnings (advisory, do not lock the release)`
        : `${blocking.length} high/critical contract violations (${report.scanned.skills} skill, ${report.scanned.mcpServers} MCP scanned) — ${sample}`,
    }];
  } catch (error) {
    return [{
      key: "skill-trust",
      label: "Skill/MCP Trust (USB+)",
      category: "security",
      paths: [],
      completeness: 0,
      detail: `USB+ Trust Layer did not run — ${(error as Error).message} (no evidence, counts as 0)`,
    }];
  }
}

function unwiredFindings(root: string): AuditFinding[] {
  const result = runUnwiredDetector(root);
  const modules = result.testOnlyModules;
  const orphans = result.orphanRoutes;

  const sample = (list: { file: string; line: number }[]) =>
    list.slice(0, 3).map((f) => `${f.file}:${f.line}`).join(", ");

  // Soft penalty: 1 finding = 93, 10 findings = 50, many findings do not stick at 0 (floor 5).
  const modulesCompleteness = softCompleteness(modules.length, 10);
  const orphansCompleteness = softCompleteness(orphans.length, 10);

  return [
    {
      key: "unwired-modules",
      label: "Unwired Modules",
      category: "unwired",
      paths: [...new Set(modules.map((f) => f.file))],
      completeness: modulesCompleteness,
      detail:
        modules.length === 0
          ? "No high-priority unwired modules"
          : `${modules.length} exports are never called in production (test/re-export only) — ${sample(modules)}`,
    },
    {
      key: "orphan-routes",
      label: "Orphan API Routes",
      category: "unwired",
      paths: [...new Set(orphans.map((f) => f.file))],
      completeness: orphansCompleteness,
      detail:
        orphans.length === 0
          ? "All client fetch(\"/api/...\") calls match a server route"
          : `${orphans.length} client calls match no server route — ${sample(orphans)}`,
    },
  ];
}

export async function scanRepository(root = targetRoot()): Promise<ScanResult> {
  const files = await collectFiles(root);
  return {
    root,
    files,
    findings: [...findingsFor(files), ...unwiredFindings(root), ...mockFindings(root), ...(await skillTrustFindings(root))],
    fileCount: files.filter((file) => file.present).length,
  };
}

/**
 * mock-detector runner — brings "written but unwired" code into the FinishOps audit.
 *
 * The engine lives in `tools/mock-detector.mjs` (single implementation, MIT). This module
 * only runs it as a child process, parses its `--json` output and
 * produces an audit finding (`unwired` category). `unwired-detector.ts` covers two
 * known blind spots of the engine (test-only export, client→missing route);
 * mock-detector provides broad coverage (dead button, dead form, hardcoded data screen,
 * swallowed error, fake behavior...). The two complement each other.
 *
 * Security boundary:
 *  - The engine only reads, writes nothing to the target (locked by tests).
 *  - Execution uses `spawnSync`, NO shell; the directory argument never enters a shell.
 *  - Output size and time are bounded; a crashing/truncated run is not "clean",
 *    it is reported as an error (never silently an empty result).
 *  - The engine itself runs with node, has no network access (pure filesystem scan).
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { softCompleteness } from "./ops";

export type MockSeverity = "yuksek" | "orta" | "dusuk";

export interface MockFinding {
  severity: MockSeverity;
  kind: string;
  file: string;
  line: number;
  detail: string;
}

export interface MockDetectorReport {
  root: string;
  scanned: number;
  checked: number;
  entries: number;
  summary: { yuksek: number; orta: number; dusuk: number };
  notes: string[];
  findings: MockFinding[];
}

export interface MockDetectorResult {
  /** true: the engine ran and the report was parsed */
  ran: boolean;
  /** true: the engine never ran or produced invalid output (no report) */
  error?: string;
  report: MockDetectorReport | null;
  durationMs: number;
}

/** The single copy of the engine in this repo. Can be overridden with FINISHOPS_MOCK_DETECTOR. */
export function mockDetectorScript(): string {
  const override = process.env.FINISHOPS_MOCK_DETECTOR;
  if (override && existsSync(override)) return override;
  return path.join(process.cwd(), "tools", "mock-detector.mjs");
}

const MAX_BUFFER = 64 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 120_000;

function timeoutMs(): number {
  const raw = Number(process.env.FINISHOPS_MOCK_DETECTOR_TIMEOUT_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_TIMEOUT_MS;
}

function isSeverity(v: unknown): v is MockSeverity {
  return v === "yuksek" || v === "orta" || v === "dusuk";
}

/** Validates the engine's JSON output; returns null if malformed. */
export function parseMockReport(raw: string): MockDetectorReport | null {
  try {
    const parsed = JSON.parse(raw) as Partial<MockDetectorReport>;
    if (!parsed || !Array.isArray(parsed.findings) || typeof parsed.summary !== "object" || parsed.summary === null) {
      return null;
    }
    const findings: MockFinding[] = [];
    for (const f of parsed.findings as Partial<MockFinding>[]) {
      if (!f || !isSeverity(f.severity) || typeof f.kind !== "string" || typeof f.file !== "string") continue;
      findings.push({
        severity: f.severity,
        kind: f.kind,
        file: f.file,
        line: typeof f.line === "number" ? f.line : 0,
        detail: typeof f.detail === "string" ? f.detail : "",
      });
    }
    return {
      root: typeof parsed.root === "string" ? parsed.root : "",
      scanned: typeof parsed.scanned === "number" ? parsed.scanned : 0,
      checked: typeof parsed.checked === "number" ? parsed.checked : 0,
      entries: typeof parsed.entries === "number" ? parsed.entries : 0,
      summary: {
        yuksek: typeof parsed.summary.yuksek === "number" ? parsed.summary.yuksek : 0,
        orta: typeof parsed.summary.orta === "number" ? parsed.summary.orta : 0,
        dusuk: typeof parsed.summary.dusuk === "number" ? parsed.summary.dusuk : 0,
      },
      notes: Array.isArray(parsed.notes) ? parsed.notes.filter((n): n is string => typeof n === "string") : [],
      findings,
    };
  } catch {
    return null;
  }
}

/**
 * Runs `tools/mock-detector.mjs --json --all <root>`.
 * Never throws: returns in the error field, the caller makes the decision.
 */
export function runMockDetector(root: string): MockDetectorResult {
  const started = Date.now();
  const script = mockDetectorScript();
  if (!existsSync(script)) {
    return { ran: false, error: `mock-detector not found: ${script}`, report: null, durationMs: 0 };
  }
  if (!existsSync(root)) {
    return { ran: false, error: `no directory to scan: ${root}`, report: null, durationMs: 0 };
  }

  const r = spawnSync(process.execPath, [script, root, "--json", "--all"], {
    encoding: "utf8",
    shell: false,
    maxBuffer: MAX_BUFFER,
    timeout: timeoutMs(),
    windowsHide: true,
    // Keep the engine environment-independent: user color/CI settings must not corrupt JSON
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
  });

  const durationMs = Date.now() - started;
  if (r.error) {
    const timedOut = (r.error as NodeJS.ErrnoException).code === "ETIMEDOUT";
    return {
      ran: false,
      error: timedOut ? `mock-detector timed out (${timeoutMs()} ms)` : `mock-detector could not run: ${r.error.message}`,
      report: null,
      durationMs,
    };
  }
  // 0 = clean or findings without strict, 1 = --strict high findings (no strict here), 2 = usage error
  if (r.status !== 0 && r.status !== 1) {
    return {
      ran: false,
      error: `mock-detector exit code ${r.status}: ${(r.stderr || "").trim().slice(0, 200) || "unknown error"}`,
      report: null,
      durationMs,
    };
  }
  const report = parseMockReport(r.stdout || "");
  if (!report) {
    return { ran: false, error: "mock-detector output could not be parsed (invalid JSON)", report: null, durationMs };
  }
  return { ran: true, report, durationMs };
}

/* ------------------------------------------------------------------ */
/*  Audit finding: two items in the unwired category                  */
/* ------------------------------------------------------------------ */

export interface MockAuditFinding {
  key: string;
  label: string;
  category: "unwired";
  paths: string[];
  completeness: number;
  detail: string;
}

const KIND_LABEL: Record<string, string> = {
  "sahte-veri-ekrani": "fake data screen",
  "islevsiz-dugme": "dead button",
  "bos-handler": "empty handler",
  "olu-form": "dead form",
  "bos-govde": "empty body",
  "yutulan-hata": "swallowed error",
  "donmus-state": "frozen state",
  "mock-import": "mock import",
  "yetim-dosya": "orphan file",
  "kullanilmayan-import": "unused import",
  "olu-ihracat": "dead export",
  "susturulmus-uyari": "suppressed warning",
  "sabit-veri": "hardcoded data",
  "sahte-davranis": "fake behavior",
  "oksuz-uc": "orphan API endpoint",
  "eksik-env": "missing env",
  "olu-link": "dead link",
  "ornek-veri": "sample data",
  "mock-isareti": "mock marker",
  "yarim-is": "half-done work",
};

/**
 * Converts the mock-detector report into two audit items:
 *  - `mock-high`  : high-severity findings (work that looks done but is unwired)
 *  - `mock-medium`: medium + low severity findings (cleanup/suspicion list)
 *
 * Scoring: soft exponential curve preventing saturation (softCompleteness).
 * High findings use halfLife=10; medium/low are weighted (medium=1, low=0.25)
 * with halfLife=30; zero findings = 100, floor 5 when findings exist
 * (0 is used only when the engine did not run / there is no evidence).
 */
export function mockAuditFindings(result: MockDetectorResult): MockAuditFinding[] {
  if (!result.ran || !result.report) {
    const reason = result.error ?? "mock-detector did not run";
    return [
      {
        key: "mock-high",
        label: "Unwired Work (mock-detector)",
        category: "unwired",
        paths: [],
        completeness: 0,
        detail: `mock-detector did not run — ${reason} (this item has no evidence and counts as 0)`,
      },
      {
        key: "mock-medium",
        label: "Cleanup Suspicion (mock-detector)",
        category: "unwired",
        paths: [],
        completeness: 0,
        detail: `mock-detector did not run — ${reason} (this item has no evidence and counts as 0)`,
      },
    ];
  }

  const report = result.report;
  const high = report.findings.filter((f) => f.severity === "yuksek");
  const rest = report.findings.filter((f) => f.severity !== "yuksek");

  const sample = (list: MockFinding[]) =>
    list
      .slice(0, 3)
      .map((f) => `${f.file}:${f.line} (${KIND_LABEL[f.kind] ?? f.kind})`)
      .join(", ");

  const highCompleteness = softCompleteness(high.length, 10);
  const mediumCompleteness = softCompleteness(report.summary.orta + report.summary.dusuk * 0.25, 30);

  return [
    {
      key: "mock-high",
      label: "Unwired Work (mock-detector)",
      category: "unwired",
      paths: [...new Set(high.map((f) => f.file))],
      completeness: highCompleteness,
      detail:
        high.length === 0
          ? "No high-severity mock-detector findings (dead button/dead form/hardcoded data screen/empty body)"
          : `${high.length} high-severity findings — may be written but unwired: ${sample(high)}`,
    },
    {
      key: "mock-medium",
      label: "Cleanup Suspicion (mock-detector)",
      category: "unwired",
      paths: [...new Set(rest.map((f) => f.file))],
      completeness: mediumCompleteness,
      detail:
        rest.length === 0
          ? "No medium/low severity mock-detector findings"
          : `${rest.length} medium/low suspicions (${report.summary.orta} medium, ${report.summary.dusuk} low): ${sample(rest)}`,
    },
  ];
}

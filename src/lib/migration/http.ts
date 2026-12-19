import type { MigrationAnalysisDepth, MigrationConstraints, MigrationRequest, TechnologyCategory } from "./types";

const CATEGORIES: TechnologyCategory[] = [
  "language", "desktop", "mobile", "frontend", "backend", "database", "runtime",
  "api-protocol", "architecture", "deployment", "other",
];
const DEPTHS: MigrationAnalysisDepth[] = ["quick", "standard", "deep"];

function cleanString(value: unknown, max = 120): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function cleanBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function cleanConstraints(value: unknown): MigrationConstraints | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const input = value as Record<string, unknown>;
  const out: MigrationConstraints = {};
  if (typeof input.preservePublicApi === "boolean") out.preservePublicApi = input.preservePublicApi;
  if (typeof input.preserveData === "boolean") out.preserveData = input.preserveData;
  if (input.maxEffort === "low" || input.maxEffort === "medium" || input.maxEffort === "high" || input.maxEffort === "UNKNOWN") {
    out.maxEffort = input.maxEffort;
  }
  if (typeof input.teamSize === "number" && Number.isFinite(input.teamSize) && input.teamSize >= 0 && input.teamSize <= 100_000) {
    out.teamSize = input.teamSize;
  } else if (input.teamSize === "UNKNOWN") {
    out.teamSize = "UNKNOWN";
  }
  if (input.deadline === null) out.deadline = null;
  else if (typeof input.deadline === "string" && input.deadline.trim()) out.deadline = input.deadline.trim().slice(0, 40);
  return out;
}

export type ParseResult = { ok: true; request: MigrationRequest } | { ok: false; error: string };

/** Strictly allowlisted request normalization. Root paths and unknown keys are never accepted. */
export function parseMigrationRequest(raw: unknown): ParseResult {
  if (raw === undefined || raw === null) return { ok: true, request: {} };
  if (typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Request body must be a JSON object" };
  const input = raw as Record<string, unknown>;
  if (input.targetTechnology !== undefined && input.targetTechnology !== null && typeof input.targetTechnology !== "string") {
    return { ok: false, error: "targetTechnology must be a string or null" };
  }
  if (input.currentTechnology !== undefined && input.currentTechnology !== null && typeof input.currentTechnology !== "string") {
    return { ok: false, error: "currentTechnology must be a string or null" };
  }
  if (input.targetCategory !== undefined && input.targetCategory !== null && !CATEGORIES.includes(input.targetCategory as TechnologyCategory)) {
    return { ok: false, error: "Invalid targetCategory" };
  }
  if (input.analysisDepth !== undefined && !DEPTHS.includes(input.analysisDepth as MigrationAnalysisDepth)) {
    return { ok: false, error: "Invalid analysisDepth" };
  }
  const request: MigrationRequest = {
    targetTechnology: cleanString(input.targetTechnology, 120),
    currentTechnology: cleanString(input.currentTechnology, 120),
    targetCategory: (input.targetCategory as TechnologyCategory | null | undefined) ?? null,
    analysisDepth: (input.analysisDepth as MigrationAnalysisDepth | undefined) ?? "standard",
    includeBenchmarkPlan: cleanBoolean(input.includeBenchmarkPlan),
    includePocPlan: cleanBoolean(input.includePocPlan),
    approveBenchmarkRun: cleanBoolean(input.approveBenchmarkRun) === true,
    approveExternalTransfer: cleanBoolean(input.approveExternalTransfer) === true,
    preservePublicApi: cleanBoolean(input.preservePublicApi),
    constraints: cleanConstraints(input.constraints),
  };
  return { ok: true, request };
}

export function requestFromSearchParams(params: URLSearchParams): MigrationRequest {
  const target = params.get("targetTechnology") ?? params.get("target") ?? null;
  const current = params.get("currentTechnology") ?? params.get("current") ?? null;
  const category = params.get("targetCategory");
  const depth = params.get("analysisDepth");
  return {
    targetTechnology: target ? target.slice(0, 120) : null,
    currentTechnology: current && current.trim() ? current.trim().slice(0, 120) : null,
    targetCategory: category && CATEGORIES.includes(category as TechnologyCategory) ? (category as TechnologyCategory) : null,
    analysisDepth: depth && DEPTHS.includes(depth as MigrationAnalysisDepth) ? (depth as MigrationAnalysisDepth) : "standard",
    includeBenchmarkPlan: params.get("includeBenchmarkPlan") !== "false",
    includePocPlan: params.get("includePocPlan") === "true",
    approveBenchmarkRun: params.get("approveBenchmarkRun") === "true",
    approveExternalTransfer: params.get("approveExternalTransfer") === "true",
    preservePublicApi: params.get("preservePublicApi") === "true",
  };
}

const MAX_BODY_BYTES = 16 * 1024;

export async function readJsonBody(req: Request): Promise<{ ok: true; body: unknown } | { ok: false; error: string }> {
  const contentType = req.headers.get("content-type") ?? "";
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return { ok: false, error: "Request body too large" };
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return { ok: false, error: "Request body too large" };
  if (!text.trim()) return { ok: true, body: {} };
  // Type required: browsers' bodies without a preflight (CSRF-prone) are not accepted.
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return { ok: false, error: "Content-Type must be application/json" };
  }
  try {
    return { ok: true, body: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, error: "Invalid JSON body" };
  }
}

export function migrationErrorResponse(error: unknown): { error: string } {
  void error;
  return { error: "Migration analysis failed. Check server logs and retry." };
}

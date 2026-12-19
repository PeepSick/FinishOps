import type {
  BenchmarkApprovalRequest,
  BenchmarkApprovalResponse,
  DiscoveryResponse,
  MigrationEvidence,
  MigrationExportFormat,
  MigrationRequest,
  MigrationResponse,
  NormalizedMigrationRequest,
} from "@/lib/migration/types";
import { UNKNOWN, type KnownOrUnknown } from "@/lib/migration/types";

export type LoadResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status?: number };

export interface ExportResult {
  filename: string;
  content: string;
  contentType: string;
}

export interface JobStatus {
  status: string;
  error: string | null;
}

function pickError(data: unknown, fallback: string): string {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.error === "string" && record.error.trim()) return record.error;
    if (typeof record.message === "string" && record.message.trim()) return record.message;
  }
  return fallback;
}

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { error: text.slice(0, 300) };
  }
}

export async function fetchMigrationDiscovery(
  fetcher: typeof fetch = fetch,
): Promise<LoadResult<DiscoveryResponse>> {
  try {
    const res = await fetcher("/api/migration/discovery", { cache: "no-store" });
    const data = await readJson(res);
    if (!res.ok) {
      return {
        ok: false,
        error: pickError(data, `Discovery API returned HTTP ${res.status}`),
        status: res.status,
      };
    }
    return { ok: true, data: data as DiscoveryResponse };
  } catch (error) {
    console.error("[migration] Failed to load discovery:", error);
    return { ok: false, error: "Discovery API could not be reached." };
  }
}

export async function runMigrationAnalysis(
  request: MigrationRequest,
  fetcher: typeof fetch = fetch,
): Promise<LoadResult<MigrationResponse>> {
  try {
    const res = await fetcher("/api/migration/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });
    const data = await readJson(res);
    if (!res.ok) {
      return {
        ok: false,
        error: pickError(data, `Analysis API returned HTTP ${res.status}`),
        status: res.status,
      };
    }
    return { ok: true, data: data as MigrationResponse };
  } catch (error) {
    console.error("[migration] Failed to run analysis:", error);
    return { ok: false, error: "Analysis API could not be reached." };
  }
}

export function parseExportFilename(
  contentDisposition: string | null,
  format: MigrationExportFormat,
): string {
  const fallback = `migration-advisor.${format === "markdown" ? "md" : "json"}`;
  if (!contentDisposition) return fallback;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].trim().replace(/^"|"$/g, ""));
    } catch {
      return fallback;
    }
  }
  const quoted = /filename="([^"]+)"/i.exec(contentDisposition);
  if (quoted?.[1]) return quoted[1].trim() || fallback;
  const plain = /filename=([^;]+)/i.exec(contentDisposition);
  if (plain?.[1]) return plain[1].trim().replace(/^"|"$/g, "") || fallback;
  return fallback;
}

export async function exportMigrationReport(
  format: MigrationExportFormat,
  request: MigrationRequest,
  fetcher: typeof fetch = fetch,
): Promise<LoadResult<ExportResult>> {
  try {
    const res = await fetcher(`/api/migration/export?format=${format}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });
    if (!res.ok) {
      const data = await readJson(res);
      return {
        ok: false,
        error: pickError(data, `Export API returned HTTP ${res.status}`),
        status: res.status,
      };
    }
    const content = await res.text();
    return {
      ok: true,
      data: {
        filename: parseExportFilename(res.headers.get("content-disposition"), format),
        content,
        contentType:
          res.headers.get("content-type") ??
          (format === "markdown" ? "text/markdown; charset=utf-8" : "application/json"),
      },
    };
  } catch (error) {
    console.error("[migration] Failed to export report:", error);
    return { ok: false, error: "Export API could not be reached." };
  }
}

export function downloadExportFile(
  filename: string,
  content: string,
  contentType: string,
): void {
  if (typeof document === "undefined" || typeof URL === "undefined") return;
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function requestBenchmarkApproval(
  approve: boolean,
  targetTechnology: string | null,
  fetcher: typeof fetch = fetch,
): Promise<LoadResult<BenchmarkApprovalResponse>> {
  const body: BenchmarkApprovalRequest = { approve, targetTechnology };
  try {
    const res = await fetcher("/api/migration/benchmark", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await readJson(res);
    if (!res.ok) {
      return {
        ok: false,
        error: pickError(data, `Benchmark API returned HTTP ${res.status}`),
        status: res.status,
      };
    }
    return { ok: true, data: data as BenchmarkApprovalResponse };
  } catch (error) {
    console.error("[migration] Failed to request benchmark:", error);
    return { ok: false, error: "Benchmark API could not be reached." };
  }
}

export async function fetchMigrationJob(
  jobId: number,
  fetcher: typeof fetch = fetch,
): Promise<LoadResult<JobStatus>> {
  try {
    const res = await fetcher(`/api/jobs/${jobId}`, { cache: "no-store" });
    const data = await readJson(res);
    if (!res.ok) {
      return {
        ok: false,
        error: pickError(data, `Jobs API returned HTTP ${res.status}`),
        status: res.status,
      };
    }
    const record = data as {
      job?: { status?: string; error?: string | null };
      status?: string;
      error?: string | null;
    };
    const job = record.job ?? record;
    return {
      ok: true,
      data: {
        status: typeof job.status === "string" ? job.status : "unknown",
        error: typeof job.error === "string" ? job.error : null,
      },
    };
  } catch (error) {
    console.error("[migration] Failed to poll benchmark job:", error);
    return { ok: false, error: "Jobs API could not be reached." };
  }
}

export function isUnknownValue<T>(value: KnownOrUnknown<T>): value is typeof UNKNOWN {
  return value === UNKNOWN || value === null || value === undefined;
}

/** Repository-detected current technology used when the field is left empty. */
export function detectedCurrentTechnology(discovery: DiscoveryResponse | null): string {
  if (!discovery) return "";
  const repo = discovery.repository;
  if (repo.primaryLanguage && repo.primaryLanguage !== UNKNOWN) return repo.primaryLanguage;
  const primary = repo.technologies.find((tech) => tech.role === "primary");
  return primary?.name ?? repo.technologies[0]?.name ?? "";
}

export function formatNumber(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(1).replace(/\.0$/, "");
}

export function formatDateTime(iso: string | null | undefined, intl: string): string {
  if (!iso) return UNKNOWN;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(intl, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function evidenceLabel(evidence: MigrationEvidence): string {
  if (evidence.kind === "dependency") {
    const dep = evidence.dependency ?? evidence.note;
    return `${dep}${evidence.version ? `@${evidence.version}` : ""}`;
  }
  if (evidence.kind === "measurement") {
    const metric = evidence.metric ?? evidence.note;
    const value =
      typeof evidence.value === "number"
        ? `=${formatNumber(evidence.value)}${evidence.unit ? ` ${evidence.unit}` : ""}`
        : "";
    return `${metric}${value}`;
  }
  if (evidence.file) {
    return `${evidence.file}${typeof evidence.line === "number" ? `:${evidence.line}` : ""}`;
  }
  return evidence.id;
}

export function evidenceWithLocation(evidence: MigrationEvidence): string[] {
  const parts: string[] = [];
  if (evidence.file) {
    parts.push(
      typeof evidence.line === "number"
        ? `${evidence.file}:${evidence.line}`
        : evidence.file,
    );
  }
  if (evidence.dependency) {
    parts.push(
      `${evidence.dependency}${evidence.version ? `@${evidence.version}` : ""}`,
    );
  }
  if (evidence.metric) {
    parts.push(
      typeof evidence.value === "number"
        ? `${evidence.metric}=${formatNumber(evidence.value)}${evidence.unit ? ` ${evidence.unit}` : ""}`
        : evidence.metric,
    );
  }
  return parts;
}

export function requestFromNormalized(
  normalized: NormalizedMigrationRequest,
): MigrationRequest {
  return {
    targetTechnology: normalized.targetTechnology,
    currentTechnology: normalized.currentTechnology ?? null,
    targetCategory: normalized.targetCategory,
    analysisDepth: normalized.analysisDepth,
    includeBenchmarkPlan: normalized.includeBenchmarkPlan,
    includePocPlan: normalized.includePocPlan,
    approveBenchmarkRun: false,
    approveExternalTransfer: normalized.approveExternalTransfer,
    preservePublicApi: normalized.preservePublicApi,
    constraints: normalized.constraints,
  };
}

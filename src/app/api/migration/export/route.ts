import { analyzeMigration } from "@/lib/migration/engine";
import { exportMigration } from "@/lib/migration/export";
import { parseMigrationRequest, readJsonBody, requestFromSearchParams, migrationErrorResponse } from "@/lib/migration/http";
import { guardMigrationAnalysis } from "@/lib/migration/guard";
import { redactMigrationText } from "@/lib/migration/intelligence";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";
import type { MigrationExportFormat, MigrationRequest } from "@/lib/migration/types";

export const dynamic = "force-dynamic";

function formatFrom(req: Request): MigrationExportFormat | null {
  const raw = new URL(req.url).searchParams.get("format") ?? "json";
  return raw === "json" || raw === "markdown" ? raw : null;
}

function exportResponse(result: Awaited<ReturnType<typeof analyzeMigration>>, format: MigrationExportFormat) {
  const content = exportMigration(result, format);
  const filename = `finishops-migration-raporu.${format === "markdown" ? "md" : "json"}`;
  return new Response(content, {
    status: 200,
    headers: {
      "content-type": format === "markdown" ? "text/markdown; charset=utf-8" : "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}

async function handle(req: Request, request: MigrationRequest) {
  const format = formatFrom(req);
  if (!format) return Response.json({ error: "format must be json or markdown" }, { status: 400 });
  try {
    const userId = await requireWorkspaceUserId();
    enterWorkspace(userId);
    const denied = guardMigrationAnalysis(userId);
    if (denied) return denied;
    const result = await analyzeMigration(request);
    return exportResponse(result, format);
  } catch (error) {
    console.error("[migration] export failed:", redactMigrationText(error instanceof Error ? error.message : String(error)));
    return Response.json(migrationErrorResponse(error), { status: 500 });
  }
}

export async function GET(req: Request) {
  return handle(req, requestFromSearchParams(new URL(req.url).searchParams));
}

export async function POST(req: Request) {
  const format = formatFrom(req);
  if (!format) return Response.json({ error: "format must be json or markdown" }, { status: 400 });
  const body = await readJsonBody(req);
  if (!body.ok) return Response.json({ error: body.error }, { status: 400 });
  const parsed = parseMigrationRequest(body.body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  return handle(req, parsed.request);
}

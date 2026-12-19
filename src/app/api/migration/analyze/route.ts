import { NextResponse } from "next/server";
import { analyzeMigration } from "@/lib/migration/engine";
import { parseMigrationRequest, readJsonBody, requestFromSearchParams, migrationErrorResponse } from "@/lib/migration/http";
import { guardMigrationAnalysis } from "@/lib/migration/guard";
import { redactMigrationText } from "@/lib/migration/intelligence";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const userId = await requireWorkspaceUserId();
    enterWorkspace(userId);
    const denied = guardMigrationAnalysis(userId);
    if (denied) return denied;
    const url = new URL(req.url);
    const result = await analyzeMigration(requestFromSearchParams(url.searchParams));
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[migration] analyze GET failed:", redactMigrationText(error instanceof Error ? error.message : String(error)));
    return NextResponse.json(migrationErrorResponse(error), { status: 500 });
  }
}

export async function POST(req: Request) {
  const body = await readJsonBody(req);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: 400 });
  const parsed = parseMigrationRequest(body.body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const userId = await requireWorkspaceUserId();
    enterWorkspace(userId);
    const denied = guardMigrationAnalysis(userId);
    if (denied) return denied;
    const result = await analyzeMigration(parsed.request);
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[migration] analyze POST failed:", redactMigrationText(error instanceof Error ? error.message : String(error)));
    return NextResponse.json(migrationErrorResponse(error), { status: 500 });
  }
}

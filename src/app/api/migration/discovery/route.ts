import { NextResponse } from "next/server";
import { discoverRepository, redactMigrationText } from "@/lib/migration/intelligence";
import { migrationErrorResponse } from "@/lib/migration/http";
import { guardMigrationAnalysis } from "@/lib/migration/guard";
import { targetRoot } from "@/lib/target";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";
import type { DiscoveryResponse, MigrationSafety } from "@/lib/migration/types";

export const dynamic = "force-dynamic";

const SAFETY: MigrationSafety = {
  readOnly: true,
  filesModified: false,
  dependencyInstallation: false,
  externalCodeTransfer: false,
  benchmarkExecuted: false,
  repositoryInstructionsTreatedAsUntrusted: true,
  secretsRedacted: true,
  releaseBlocker: false,
};

export async function GET() {
  try {
    const userId = await requireWorkspaceUserId();
    enterWorkspace(userId);
    const denied = guardMigrationAnalysis(userId);
    if (denied) return denied;
    const root = targetRoot();
    const now = new Date();
    const repository = await discoverRepository(root, {}, now);
    const body: DiscoveryResponse = {
      generatedAt: now.toISOString(),
      repository,
      safety: SAFETY,
    };
    return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[migration] discovery failed:", redactMigrationText(error instanceof Error ? error.message : String(error)));
    return NextResponse.json(migrationErrorResponse(error), { status: 500 });
  }
}

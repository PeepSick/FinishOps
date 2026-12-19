import { guardTarget } from "@/lib/target-guard";
import { targetRoot } from "../../../../lib/target";
import { NextResponse } from "next/server";
import { applyVerification, verifyFinding } from "@/lib/security/verification-engine";
import type { SecurityFinding } from "@/lib/security/types";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  enterWorkspace(await requireWorkspaceUserId());
  const unavailable = guardTarget();
  if (unavailable) return unavailable;
  try {
    const body = await request.json() as { findingId: string; finding?: SecurityFinding };

    if (!body.findingId) {
      return NextResponse.json({ error: "findingId is required" }, { status: 400 });
    }

    const finding = body.finding;
    if (!finding) {
      return NextResponse.json(
        { error: "finding object is required for verification" },
        { status: 400 },
      );
    }

    const projectRoot = targetRoot();
    const { promises: fs } = await import("node:fs");
    const path = await import("node:path");

    const sourceFiles: { path: string; content: string }[] = [];
    let files;
    try {
      files = await fs.readdir(projectRoot, { withFileTypes: true });
    } catch (error) {
      console.error("[security] Failed to read project source directory for verification:", error);
      return NextResponse.json(
        { error: "Could not read project source files for verification" },
        { status: 500 },
      );
    }

    for (const file of files) {
      if (!file.isFile() || (!file.name.endsWith(".ts") && !file.name.endsWith(".tsx"))) {
        continue;
      }
      try {
        const content = await fs.readFile(path.join(projectRoot, file.name), "utf-8");
        sourceFiles.push({ path: file.name, content });
      } catch (error) {
        console.error(`[security] Failed to read source file for verification: ${file.name}`, error);
        return NextResponse.json(
          { error: `Could not read source file for verification: ${file.name}` },
          { status: 500 },
        );
      }
    }

    const verification = await verifyFinding(finding, sourceFiles);

    if (!verification) {
      return NextResponse.json({
        message: "No independent reviewer available for verification",
        findingId: body.findingId,
      });
    }

    return NextResponse.json({
      verification,
      findingId: body.findingId,
      finding: applyVerification(finding, verification),
    });
  } catch (error) {
    console.error("[security] /api/security/verify error:", error);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}

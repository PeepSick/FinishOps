import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { classifyFindings } from "@/lib/security/verification-engine";
import { computeSecurityReadiness } from "@/lib/security/readiness-score";
import { loadProjectFindings } from "@/lib/security/store";
import { ensureProject } from "@/lib/ensure";
import { isTargetConnected } from "@/lib/target";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  enterWorkspace(await requireWorkspaceUserId());
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const severity = searchParams.get("severity");

  // No project connected yet → no findings to report, not a mock list.
  if (!isTargetConnected()) {
    const readiness = computeSecurityReadiness([]);
    return NextResponse.json({
      findings: [],
      summary: {
        total: 0,
        confirmed: 0,
        likely: 0,
        uncertain: 0,
        falsePositives: 0,
        unique: 0,
        consensus: 0,
      },
      readiness,
    });
  }

  const unavailable = guardTarget();
  if (unavailable) return unavailable;
  const project = await ensureProject();
  // Real, persisted findings from every security_review job that has run
  // for this project (src/lib/jobs/handlers-security.ts writes these rows).
  let findings = await loadProjectFindings(project.id);

  if (status) {
    findings = findings.filter((f) => f.status === status);
  }
  if (severity) {
    findings = findings.filter((f) => f.severity === severity);
  }

  const classified = classifyFindings(findings);
  const readiness = computeSecurityReadiness(findings);

  return NextResponse.json({
    findings,
    summary: {
      total: findings.length,
      confirmed: classified.confirmed.length,
      likely: classified.likely.length,
      uncertain: classified.uncertain.length,
      falsePositives: classified.falsePositives.length,
      unique: classified.unique.length,
      consensus: classified.consensus.length,
    },
    readiness,
  });
}

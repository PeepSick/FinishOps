import { registerHandler } from "./handlers";
import { invalidateStateCache } from "@/app/api/state/route";
import { scanRepository } from "@/lib/scanner";
import { ensureProject, reconcileTasks, syncFindings } from "@/lib/ensure";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { JobLog, ScanJobOutput } from "./types";
import {
  callVerificationEngine,
  isVerificationEngineConfigured,
  loadVerificationClientConfig,
  VerificationEngineError,
} from "@/lib/verification-client";
import { recordVerificationFailure, recordVerificationSuccess } from "@/lib/verification-store";

registerHandler("scan", {
  async run(jobId, _input, log) {
    // The root from the request is ignored: the scan always runs on the session
    // owner's connected target, not an arbitrary directory on the server.
    await log({ ts: new Date().toISOString(), level: "info", msg: "Repository scan starting…" });
    const scan = await scanRepository();
    await log({ ts: new Date().toISOString(), level: "info", msg: `${scan.fileCount} files scanned, ${scan.findings.length} findings` });

    const project = await ensureProject();
    await syncFindings(project.id, scan.findings);
    await reconcileTasks(project.id, scan.findings);
    await db.update(projects).set({ auditedAt: new Date() }).where(eq(projects.id, project.id));

    // Verification Engine integration (PRD §0) — called only when configured
    // (VERIFICATION_ENGINE_URL + VERIFICATION_ENGINE_TOKEN). The actual HTTP
    // call happens here, on the real audit job path (POST /api/audit ->
    // "scan" job -> this handler) — not a separate, out-of-scope path.
    if (isVerificationEngineConfigured()) {
      const config = loadVerificationClientConfig()!;
      await log({ ts: new Date().toISOString(), level: "info", msg: `Calling Verification Engine: ${config.url}/v1/verify` });
      try {
        const veResponse = await callVerificationEngine(config, {
          repoPath: scan.root,
          missionId: `finishops-audit-${project.id}-${jobId}`,
          requirementId: "full-repo-verification",
        });
        await recordVerificationSuccess({
          projectId: project.id,
          repoPath: veResponse.repoPath,
          scannedFileCount: veResponse.scannedFileCount,
          contractVersion: veResponse.contractVersion,
          findings: veResponse.findings,
          result: veResponse.verificationResult,
        });
        await log({
          ts: new Date().toISOString(),
          level: veResponse.verificationResult.status === "passed" ? "ok" : "warn",
          msg: `Verification Engine: status=${veResponse.verificationResult.status}, evidence=${veResponse.verificationResult.evidence?.length ?? 0}`,
        });
      } catch (err) {
        const message = err instanceof VerificationEngineError ? err.message : `Verification Engine error: ${(err as Error).message}`;
        await recordVerificationFailure({
          projectId: project.id,
          repoPath: scan.root,
          missionId: `finishops-audit-${project.id}-${jobId}`,
          requirementId: "full-repo-verification",
          error: message,
        });
        // Never silently ignored: the job itself does not fail (the audit is still
        // useful), but it is logged and written to verification_runs with an error
        // note — the DoD "verification" item sees this as done=false + note
        // (computeDod, src/lib/ops.ts).
        await log({ ts: new Date().toISOString(), level: "fail", msg: `Verification Engine failed: ${message}` });
      }
    }

    // In-process invalidation for single-process runs. The production worker
    // is a separate process, so /api/state also reconciles its cache against
    // the project row's id + auditedAt and rebuilds after the worker commits.
    invalidateStateCache();
    const output: ScanJobOutput = {
      fileCount: scan.fileCount,
      findingCount: scan.findings.length,
      summary: scan.findings.map((f) => ({
        key: f.key,
        label: f.label,
        completeness: f.completeness,
      })),
    };

    return output;
  },
});

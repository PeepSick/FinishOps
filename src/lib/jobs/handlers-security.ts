import { registerHandler } from "./handlers";
import { runSecurityReview } from "@/lib/security/index";
import { persistSecurityReview } from "@/lib/security/store";
import { ensureProject } from "@/lib/ensure";
import { targetRoot } from "@/lib/target";
import type { JobLog } from "./types";

registerHandler("security_review", {
  async run(jobId, input, log) {
    const mode = (input as { mode?: string }).mode ?? "standard";
    const reviewers = (input as { reviewers?: string[] }).reviewers ?? [];

    const project = await ensureProject();

    await log({ ts: new Date().toISOString(), level: "info", msg: `Security review starting (mode=${mode})…` });

    // Scan the connected project, not the FinishOps server's own source tree.
    const result = await runSecurityReview(
      { mode: mode as "quick" | "standard" | "deep", reviewers },
      targetRoot(),
    );

    await log({ ts: new Date().toISOString(), level: "info", msg: `Review completed: ${result.findings.length} findings, score=${result.review.overallScore}` });

    await persistSecurityReview(project.id, result);

    return {
      reviewId: result.review.id,
      overallScore: result.review.overallScore,
      findingCount: result.review.findingCount,
      criticalCount: result.review.criticalCount,
      highCount: result.review.highCount,
      mediumCount: result.review.mediumCount,
      lowCount: result.review.lowCount,
      reviewers: result.review.reviewers,
    };
  },
});

import { guardTarget } from "@/lib/target-guard";
import { targetRoot, isTargetConnected } from "../../../../lib/target";
import { NextResponse } from "next/server";
import { runSecurityReview, runSecurityReviewWithFiles } from "@/lib/security/index";
import { persistSecurityReview } from "@/lib/security/store";
import { ensureProject } from "@/lib/ensure";
import { proGate } from "@/lib/license";
import { getReviewers } from "@/lib/reviewers/registry";
import type { SecurityReviewRequest } from "@/lib/security/types";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Tier gate (P0-1): only the `local` reviewer (Ollama — the user's own
// machine, zero FinishOps cost) is free. `cli`/`api` reviewers
// (Claude/Codex/Gemini/OpenRouter/OpenAI) are Pro.
//
// Empty `reviewers` list = "everything available" (runSecurityReview's
// default) → requires pro if any non-local reviewer is actually available;
// on a machine with only Ollama, a free user still runs for free.
// ---------------------------------------------------------------------------
async function reviewRequiresPro(requested: string[]): Promise<boolean> {
  const regs = getReviewers().filter(
    (r) => r.status !== "disabled" && (requested.length === 0 || requested.includes(r.reviewer.name)),
  );
  const nonLocal = regs.filter((r) => r.reviewer.category !== "local");
  if (nonLocal.length === 0) return false;
  // A non-local reviewer was explicitly requested (e.g. "claude") → pro;
  // isAvailable is not checked (the CLI check could throw → gate returned 500;
  // caught in production). Empty list = "everything available": pro if any
  // non-local reviewer is available; an isAvailable error marks that reviewer
  // UNAVAILABLE (not fail-open — runSecurityReview already skips unavailable ones).
  if (requested.length > 0) return true;
  const availability = await Promise.all(
    nonLocal.map(async (r) => {
      try {
        return await r.reviewer.isAvailable();
      } catch {
        return false;
      }
    }),
  );
  return availability.some(Boolean);
}

function response(result: Awaited<ReturnType<typeof runSecurityReview>>) {
  return NextResponse.json({
    review: result.review,
    findings: result.findings,
    normalized: result.normalized,
    reviewerResults: result.reviewerResults.map((r) => ({
      reviewer: r.reviewer,
      findingCount: r.findings.length,
      reviewTime: r.reviewTime,
      error: r.error,
      provenance: r.provenance,
    })),
  });
}

export async function POST(request: Request) {
  // Per-user target: context is set inside the handler (see audit/route.ts).
  enterWorkspace(await requireWorkspaceUserId());
  try {
    const body = (await request.json()) as Partial<SecurityReviewRequest> & {
      _benchmarkFiles?: { path: string; content: string }[];
    };

    const req: SecurityReviewRequest = {
      mode: body.mode || "standard",
      reviewers: body.reviewers || [],
      categories: body.categories,
    };

    // Tier gate (P0-1/P0-2) — cloud AI reviewer is Pro; Ollama (local) is free.
    // The benchmark path has the same API cost, so the gate comes before it.
    // User plan (session) > self-host license — see proGate/userTier.
    if (await reviewRequiresPro(req.reviewers)) {
      const gate = await proGate(
        "Cloud AI security review (Claude/Codex/Gemini/OpenRouter/OpenAI) — only Ollama (local) is free",
      );
      if (gate) return gate;
    }

    // Benchmark runs are self-contained (the caller supplies the files) and are
    // not part of the release evidence, so they are never persisted.
    if (body._benchmarkFiles) {
      return response(await runSecurityReviewWithFiles(req, body._benchmarkFiles));
    }

    // Without a connected project targetRoot() would silently fall back to the
    // FinishOps server's own source tree — the review would then be about the
    // wrong repository and still feed the DoD gate.
    if (!isTargetConnected()) {
      return NextResponse.json(
        { error: "No project connected. Connect a repository in Project Source before running a security review." },
        { status: 400 },
      );
    }

    const unavailable = guardTarget();
    if (unavailable) return unavailable;
    const result = await runSecurityReview(req, targetRoot());

    // Persist so /api/security/findings and the DoD "security-review" gate see it.
    const project = await ensureProject();
    await persistSecurityReview(project.id, result);

    return response(result);
  } catch (error) {
    console.error("[security] /api/security/review error:", error);
    const detail = error instanceof Error ? error.message : "Security review failed";
    const unavailable = /No reviewers available/i.test(detail);
    return NextResponse.json(
      {
        error: unavailable
          ? "No reviewers available: configure OLLAMA_MODEL for the local Ollama reviewer or register a reviewer."
          : "Security review failed",
        detail,
      },
      { status: unavailable ? 503 : 500 },
    );
  }
}

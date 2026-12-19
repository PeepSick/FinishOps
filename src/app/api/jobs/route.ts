import { consume, JOB_CREATE_LIMIT, jobCreateKey, rateLimitedResponse } from "@/lib/rate-limit";
import { guardTarget } from "@/lib/target-guard";
import { NextResponse } from "next/server";
import { createJob, listJobs } from "@/lib/jobs/store";
import { requireWorkspaceUserId } from "@/lib/workspace-context";
import { enterWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

type CreateBody = {
  type?: string;
  input?: Record<string, unknown>;
};

export async function GET() {
  // Per-user isolation: only the user's own jobs are listed.
  const userId = await requireWorkspaceUserId();
  enterWorkspace(userId);
  const jobs = await listJobs(50, userId);
  return NextResponse.json({ jobs });
}

export async function POST(req: Request) {
  const userId = await requireWorkspaceUserId();
  enterWorkspace(userId);
  const rate = consume(jobCreateKey(userId), JOB_CREATE_LIMIT);
  if (!rate.allowed) return rateLimitedResponse(rate.retryAfterSeconds);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    /* optional body */
  }
  if (raw !== undefined && (raw === null || typeof raw !== "object" || Array.isArray(raw))) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const body = (raw ?? {}) as CreateBody;

  const type = body.type;
  if (!type || typeof type !== "string") {
    return NextResponse.json({ error: "type is required" }, { status: 400 });
  }

  if (!["scan", "security_review", "benchmark"].includes(type)) {
    return NextResponse.json({ error: `Unknown job type: ${type}` }, { status: 400 });
  }

  // Input allowlist: scan/benchmark takes no client parameters (root/script
  // injection blocks reading/executing server files). security_review
  // accepts only known fields.
  let input: Record<string, unknown> = {};
  if (type === "security_review") {
    const rawInput =
      body.input && typeof body.input === "object" && !Array.isArray(body.input)
        ? body.input
        : {};
    const mode = rawInput.mode;
    if (mode !== undefined && !["quick", "standard", "deep"].includes(String(mode))) {
      return NextResponse.json({ error: "Invalid review mode" }, { status: 400 });
    }
    const rawReviewers = rawInput.reviewers;
    if (rawReviewers !== undefined && !Array.isArray(rawReviewers)) {
      return NextResponse.json({ error: "Invalid reviewers" }, { status: 400 });
    }
    input = {
      mode: mode === undefined ? "standard" : String(mode),
      reviewers: Array.isArray(rawReviewers)
        ? rawReviewers.filter((r): r is string => typeof r === "string").slice(0, 20)
        : [],
    };
  }

  // benchmark runs a fixed script; the others read the connected project.
  if (type !== "benchmark") {
    const unavailable = guardTarget();
    if (unavailable) return unavailable;
  }
  const id = await createJob(type, input, userId);
  return NextResponse.json({ id, status: "pending" }, { status: 202 });
}

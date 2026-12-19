import { NextResponse } from "next/server";
import { listReviewerStatus } from "@/lib/reviewers/registry";

export const dynamic = "force-dynamic";

export async function GET() {
  const reviewers = listReviewerStatus();

  return NextResponse.json({
    reviewers,
    message: "Security review system ready",
  });
}

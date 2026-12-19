import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { effectivePlanFromPlan } from "@/lib/license";
import { billingConfig, isCheckoutConfigured } from "@/lib/billing";

// ============================================================================
// GET /api/billing/status — the user's billing status (from the DB, NO call
// to Stripe; the UI gets a fast response on every load).
//
// 200 { plan, planExpiresAt, configured, hasCustomer, subscriptionStatus }
// 401 no session
//
// `plan` is the effective plan: expired pro/team also show as free here
// (gates make the same decision via `userTier`).
// ============================================================================

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Session required" }, { status: 401 });
  }

  let row:
    | {
        plan: string;
        planExpiresAt: Date | null;
        stripeCustomerId: string | null;
        subscriptionStatus: string | null;
      }
    | undefined;
  try {
    [row] = await db
      .select({
        plan: users.plan,
        planExpiresAt: users.planExpiresAt,
        stripeCustomerId: users.stripeCustomerId,
        subscriptionStatus: users.subscriptionStatus,
      })
      .from(users)
      .where(eq(users.id, session.id))
      .limit(1);
  } catch (err) {
    console.error(
      "[billing] could not read status:",
      err instanceof Error ? err.message : "unknown error",
    );
    return NextResponse.json(
      { code: "DB_ERROR", error: "Could not read billing status. Please try again." },
      { status: 500 },
    );
  }

  if (!row) {
    return NextResponse.json({ error: "Session required" }, { status: 401 });
  }

  return NextResponse.json({
    plan: effectivePlanFromPlan(row.plan, row.planExpiresAt),
    planExpiresAt: row.planExpiresAt ? row.planExpiresAt.toISOString() : null,
    configured: isCheckoutConfigured(billingConfig()),
    hasCustomer: Boolean(row.stripeCustomerId),
    subscriptionStatus: row.subscriptionStatus,
  });
}

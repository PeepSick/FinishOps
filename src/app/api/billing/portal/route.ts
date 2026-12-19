import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import {
  appBaseUrl,
  billingConfig,
  billingNotConfigured,
  billingProviderError,
  getStripeClient,
  isPortalConfigured,
  missingBillingEnv,
} from "@/lib/billing";

// ============================================================================
// POST /api/billing/portal — Stripe Billing Portal oturumu
//
// Card/subscription management happens in Stripe's own interface.
// 200 { url } · 401 no session · 409 no Stripe customer · 503 no key
// ============================================================================

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Session required" }, { status: 401 });
  }

  const cfg = billingConfig();
  if (!isPortalConfigured(cfg)) {
    console.warn("[billing] portal is not configured, missing:", missingBillingEnv(cfg).join(", "));
    return billingNotConfigured();
  }

  let row: { stripeCustomerId: string | null } | undefined;
  try {
    [row] = await db
      .select({ stripeCustomerId: users.stripeCustomerId })
      .from(users)
      .where(eq(users.id, session.id))
      .limit(1);
  } catch (err) {
    console.error(
      "[billing] could not read portal user:",
      err instanceof Error ? err.message : "unknown error",
    );
    return NextResponse.json(
      { code: "DB_ERROR", error: "Could not read account information. Please try again." },
      { status: 500 },
    );
  }

  if (!row) {
    return NextResponse.json({ error: "Session required" }, { status: 401 });
  }

  if (!row.stripeCustomerId) {
    return NextResponse.json(
      {
        code: "NO_STRIPE_CUSTOMER",
        error: "There is no Stripe customer for this account. Choose a plan and complete a payment first.",
      },
      { status: 409 },
    );
  }

  try {
    const portal = await getStripeClient(cfg).billingPortal.sessions.create({
      customer: row.stripeCustomerId,
      return_url: `${appBaseUrl(req, cfg)}/?billing=portal`,
    });
    return NextResponse.json({ url: portal.url });
  } catch (err) {
    console.error(
      "[billing] could not create portal session:",
      err instanceof Error ? err.message : "unknown error",
    );
    return billingProviderError();
  }
}

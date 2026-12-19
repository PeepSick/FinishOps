import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import {
  appBaseUrl,
  billingConfig,
  billingNotConfigured,
  billingProviderError,
  getStripeClient,
  isCheckoutConfigured,
  isPlanOnSale,
  missingBillingEnv,
  priceIdForPlan,
  type BillingPlan,
} from "@/lib/billing";

// ============================================================================
// POST /api/billing/checkout — Stripe Checkout session (subscription)
//
// Body: { "plan": "pro" | "team" }
// Response: 200 { url } · 400 invalid input · 401 no session · 503 no key
//
// The user pays on Stripe and the webhook writes the plan. The plan does NOT change here.
// ============================================================================

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLANS = new Set<BillingPlan>(["pro", "team"]);
export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Session required" }, { status: 401 });
  }

  let body: { plan?: unknown };
  try {
    body = (await req.json()) as { plan?: unknown };
  } catch {
    return NextResponse.json(
      { code: "INVALID_BODY", error: "Invalid request: body must be JSON." },
      { status: 400 },
    );
  }

  const plan = typeof body.plan === "string" ? body.plan.trim().toLowerCase() : "";
  if (!PLANS.has(plan as BillingPlan)) {
    return NextResponse.json(
      { code: "INVALID_PLAN", error: "Invalid plan. Currently only 'pro' can be purchased." },
      { status: 400 },
    );
  }

  // Team/Enterprise are not sold: checkout stays closed even if the price is defined in env.
  if (!isPlanOnSale(plan)) {
    return NextResponse.json(
      {
        code: "PLAN_NOT_AVAILABLE",
        error: "This plan is not for sale. Currently only the Pro subscription is offered; contact us for enterprise plans.",
      },
      { status: 400 },
    );
  }

  const cfg = billingConfig();
  if (!isCheckoutConfigured(cfg)) {
    console.warn("[billing] checkout is not configured, missing:", missingBillingEnv(cfg).join(", "));
    return billingNotConfigured();
  }

  let row: { email: string | null; stripeCustomerId: string | null } | undefined;
  try {
    [row] = await db
      .select({ email: users.email, stripeCustomerId: users.stripeCustomerId })
      .from(users)
      .where(eq(users.id, session.id))
      .limit(1);
  } catch (err) {
    console.error(
      "[billing] could not read checkout user:",
      err instanceof Error ? err.message : "unknown error",
    );
    return NextResponse.json(
      { code: "DB_ERROR", error: "Could not read account information. Please try again." },
      { status: 500 },
    );
  }

  if (!row) {
    // Session exists but the user was deleted: a new session is required.
    return NextResponse.json({ error: "Session required" }, { status: 401 });
  }

  const price = priceIdForPlan(plan as BillingPlan, cfg);
  if (!price) {
    // isCheckoutConfigured guarantees this; still fail-closed.
    return billingNotConfigured();
  }

  const base = appBaseUrl(req, cfg);
  const userId = String(session.id);

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    client_reference_id: userId,
    metadata: { userId, plan },
    subscription_data: { metadata: { userId, plan } },
    success_url: `${base}/?billing=success`,
    cancel_url: `${base}/?billing=cancel`,
  };

  // Link to the existing customer; otherwise prefill the email.
  if (row.stripeCustomerId) {
    params.customer = row.stripeCustomerId;
  } else if (row.email) {
    params.customer_email = row.email;
  }

  try {
    const checkout = await getStripeClient(cfg).checkout.sessions.create(params);
    if (!checkout.url) {
      console.error("[billing] checkout session returned without a URL");
      return billingProviderError();
    }
    return NextResponse.json({ url: checkout.url });
  } catch (err) {
    console.error(
      "[billing] could not create checkout session:",
      err instanceof Error ? err.message : "unknown error",
    );
    return billingProviderError();
  }
}

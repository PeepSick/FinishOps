import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  billingConfig,
  billingNotConfigured,
  customerIdOf,
  getStripeClient,
  isWebhookConfigured,
  missingBillingEnv,
  parseUserId,
  planForSubscription,
  resolvePlanChange,
  subscriptionPeriodEnd,
} from "@/lib/billing";

// ============================================================================
// POST /api/billing/webhook — Stripe events (PUBLIC)
//
// Security: signature is verified over the RAW body with STRIPE_WEBHOOK_SECRET
// (req.text()). Invalid signature → 400, not processed.
//
// Handled events:
//   checkout.session.completed
//   customer.subscription.created / .updated / .deleted
//
// Idempotency: there is no separate "processed events" table; each event writes
// the user's plan fields with ABSOLUTE values. Replaying the same event gives
// the same result (convergent idempotency). DB error returns 500 → Stripe retries.
// ============================================================================

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface BillingUserRow {
  id: number;
  plan: string;
  stripeCustomerId: string | null;
}

async function findUser(
  userId: number | null,
  customerId: string | null,
): Promise<BillingUserRow | null> {
  if (userId !== null) {
    const [byId] = await db
      .select({ id: users.id, plan: users.plan, stripeCustomerId: users.stripeCustomerId })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (byId) return byId;
  }

  if (customerId) {
    const [byCustomer] = await db
      .select({ id: users.id, plan: users.plan, stripeCustomerId: users.stripeCustomerId })
      .from(users)
      .where(eq(users.stripeCustomerId, customerId))
      .limit(1);
    if (byCustomer) return byCustomer;
  }

  return null;
}

/**
 * Applies the subscription object to the user.
 * Mapping: subscription metadata.userId → checkout hint → stripeCustomerId.
 */
async function applySubscription(
  sub: Stripe.Subscription,
  opts: { hintUserId?: number | null; hintCustomerId?: string | null; ended?: boolean } = {},
): Promise<void> {
  const customerId = customerIdOf(sub.customer) ?? opts.hintCustomerId ?? null;
  const userIdInMetadata =
    parseUserId(sub.metadata?.userId) ?? opts.hintUserId ?? null;

  const user = await findUser(userIdInMetadata, customerId);
  if (!user) {
    console.warn(
      `[billing] user not found for subscription ${sub.id} (customer=${customerId ?? "none"})`,
    );
    return;
  }

  const change = opts.ended
    ? { plan: "free" as const, planExpiresAt: null }
    : resolvePlanChange({
        status: sub.status,
        pricePlan: planForSubscription(sub),
        currentPlan: user.plan,
        periodEnd: subscriptionPeriodEnd(sub),
      });

  await db
    .update(users)
    .set({
      plan: change.plan,
      planExpiresAt: change.planExpiresAt,
      subscriptionStatus: sub.status,
      stripeSubscriptionId: opts.ended ? null : sub.id,
      ...(customerId ? { stripeCustomerId: customerId } : {}),
    })
    .where(eq(users.id, user.id));
}

/**
 * Checkout completed: refresh the subscription from Stripe.
 * (The subscription object in the checkout session is usually an unexpanded id;
 * a retrieve is needed for price/period information.)
 */
async function handleCheckoutCompleted(session: Stripe.Checkout.Session): Promise<void> {
  if (session.mode !== "subscription") return;

  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : (session.subscription?.id ?? null);
  if (!subscriptionId) return;

  const hintUserId = parseUserId(session.metadata?.userId ?? session.client_reference_id);
  const hintCustomerId = customerIdOf(session.customer);

  const sub = await getStripeClient().subscriptions.retrieve(subscriptionId);
  await applySubscription(sub, { hintUserId, hintCustomerId });
}

export async function POST(req: Request) {
  const cfg = billingConfig();
  if (!isWebhookConfigured(cfg)) {
    console.warn("[billing] webhook is not configured, missing:", missingBillingEnv(cfg).join(", "));
    return billingNotConfigured();
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { code: "MISSING_SIGNATURE", error: "Missing Stripe signature." },
      { status: 400 },
    );
  }

  // Raw body is required: a JSON-converted body breaks the signature.
  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = getStripeClient(cfg).webhooks.constructEvent(
      rawBody,
      signature,
      cfg.webhookSecret as string,
    );
  } catch {
    return NextResponse.json(
      { code: "INVALID_SIGNATURE", error: "Webhook signature could not be verified." },
      { status: 400 },
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
        await applySubscription(event.data.object as Stripe.Subscription);
        break;
      case "customer.subscription.deleted":
        await applySubscription(event.data.object as Stripe.Subscription, { ended: true });
        break;
      default:
        // Event we do not handle: still return 200 so Stripe does not retry.
        break;
    }
  } catch (err) {
    console.error(
      `[billing] webhook ${event.id} (${event.type}) failed to process:`,
      err instanceof Error ? err.message : "unknown error",
    );
    // 500 → Stripe retries with exponential backoff.
    return NextResponse.json({ received: false }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

import Stripe from "stripe";

// ============================================================================
// FinishOps — Stripe subscription layer (P0-3)
//
// Single responsibility: env configuration, Stripe client, price → plan mapping
// and plan decision from subscription status. NO DB access here (endpoints do it);
// thus the module stays testable and side-effect free.
//
// Nothing blows up when keys are missing: endpoints return 503 BILLING_NOT_CONFIGURED,
// and the same code runs once keys are added to env.
// ============================================================================

export type BillingPlan = "pro" | "team";
export type EffectivePlan = "free" | BillingPlan;

export interface BillingConfig {
  secretKey: string | null;
  webhookSecret: string | null;
  prices: Record<BillingPlan, string | null>;
  appUrl: string | null;
}

function env(name: string): string | null {
  const v = process.env[name]?.trim();
  return v ? v : null;
}

/** Env is read on every call — keys can be added at runtime. */
export function billingConfig(): BillingConfig {
  return {
    secretKey: env("STRIPE_SECRET_KEY"),
    webhookSecret: env("STRIPE_WEBHOOK_SECRET"),
    prices: {
      pro: env("STRIPE_PRICE_PRO_MONTHLY"),
      team: env("STRIPE_PRICE_TEAM_MONTHLY"),
    },
    appUrl: env("APP_URL"),
  };
}

/**
 * Checkout requires full configuration: secret key + Pro price ID.
 * Team/Enterprise are NOT for sale: the only paid plan is Pro $15/month. Even if a
 * Team price exists in env, checkout stays closed (see isPlanOnSale).
 * (Portal needs only the secret key; the customer ID comes from the DB.)
 */
export function isCheckoutConfigured(cfg: BillingConfig = billingConfig()): boolean {
  return Boolean(cfg.secretKey && cfg.prices.pro);
}

/** Only these plans are sold self-serve. Team/Enterprise are not for sale. */
export const ON_SALE_PLANS: readonly BillingPlan[] = ["pro"] as const;

export function isPlanOnSale(plan: string): plan is BillingPlan {
  return (ON_SALE_PLANS as readonly string[]).includes(plan);
}

export function isPortalConfigured(cfg: BillingConfig = billingConfig()): boolean {
  return Boolean(cfg.secretKey);
}

/** Webhook signature requires secret key + signing secret. */
export function isWebhookConfigured(cfg: BillingConfig = billingConfig()): boolean {
  return Boolean(cfg.secretKey && cfg.webhookSecret);
}

/** Missing env names (for logs and diagnostics; contains no values). */
export function missingBillingEnv(cfg: BillingConfig = billingConfig()): string[] {
  const missing: string[] = [];
  if (!cfg.secretKey) missing.push("STRIPE_SECRET_KEY");
  if (!cfg.webhookSecret) missing.push("STRIPE_WEBHOOK_SECRET");
  if (!cfg.prices.pro) missing.push("STRIPE_PRICE_PRO_MONTHLY");
  return missing;
}

let cachedClient: Stripe | null = null;
let cachedKey: string | null = null;

/**
 * Single Stripe client (rebuilt if the key changes).
 * Without configuration, endpoints return 503 without calling this function.
 */
export function getStripeClient(cfg: BillingConfig = billingConfig()): Stripe {
  if (!cfg.secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  if (cachedClient && cachedKey === cfg.secretKey) return cachedClient;

  cachedClient = new Stripe(cfg.secretKey, {
    maxNetworkRetries: 2,
    timeout: 15_000,
    appInfo: { name: "finishops", version: "1.0.0" },
  });
  cachedKey = cfg.secretKey;
  return cachedClient;
}

export function priceIdForPlan(
  plan: BillingPlan,
  cfg: BillingConfig = billingConfig(),
): string | null {
  return cfg.prices[plan];
}

/** Plan from price ID: env mapping → price.metadata.plan → null. */
export function planForPrice(price: Stripe.Price | null | undefined, cfg: BillingConfig = billingConfig()): BillingPlan | null {
  if (!price) return null;
  if (price.id && price.id === cfg.prices.pro) return "pro";
  if (price.id && price.id === cfg.prices.team) return "team";
  const metaPlan = price.metadata?.plan?.trim().toLowerCase();
  if (metaPlan === "pro" || metaPlan === "team") return metaPlan;
  return null;
}

/** The subscription's plan (from the first item's price). */
export function planForSubscription(
  sub: Stripe.Subscription,
  cfg: BillingConfig = billingConfig(),
): BillingPlan | null {
  const item = sub.items?.data?.[0];
  return planForPrice(item?.price, cfg);
}

/**
 * Subscription period end. With Stripe API 2025+, `current_period_end` moved
 * to the subscription item; with multiple items, the latest date is used.
 */
export function subscriptionPeriodEnd(sub: Stripe.Subscription): Date | null {
  const ends = (sub.items?.data ?? [])
    .map((item) => item.current_period_end)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0);
  if (!ends.length) return null;
  return new Date(Math.max(...ends) * 1000);
}

/** Statuses considered active: access is granted. */
export function isEntitlingStatus(status: string): boolean {
  return status === "active" || status === "trialing";
}

/**
 * Plan decision from subscription status.
 *
 * Decision (docs/BILLING.md § status table):
 * - active / trialing  → plan is written, end = period end.
 * - past_due / paused  → access is preserved until period end while payment is
 *   retried; if the period has passed, free. (Instead of cutting access immediately
 *   on a card failure, respect Stripe's retry window.)
 * - canceled / unpaid / incomplete / incomplete_expired / other → free.
 *
 * If `pricePlan` is unknown (price not defined in env), the current pro/team plan
 * is preserved — a bad price ID should not silently downgrade an active subscriber.
 */
export function resolvePlanChange(input: {
  status: string;
  pricePlan: BillingPlan | null;
  currentPlan: string | null | undefined;
  periodEnd: Date | null;
  now?: Date;
}): { plan: EffectivePlan; planExpiresAt: Date | null } {
  const nowMs = (input.now ?? new Date()).getTime();
  const current: BillingPlan | null =
    input.currentPlan === "pro" || input.currentPlan === "team" ? input.currentPlan : null;
  const chosen = input.pricePlan ?? current;

  if (isEntitlingStatus(input.status)) {
    return chosen
      ? { plan: chosen, planExpiresAt: input.periodEnd }
      : { plan: "free", planExpiresAt: null };
  }

  if (input.status === "past_due" || input.status === "paused") {
    if (!chosen) return { plan: "free", planExpiresAt: null };
    if (input.periodEnd && input.periodEnd.getTime() > nowMs) {
      return { plan: chosen, planExpiresAt: input.periodEnd };
    }
    return { plan: "free", planExpiresAt: null };
  }

  return { plan: "free", planExpiresAt: null };
}

/** Request origin or APP_URL — for Stripe return URLs. */
export function appBaseUrl(req: Request, cfg: BillingConfig = billingConfig()): string {
  const configured = cfg.appUrl?.replace(/\/+$/, "");
  if (configured) return configured;
  try {
    return new URL(req.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

const NOT_CONFIGURED_MESSAGE =
  "Payment infrastructure is not configured yet. Please try again once Stripe keys are added.";

/** 503 — shared response for all payment endpoints when keys are missing. */
export function billingNotConfigured(): Response {
  return Response.json(
    { code: "BILLING_NOT_CONFIGURED", error: NOT_CONFIGURED_MESSAGE },
    { status: 503 },
  );
}

/** Stripe-side error (network, API, invalid price) — plain message for the user. */
export function billingProviderError(): Response {
  return Response.json(
    {
      code: "STRIPE_ERROR",
      error: "Could not reach the payment provider. Please try again in a few minutes.",
    },
    { status: 502 },
  );
}

/** `"12"` → 12; null if invalid/empty. */
export function parseUserId(value: string | null | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const id = Number(trimmed);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** The customer field in a Stripe object can be a string or an expanded object. */
export function customerIdOf(
  customer: string | Stripe.Customer | Stripe.DeletedCustomer | null | undefined,
): string | null {
  if (!customer) return null;
  if (typeof customer === "string") return customer;
  return "id" in customer && typeof customer.id === "string" ? customer.id : null;
}

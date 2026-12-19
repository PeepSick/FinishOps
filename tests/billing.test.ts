import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  billingConfig,
  isCheckoutConfigured,
  isPlanOnSale,
  isPortalConfigured,
  isWebhookConfigured,
  missingBillingEnv,
  parseUserId,
  planForPrice,
  resolvePlanChange,
  subscriptionPeriodEnd,
  type BillingConfig,
} from "../src/lib/billing";

// ============================================================================
// Billing rules: the only paid plan is Pro $15/month. Team/Enterprise are not for sale.
// This file prevents that decision from silently relaxing.
// ============================================================================

function cfg(overrides: Partial<BillingConfig> = {}): BillingConfig {
  return {
    secretKey: "sk_test_x",
    webhookSecret: "whsec_x",
    prices: { pro: "price_pro", team: null },
    appUrl: "https://finishops.app",
    ...overrides,
  };
}

const ORIGINAL_ENV = { ...process.env };

describe("billing config", () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("checkout needs only the secret key and the Pro price", () => {
    expect(isCheckoutConfigured(cfg())).toBe(true);
    expect(isCheckoutConfigured(cfg({ prices: { pro: "p", team: "t" } }))).toBe(true);
  });

  it("checkout is off without a Pro price, even if a Team price exists", () => {
    expect(isCheckoutConfigured(cfg({ prices: { pro: null, team: "t" } }))).toBe(false);
    expect(isCheckoutConfigured(cfg({ prices: { pro: null, team: null } }))).toBe(false);
  });

  it("checkout is off without the secret key", () => {
    expect(isCheckoutConfigured(cfg({ secretKey: null }))).toBe(false);
  });

  it("portal needs only the secret key", () => {
    expect(isPortalConfigured(cfg({ prices: { pro: null, team: null } }))).toBe(true);
    expect(isPortalConfigured(cfg({ secretKey: null }))).toBe(false);
  });

  it("webhook needs both the secret key and the signing secret", () => {
    expect(isWebhookConfigured(cfg())).toBe(true);
    expect(isWebhookConfigured(cfg({ webhookSecret: null }))).toBe(false);
  });

  it("reports only Pro-related env as missing", () => {
    const missing = missingBillingEnv(cfg({ secretKey: null, webhookSecret: null, prices: { pro: null, team: null } }));
    expect(missing).toEqual([
      "STRIPE_SECRET_KEY",
      "STRIPE_WEBHOOK_SECRET",
      "STRIPE_PRICE_PRO_MONTHLY",
    ]);
    expect(missing.join(" ")).not.toContain("TEAM");
  });

  it("reads keys from the environment at call time", () => {
    process.env.STRIPE_SECRET_KEY = "";
    process.env.STRIPE_PRICE_PRO_MONTHLY = "";
    expect(billingConfig().secretKey).toBeNull();
    expect(billingConfig().prices.pro).toBeNull();

    process.env.STRIPE_SECRET_KEY = "sk_live_x";
    process.env.STRIPE_PRICE_PRO_MONTHLY = "price_live_pro";
    expect(billingConfig().secretKey).toBe("sk_live_x");
    expect(billingConfig().prices.pro).toBe("price_live_pro");
  });
});

describe("plan on sale", () => {
  it("sells Pro only", () => {
    expect(isPlanOnSale("pro")).toBe(true);
    expect(isPlanOnSale("team")).toBe(false);
    expect(isPlanOnSale("enterprise")).toBe(false);
    expect(isPlanOnSale("")).toBe(false);
  });
});

describe("plan resolution", () => {
  it("maps the configured Pro price to pro", () => {
    expect(planForPrice({ id: "price_pro", metadata: {} } as never, cfg())).toBe("pro");
  });

  it("falls back to price metadata.plan", () => {
    expect(planForPrice({ id: "other", metadata: { plan: "pro" } } as never, cfg())).toBe("pro");
  });

  it("returns null for an unknown price with no metadata", () => {
    expect(planForPrice({ id: "other", metadata: {} } as never, cfg())).toBeNull();
    expect(planForPrice(null, cfg())).toBeNull();
  });

  it("grants access for active and trialing subscriptions", () => {
    const periodEnd = new Date(Date.now() + 86_400_000);
    for (const status of ["active", "trialing"]) {
      expect(resolvePlanChange({ status, pricePlan: "pro", currentPlan: "free", periodEnd })).toEqual({
        plan: "pro",
        planExpiresAt: periodEnd,
      });
    }
  });

  it("keeps access until period end while a payment is retried", () => {
    const periodEnd = new Date(Date.now() + 86_400_000);
    expect(
      resolvePlanChange({ status: "past_due", pricePlan: "pro", currentPlan: "pro", periodEnd }),
    ).toEqual({ plan: "pro", planExpiresAt: periodEnd });

    const expired = new Date(Date.now() - 86_400_000);
    expect(
      resolvePlanChange({ status: "past_due", pricePlan: "pro", currentPlan: "pro", periodEnd: expired }),
    ).toEqual({ plan: "free", planExpiresAt: null });
  });

  it("drops to free on cancellation and unpaid", () => {
    for (const status of ["canceled", "unpaid", "incomplete_expired"]) {
      expect(
        resolvePlanChange({
          status,
          pricePlan: "pro",
          currentPlan: "pro",
          periodEnd: new Date(Date.now() + 86_400_000),
        }),
      ).toEqual({ plan: "free", planExpiresAt: null });
    }
  });

  it("keeps the current paid plan when the price is unknown", () => {
    const periodEnd = new Date(Date.now() + 86_400_000);
    expect(
      resolvePlanChange({ status: "active", pricePlan: null, currentPlan: "pro", periodEnd }),
    ).toEqual({ plan: "pro", planExpiresAt: periodEnd });
  });
});

describe("subscription period end", () => {
  it("uses the latest period end across items", () => {
    const sub = {
      items: { data: [{ current_period_end: 1000 }, { current_period_end: 2000 }] },
    } as never;
    expect(subscriptionPeriodEnd(sub)?.getTime()).toBe(2_000_000);
  });

  it("returns null when no item carries a period end", () => {
    expect(subscriptionPeriodEnd({ items: { data: [] } } as never)).toBeNull();
    expect(subscriptionPeriodEnd({ items: { data: [{}] } } as never)).toBeNull();
  });
});

describe("parseUserId", () => {
  it("accepts positive integers as strings", () => {
    expect(parseUserId("12")).toBe(12);
    expect(parseUserId(" 7 ")).toBe(7);
  });

  it("rejects anything else", () => {
    for (const value of ["", "0", "-1", "1.5", "abc", "1e3", null, undefined]) {
      expect(parseUserId(value)).toBeNull();
    }
  });
});

describe("environment placeholders", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("does not treat an empty string as configured", () => {
    process.env.STRIPE_SECRET_KEY = "   ";
    expect(billingConfig().secretKey).toBeNull();
  });
});

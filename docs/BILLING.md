# FinishOps — Stripe Subscription Infrastructure (P0-3)

> Language: English

Server side ready: Checkout, Billing Portal, webhook and status endpoint.
**Without keys the site runs normally**; billing endpoints return `503 BILLING_NOT_CONFIGURED`.
Once keys are added to the environment, the same code activates.

## Flow

```mermaid
sequenceDiagram
    participant U as User
    participant API as FinishOps API
    participant S as Stripe
    participant W as /api/billing/webhook

    U->>API: POST /api/billing/checkout {plan}
    API->>S: Checkout Session (subscription)
    API-->>U: { url }
    U->>S: Card details + payment
    S->>W: checkout.session.completed
    W->>S: subscriptions.retrieve
    W->>W: users.plan = pro, plan_expires_at = period end
    S->>W: customer.subscription.updated (renewal/cancel/past_due)
    W->>W: update plan
    U->>API: GET /api/billing/status
    API-->>U: { plan, planExpiresAt, ... }
    U->>API: POST /api/billing/portal
    API->>S: Billing Portal session
    API-->>U: { url }
```

## Endpoints

| Endpoint | Method | Session | Success | Errors |
|---|---|---|---|---|
| `/api/billing/checkout` | POST | required | `200 { url }` | `400` invalid plan/body, `401`, `503 BILLING_NOT_CONFIGURED`, `502 STRIPE_ERROR` |
| `/api/billing/portal` | POST | required | `200 { url }` | `401`, `409 NO_STRIPE_CUSTOMER`, `503`, `502` |
| `/api/billing/webhook` | POST | **public** | `200 { received: true }` | `400` missing/invalid signature, `503` not configured, `500` processing error (Stripe retries) |
| `/api/billing/status` | GET | required | `200 { plan, planExpiresAt, configured, hasCustomer, subscriptionStatus }` | `401` |

Checkout body: `{ "plan": "pro" }`. The only commercial plan is Pro at $15/month.
The `plan` response is the **effective** plan: an expired pro account appears as `free` here.

Team/Enterprise are not sold: `{ "plan": "team" }` returns `400 PLAN_NOT_AVAILABLE`.
Even if a Team price is defined in env, checkout does not open; if a legacy Team
subscription arrives through the webhook, the plan continues to be written as `team`
(so existing customers are not harmed), but no new sales are made.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `STRIPE_SECRET_KEY` | yes | Stripe API (Checkout, Portal, reading subscriptions) |
| `STRIPE_WEBHOOK_SECRET` | yes | Webhook signature verification |
| `STRIPE_PRICE_PRO_MONTHLY` | yes (for checkout) | Pro monthly price ID (`price_...`) |
| `STRIPE_PRICE_TEAM_MONTHLY` | no | Not sold. Read only to recognize legacy Team subscriptions |
| `APP_URL` | no | Base for checkout return URLs; falls back to the request origin |

Example lines are empty in `.env.example`. Real keys are never written to the repo.

## Stripe dashboard setup

1. **Product/price:** Products → create one product "FinishOps Pro" with a $15/month subscription price; write the `price_...` ID to `STRIPE_PRICE_PRO_MONTHLY`. Do not create a Team/Enterprise price.
2. **Webhook:** Developers → Webhooks → Add endpoint.
   - URL: `https://finishops.app/api/billing/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`
   - Add the signing secret (`whsec_...`) as `STRIPE_WEBHOOK_SECRET`.
3. **Billing Portal:** Under Settings → Billing → Customer portal, allow plan cancellation/updates.
4. **Local testing:** use the `whsec_...` value printed by `stripe listen --forward-to localhost:3000/api/billing/webhook`.

## Data model

Fields added to the `users` table:

| Field | Type | Note |
|---|---|---|
| `stripe_customer_id` | `text` | Unique index; nullable |
| `stripe_subscription_id` | `text` | Cleared on cancellation |
| `subscription_status` | `text` | Stripe status (`active`, `past_due`, ...) |
| `plan_expires_at` | `timestamp` | Already existed; period end |
| `session_version` | `integer` | Session revocation; increments on password change (see `drizzle/0002_session_version.sql`) |

### Migration (manual, idempotent)

```sql
psql "$DATABASE_URL" -f drizzle/0001_stripe_billing.sql
psql "$DATABASE_URL" -f drizzle/0002_session_version.sql
```

PowerShell:

```powershell
Get-Content drizzle/0001_stripe_billing.sql | psql $env:DATABASE_URL
Get-Content drizzle/0002_session_version.sql | psql $env:DATABASE_URL
```

`drizzle-kit push` is not reliable in this project because of a journal issue; the SQL
file is repeatable through `ADD COLUMN IF NOT EXISTS` and `CREATE UNIQUE INDEX IF NOT EXISTS`.

## Subscription status → plan decision

| Stripe status | Plan | `plan_expires_at` | Reason |
|---|---|---|---|
| `active`, `trialing` | pro/team | Period end | Access granted |
| `past_due`, `paused` | pro/team (until period end) | Period end | A card failure does not cut access immediately; Stripe retries, and once the date passes `userTier` returns free |
| `canceled`, `unpaid`, `incomplete`, `incomplete_expired`, other | free | `null` | No access |

**Deliberate decision — `past_due`:** Stripe retries for a few days. Dropping the user
to free immediately in this window would lose a paying customer over a temporary card
issue. Therefore access is kept **until the period end**; once the date passes,
`userTier` returns free through the `plan_expires_at` check. If the webhook delivers a
`past_due` event after the period end, free is written directly.

If payment succeeds after `past_due`, Stripe sends `customer.subscription.updated`
(`active`) → the plan is opened again.

## Matching and idempotency

- Subscription → user: `subscription.metadata.userId` → checkout hint
  (`client_reference_id` / `metadata.userId`) → `stripe_customer_id`.
- Price → plan: `STRIPE_PRICE_PRO_MONTHLY` / `STRIPE_PRICE_TEAM_MONTHLY`, with
  `price.metadata.plan` as fallback. If the price is unknown, the existing pro/team plan
  is kept (a wrong env value must not silently downgrade an active subscriber).
- **Idempotent:** there is no separate "processed event" table. Each event writes the
  user's fields with absolute values; replaying the same event produces the same result.
  On a DB error `500` is returned and Stripe retries the event.
- If no user matches, `200` is returned and a warning is written to the server log
  (to avoid putting Stripe into an endless retry loop).

## Security

- Webhook signature is verified over the **raw body** (`req.text()` + `constructEvent`);
  the body is not converted to JSON first.
- Keys live server-side only; no Stripe key reaches the client.
- Error responses give the user a plain message; Stripe error details are written to the log only.
- The unique index on `stripe_customer_id` prevents one customer from being linked to two accounts.
- The webhook is public in the proxy; all other `/api/billing/*` endpoints require a session.

## Deliberately left open

- No annual price, coupons/discounts, taxes (Stripe Tax) or usage-based credits; plan scope
  is limited to the P0 target.
- **Team/Enterprise are not sold.** The only commercial plan is Pro at $15/month. Enterprise
  demand will open a separate price and contract; until then there is neither a card in the
  UI nor an open checkout.
- No seat/team management; one user per account.
- `invoice.payment_failed` is not handled separately; `past_due` comes from the subscription update.
- No processed-event log (event de-dupe table); absolute writes were considered sufficient.
- UI contract: messages for `?billing=success|cancel|portal` and plan cards calling
  `/api/billing/checkout` follow this document.

# License and Revenue Model Decision

> Language: English

> Decision date: 14 December 2026 · Status: IN EFFECT

## Summary

| Layer | License | Who pays |
|---|---|---|
| Core (audit, DoD, finish queue, local release, badge, CLI, Ollama review) | **MIT** | Nobody. Individuals and companies use it for free. |
| FinishOps Pro (cloud, hosted service, team features) | **Commercial service** | Businesses by subscription |
| Name and brand | **PeepSick Limited brand (™, unregistered)** | Nobody may use it without permission |

In one line: **code is open, the name is protected, money comes from the service.**

## Why MIT, why Pro

MIT cannot say "companies must not use this". Under MIT a company can take the code
and run it on its own server for free; a license cannot prevent that. Revenue therefore
comes not from code but from **work a company does not want to run itself**:

- hosted scans and scheduled jobs,
- cloud AI reviewers (API cost is ours),
- managed Verification Engine,
- team roles, audit trail, SSO, priority support.

These run on the commercial service; their code does not have to be in the public repository.

## Name protection (where MIT cannot help)

MIT **cannot prevent** a fork from changing the product name. The way to protect the
name is not copyright but **trademark**:

1. `TRADEMARK.md`: the "FinishOps" name, logo and visual identity are outside the MIT grant.
2. Fork rule: a new name + "based on FinishOps" attribution. MIT already requires keeping
   the copyright notice; `NOTICE` makes this visible.
3. Trademark registration: **postponed for now.** PeepSick Limited is a newly founded,
   early-stage venture; money goes to the product first. First-use evidence (dated
   screenshots, domain record and first public commit) is kept for a future filing.
   Until registration, ™ is used rather than ®.

## Repository layout (OSS / Pro separation)

- **`PeepSick/FinishOps` (this repository, MIT core):** audit engine, Definition of Done,
  finish queue, local release generator, Ship Doctor, Forgotten Work, badge, PDF report,
  USB+ Trust Layer, mock-detector, CLI, 10-language UI, local Ollama reviewer, generic
  Stripe integration and tier gates.
- **`PeepSick/FinishOpsPro` (private commercial service):** hosted and scheduled scans,
  cloud AI reviewer adapters (Claude, Codex, Gemini, OpenRouter, OpenAI-compatible),
  managed Verification Engine, license signing service/private keys, team features and
  priority support.

The OSS core contains **no** cloud reviewer implementations, no private signing key and
no license server. The tier gates that remain in the OSS core are acceptable because they
are inert/fail-closed without a commercial plan or a signed license:

- `src/lib/license.ts` grants Pro ONLY from a verified signed `FINISHOPS_LICENSE`
  (embedded **public** key, signature, `exp` required and re-checked, `iat` not in the
  future) or the server-verified database plan (Stripe webhook/return flow). On
  self-hosted installs the instance-wide signed license also applies to signed-in users
  (the higher of DB plan and license wins). The hosted/shared deployment must not set a
  license; there Pro comes only from a server-verified Stripe subscription.
  `FINISHOPS_TIER` is removed and `FINISHOPS_LICENSE_PUBKEY` env override is gone:
  environment variables never grant or raise a tier or replace the verification key.
- `POST /api/project/token` requires Pro for dashboard-managed private-repo token storage;
  `GET` status is free. Server `GITHUB_TOKEN`/`GITLAB_TOKEN` env tokens are NOT shared
  with signed-in users by default. They are passed only when the operator sets
  `FINISHOPS_SHARE_GIT_TOKEN=1`, the user's numeric ID is listed in
  `FINISHOPS_SHARE_GIT_TOKEN_USERS`, and the user is Pro; each user's own stored token
  remains the default per-user path.
- `POST /api/security/review` allows the local Ollama reviewer for free; non-local/cloud
  reviewers require Pro (the cloud adapters themselves are not shipped in OSS).
- `src/lib/billing.ts` and `/api/billing/*` are a generic MIT Stripe Checkout/Portal/webhook
  integration using environment variables and signatures; they are disabled when unset,
  contain no secrets or customer data, and only update the user's own plan/subscription fields.
- Optional Verification Engine and USB+ Trust Layer run locally or against an operator-run
  external service; no proprietary hosted engine is bundled.

## Checklist before public visibility

- [x] No provider API keys or private signing keys are tracked; `license-private.pem`, `.env`
      and runtime data are gitignored.
- [x] Cloud reviewer adapters and license-signing tooling are absent from the OSS repository.
- [x] README states "MIT core + Pro cloud" and documents the Pro token/cloud-reviewer gates.
- [x] Secret scan and sanitized docs/screenshots completed for the publication review.
- [ ] Visibility change, tag and GitHub release require explicit owner approval.

## Pricing

Single commercial plan: **Pro $15/month**. Team/Enterprise are not sold at this time; they
open on demand. Price changes use the Stripe price ID, with no code change.

## Legal note

This document is an engineering decision, not legal advice. The copyright holder is
**PeepSick Limited** in `LICENSE` and `NOTICE`. Trademark registration is postponed; an
intellectual-property lawyer will be needed later for the filing and contract texts.

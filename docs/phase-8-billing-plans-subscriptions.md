# TreuePass Phase 8 Billing, Plans, And Subscriptions

## Goal

Add the first commercial SaaS contract: plans, tenant subscriptions, usage limits, invoices, checkout sessions, and feature gates.

The current implementation remains a local TypeScript contract server. Laravel must replace the in-memory data with database tables, payment provider customers, checkout sessions, invoices, webhooks, signed billing portal URLs, and entitlement middleware.

## Billing Plans

Endpoint:

```text
GET /api/billing/plans
```

Current plans:

- Starter
- Growth
- Pro

Each plan defines member, staff, store, and monthly marketing email limits plus feature flags for wallet passes, marketing, exports, and priority support.

## Tenant Subscription

Endpoints:

```text
GET /api/billing/subscription
POST /api/billing/subscription/change
POST /api/billing/checkout-session
GET /api/billing/invoices
```

Required behavior in Laravel:

- Resolve tenant server-side.
- Restrict billing routes to merchant owners and platform admins.
- Sync plan state from the payment provider.
- Store invoices and expose hosted invoice links.
- Audit checkout creation and plan changes.
- Never trust plan or entitlement state from the frontend.

## Feature Gates

Phase 8 adds contract-level feature checks:

- `POST /api/exports/customers` requires a plan with exports enabled.
- `POST /api/marketing/campaigns/:campaignId/send` requires a plan with marketing enabled.

Laravel should enforce these checks through policy or middleware before any job is queued.

## UI Coverage

Phase 8 adds:

- Billing panel in `merchant-settings`.
- Current plan and subscription period.
- Member and marketing email usage.
- Plan change action.
- Checkout session action.
- Invoice preview.

## Acceptance Criteria

- Merchant owner can load billing plans.
- Merchant owner can load active tenant subscription and usage.
- Merchant owner can request a checkout session.
- Merchant owner can change the plan in contract mode.
- Merchant owner can list tenant invoices.
- Starter plan blocks exports and marketing sends.
- Billing actions create audit logs.
- Build and typecheck pass.

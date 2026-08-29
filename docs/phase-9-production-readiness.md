# TreuePass Phase 9 Production Readiness

## Goal

Start the move from local TypeScript contract mode to a production Laravel SaaS backend.

Phase 9 does not replace the contract server yet. It creates the operational checklist, API visibility, and acceptance criteria needed before the Laravel implementation can safely take over billing, tenant data, email delivery, wallet passes, audit logs, and deployment.

## Production Readiness Endpoint

Endpoint:

```text
GET /api/platform/production-readiness
GET /api/platform/production-environment
```

Access:

- Platform admins only.
- Returns Phase 9 workstreams and status totals.
- Returns required production environment checks and readiness totals.
- Uses the same contract style as earlier phases so the Laravel implementation has a stable response shape.

## Workstreams

Current Phase 9 workstreams:

- Laravel tenant schema and migrations.
- Payment provider sync.
- Transactional email queue.
- Apple and Google Wallet credentials.
- Tenant and entitlement middleware.
- Production release pipeline.

## UI Coverage

Phase 9 adds:

- Production Readiness panel in the platform admin console.
- Production Environment panel in the platform admin console.
- Ready, in-progress, and blocked counters.
- Workstream list with area, owner, status, and next step.
- Required environment check list for app URL, database, email provider, billing provider, billing webhooks, and wallet providers.

## Laravel Migration Contract

Phase 9 defines the first migration groups Laravel must own:

- Identity and tenancy: stores, users, staff memberships, roles, permissions.
- Loyalty domain: customers, campaigns, loyalty accounts, ledger entries, purchases, redemptions.
- Registration and privacy: customer registrations, store registrations, privacy requests, verification tokens.
- Operations: email deliveries, wallet sync jobs, audit logs, export jobs.
- Wallet: wallet passes, provider IDs, serial numbers, revocation and sync timestamps.
- Billing: plans, subscriptions, invoices, checkout sessions, provider customers, webhook events.

Laravel must keep tenant scoping server-side and preserve idempotency for scanner, reward, export, checkout, and webhook actions.

## Acceptance Criteria

- Platform admin can load the Phase 9 readiness endpoint.
- Platform admin can load the Phase 9 environment endpoint.
- UI shows readiness totals.
- UI shows environment totals and missing required configuration.
- UI lists all Phase 9 production workstreams.
- UI lists all required production environment checks.
- Billing provider and wallet credentials are explicitly marked blocked until real providers are selected.
- Build and typecheck pass.

## Provider-Enabled Runtime

Phase 9 now includes a strict environment validator and real provider protocol paths. See `docs/phase-10-real-provider-enablements.md` for the Stripe, Apple Wallet, Google Wallet, and Laravel staging report requirements.

- `APP_ENV=staging` and `APP_ENV=production` disable contract-mode Stripe and Wallet fallbacks.
- Environment checks expose key names and configured state only; they never expose secret values.
- Stripe Checkout, Billing Portal, and raw-body signed webhooks are available when all Stripe settings are configured.
- Apple Wallet produces a signed `.pkpass`; Google Wallet produces a server-signed RS256 Save URL.

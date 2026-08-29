# TreuePass Real Provider Enablements

## Scope

This document records the production-enabled paths added to the TypeScript contract server. They are real provider protocols, not demo URLs, but they remain disabled until the matching production or staging secrets are supplied outside source control.

## Stripe Billing

Set `BILLING_PROVIDER=stripe`, the Stripe secret, webhook secret, and all three recurring price IDs from `.env.example`.

Endpoints:

```text
POST /api/billing/checkout-session
POST /api/billing/subscription/change
POST /api/billing/portal-session
POST /api/billing/webhooks/stripe
```

Behavior:

- Checkout requests create Stripe Subscription Checkout Sessions with tenant and plan metadata.
- Existing provider-backed subscribers are directed to Stripe Billing Portal rather than being mutated locally.
- The webhook route bypasses JSON parsing, validates `Stripe-Signature` against the raw body, applies a five-minute timestamp tolerance, and deduplicates event IDs.
- Subscription and invoice lifecycle events update the in-memory contract data only after a valid signature. Laravel must persist the same data transactionally.
- In `APP_ENV=staging` or `production`, incomplete Stripe configuration returns `503`; the local demo fallback is disabled.

Configure Stripe to send at least these events to `/api/billing/webhooks/stripe`:

```text
checkout.session.completed
customer.subscription.created
customer.subscription.updated
customer.subscription.deleted
invoice.paid
invoice.payment_failed
```

The billing go-live gate passes only after this runtime has accepted a signed, tenant-mapped lifecycle event.

## Apple Wallet

Set the Apple pass type ID, Team ID, signer certificate, signer private key, and WWDR certificate. The PEM values can be provided as base64 one-line deployment secrets.

The server uses `passkit-generator` to create a signed `.pkpass` package with the required icon files, a QR membership identifier, and the current account balance. Apple download URLs receive a random, ten-minute server-side token; certificates and private keys never leave the server.

Endpoints:

```text
POST /api/customer/wallet-passes/apple
GET /api/wallet-passes/:passId/download?token=...
POST /api/platform/wallet-provider-smoke/apple
```

The smoke route creates a signed pass and verifies that the artifact is a pass ZIP before it records launch evidence. It does not expose the pass package or credentials.

## Google Wallet

Set the Google Wallet issuer ID, service-account email, private key, and optional class suffix.

The server creates a Generic Pass Class/Object payload and signs the Save to Wallet JWT with RS256. The client receives only the signed Google save URL. The private key remains server-side.

Endpoints:

```text
POST /api/customer/wallet-passes/google
POST /api/platform/wallet-provider-smoke/google
```

The Google Wallet issuer must have the Wallet Objects API enabled and the service account must have Developer access in the Google Pay and Wallet console before a customer can save a live pass.

## Laravel Staging Migration Evidence

The contract server validates, but does not fabricate, a report written by the Laravel staging dry-run. Set `MIGRATION_DRY_RUN_REPORT_PATH` to the JSON artifact created during the staging release.

Required fields:

```text
schemaVersion = 1
environment = staging
executor = laravel
datasets = stores, customers, loyaltyAccounts, ledgerEntries, walletPasses, subscriptions, invoices, auditLogs
integrity = all five relation / tenant violation counts equal zero
```

Each source count must match the staging target count. Missing, malformed, stale, or mismatched reports keep the data migration gate blocked. A deliberately non-passing template is available at `docs/laravel-staging-migration-report.example.json`.

## Release Order

1. Load the production secrets in the deployment platform; do not commit them.
2. Deploy to staging with `APP_ENV=staging` and an HTTPS `APP_URL`.
3. Execute a Laravel database migration and dry-run import, then write the report artifact.
4. Trigger a Stripe test lifecycle event with Stripe CLI or the Stripe dashboard.
5. Run both Wallet provider smoke checks, then install one test pass on an Apple device and one Google account.
6. Confirm that all Phase 10 gates pass before changing production traffic.

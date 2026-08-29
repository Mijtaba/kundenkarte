# TreuePass Phase 7 Wallet Pass Provisioning

## Goal

Define the first real contract for Apple Wallet and Google Wallet pass issuance, customer pass state, signed download URLs, provider callbacks, and wallet sync jobs.

This repository still uses a local TypeScript contract server. Laravel must replace demo URLs with signed Apple `.pkpass` files, Google Wallet Save URLs, certificate handling, provider APIs, persistent pass records, and verified webhook signatures.

## Customer Pass State

Endpoint:

```text
GET /api/customer/pass/:customerId
```

Required behavior:

- Resolve tenant server-side.
- Return the customer, loyalty account, issued wallet passes, and QR membership payload.
- Never include raw email or personal data inside the QR payload.
- Allow customer, merchant staff, merchant owner, and platform admin reads after authorization.

## Wallet Pass Issuance

Endpoint:

```text
POST /api/customer/wallet-passes/:provider
```

Supported providers:

- `apple`
- `google`

Required behavior:

- Require a verified customer email before issuing a wallet pass.
- Reuse an existing pass for the same customer, tenant, and provider.
- Create provider-specific identifiers.
- Queue a wallet sync job after issuance.
- Audit pass issuance.
- Return an install URL in contract mode.

## Demo Pass Download

Endpoint:

```text
GET /api/wallet-passes/:passId/download
```

Required behavior in Laravel:

- Return a signed, short-lived Apple `.pkpass` download for Apple Wallet.
- Redirect to or return a Google Wallet Save URL for Google Wallet.
- Expire links quickly.
- Never expose provider private keys, certificates, or raw tokens.

## Provider Webhooks

Endpoint:

```text
POST /api/wallet/webhooks/:provider
```

Required behavior in Laravel:

- Verify provider webhook signatures.
- Match by provider and serial number or object id.
- Mark passes as installed, stale, synced, or revoked.
- Audit provider callbacks.
- Requeue wallet sync when a pass is stale.

## UI Coverage

Phase 7 adds:

- Customer pass state loading in `customer-pass`.
- Apple and Google Wallet pass issue actions.
- Existing pass status preview on the customer card.
- Contract messaging for signed pass generation and provider webhooks.

## Acceptance Criteria

- Customer pass endpoint returns account, pass list, and QR membership payload.
- Apple pass issuance returns an issued or already-issued pass.
- Google pass issuance returns an issued or already-issued pass.
- Issuance queues a wallet sync job.
- Issuance creates an audit log entry.
- Unverified customers cannot issue wallet passes.
- Provider webhook can update pass installation or revocation status.
- Build and typecheck pass.

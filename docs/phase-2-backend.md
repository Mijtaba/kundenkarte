# TreuePass Phase 2 Backend

## Decision

Target backend: Laravel with MySQL or MariaDB.

Local implementation in this repository: a TypeScript Express contract server in `server/index.ts`.

Reason: this machine does not currently have PHP or Composer available, so a real Laravel app cannot be scaffolded or run here yet. The contract server keeps the project moving by defining API boundaries, tenant context, role checks, and response shapes. These endpoints should be ported to Laravel controllers and policies in the next backend pass.

## Target Laravel Stack

- Laravel API application
- Laravel Sanctum for session/token auth
- MySQL or MariaDB for transactional data
- Laravel Queue for wallet updates, email delivery, retries, and exports
- Laravel Scheduler for cleanup, expiry checks, and retry jobs
- Storage disk for logos, QR materials, pass assets, and exports
- Mail provider integration for verification, transactional email, and marketing email

## Tenant Boundary

Every protected API request must resolve a tenant server-side. The frontend may send a store hint, but the backend must derive and verify the active store from the authenticated user, role, and membership.

Initial tenant-owned entities:

- stores
- campaigns
- customers
- memberships
- wallet_passes
- loyalty_accounts
- loyalty_ledger_entries
- purchases
- reward_redemptions
- staff_memberships
- marketing_consents
- email_campaigns
- wallet_sync_jobs
- audit_logs

## Roles

- platform-admin: operates platform-level support, store status, service health, and limited audited access.
- merchant-owner: manages one or more stores, campaigns, customers, reports, staff, and marketing.
- merchant-staff: scans cards, records purchases, redeems rewards when permitted.
- customer: manages their own web card, wallet links, history, and marketing consent.

## Local API Contract

Run with:

```bash
npm run api
```

Base URL:

```text
http://localhost:3001
```

Temporary request headers:

```text
x-store-id: store-cafe-morgen
x-user-role: merchant-owner
```

Endpoints:

- `GET /api/health`
- `GET /api/me`
- `GET /api/platform/stores`
- `GET /api/dashboard`
- `GET /api/customers`
- `GET /api/customers?search=lena`
- `GET /api/transactions`
- `GET /api/campaigns/current`
- `GET /api/marketing/campaigns`
- `GET /api/staff`
- `POST /api/scanner/purchases`

Example purchase payload:

```json
{
  "customerCode": "8X9-4B2-M",
  "amount": 4.9
}
```

Current behavior: the local server returns `202 accepted` and marks wallet sync as pending. It does not persist data yet.

## Laravel Porting Plan

1. Create Laravel app and configure environment.
2. Add Sanctum authentication.
3. Add migrations for stores, users, roles, customers, campaigns, transactions, wallet jobs, and audit logs.
4. Implement tenant resolver middleware.
5. Implement policies for platform-admin, merchant-owner, merchant-staff, and customer.
6. Port each local Express endpoint to a Laravel route and controller.
7. Replace mock data with database queries.
8. Add tests proving tenant isolation and role restrictions.

## Acceptance Criteria For Phase 2

- A local API contract server exists and runs.
- Protected routes require a store context and role.
- Store-scoped endpoints only return tenant-specific data.
- Staff cannot access owner-only routes such as exports, staff management, or marketing.
- The target Laravel architecture is documented before Laravel scaffolding.
- Frontend Phase 1 can continue to run while backend work begins.

## Open Decisions

- Final hosting: shared hosting with queues versus VPS.
- Database: MySQL versus MariaDB, based on hosting environment.
- Mail provider: Brevo, Postmark, Mailgun, SES, or SMTP.
- Wallet provider strategy: direct Apple/Google integration or wrapper service.
- Whether merchant users can manage multiple stores from one login in version 1.

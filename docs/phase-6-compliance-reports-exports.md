# TreuePass Phase 6 Compliance, Reports, And Exports

## Goal

Add tenant-safe reporting, controlled export jobs, consent-aware marketing sends, and public privacy request intake.

The implementation remains a local contract server. Laravel must replace in-memory arrays with database tables, policies, queued jobs, file storage, signed download URLs, and real verification emails.

## Reports

Endpoint:

```text
GET /api/reports/summary
```

Required behavior:

- Resolve tenant server-side.
- Return member counts, verified members, marketing reach, wallet jobs needing attention, tracked transactions, redemptions, and exportable row counts.
- Restrict access to merchant owners and platform admins.

## Controlled Exports

Endpoints:

```text
GET /api/exports
POST /api/exports/customers
```

Required behavior:

- Generate exports server-side after authorization.
- Never export by filtering browser state.
- Persist export jobs with requester, format, row count, status, and ready timestamp.
- Produce signed, expiring download URLs in Laravel.
- Audit every export request.

## Consent-Aware Marketing

Endpoint:

```text
POST /api/marketing/campaigns/:campaignId/send
```

Required behavior:

- Send only to verified customers with marketing consent.
- Block campaigns whose consent check is incomplete.
- Queue one email delivery per eligible recipient.
- Audit every queued campaign.

## Privacy Requests

Endpoint:

```text
POST /api/public/privacy-requests
```

Required fields:

- storeSlug
- email
- type: `data_export`, `delete_account`, or `marketing_opt_out`

Required behavior:

- Verify the customer email before processing.
- Track due dates for legal response windows.
- Keep operational views privacy-safe by using email hints, not raw email.
- Audit request intake without leaking personal data.

## UI Coverage

Phase 6 adds:

- Server-side report summary panel in `merchant-reports`.
- Customer export queue action and export job preview.
- Consent-aware send action in `merchant-marketing`.
- Public privacy request actions in `customer-registration`.

## Acceptance Criteria

- Merchant owner can load report summary for the active tenant.
- Customer export request returns a queued export job.
- Marketing send queues deliveries only for verified customers with consent.
- Public privacy request requires a matching store customer.
- Export, marketing, and privacy actions create audit logs.
- Build and typecheck pass.

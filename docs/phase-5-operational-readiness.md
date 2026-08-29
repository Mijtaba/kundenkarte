# TreuePass Phase 5 Operational Readiness

## Goal

Add the first operational layer around registration, email delivery, wallet sync, retries, and audit logs.

The current implementation is still a local TypeScript contract server. It does not send real email, write to a database, or call Apple/Google Wallet providers. It defines the behavior the Laravel backend should implement with queues, persistence, and policies.

## Verification Resend

Endpoint:

```text
POST /api/public/registration-verifications/resend
```

Required fields:

- email

Optional:

- storeSlug

Expected behavior:

- Validate email.
- Find a pending or expired customer registration for that email.
- Reissue a time-limited verification token.
- Queue a verification email without exposing raw tokens in logs.
- Return `202 verification_required` with a demo verification URL.

## Operations Queues

Endpoints:

```text
GET /api/ops/email-deliveries
GET /api/ops/wallet-sync-jobs
POST /api/ops/wallet-sync-jobs/:jobId/retry
GET /api/audit-logs
```

Required behavior in Laravel:

- Restrict all operations endpoints to platform admins.
- Persist email delivery attempts.
- Persist wallet sync jobs with attempts, status, and retry timestamps.
- Queue wallet sync after customer verification, purchase credit, and reward redemption.
- Make retry idempotent and auditable.
- Avoid storing raw personal data in operational logs.

## UI Coverage

Phase 5 adds:

- Operational Readiness panel inside `platform-admin`.
- Email queue preview.
- Wallet job preview with failed-job retry action.
- Audit log preview.
- Resend verification action in `customer-registration`.

## Acceptance Criteria

- Customer registration queues an email delivery.
- Store onboarding queues an owner verification email.
- Email verification queues a wallet sync job.
- Purchase and reward redemption queue wallet sync jobs.
- Resend verification reissues token and queues a resend email.
- Platform admin can inspect email deliveries, wallet jobs, and audit logs.
- Failed wallet jobs can be requeued.
- Build and typecheck pass.

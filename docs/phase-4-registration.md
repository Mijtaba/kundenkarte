# TreuePass Phase 4 Registration

## Goal

Build the first real shape of store onboarding, public store registration pages, customer signup, and email verification.

The current implementation is still a local contract server. It does not persist records or send real email. It defines the API behavior that the Laravel backend must implement.

## Public Store Onboarding

Endpoint:

```text
POST /api/public/store-registrations
```

Required fields:

- storeName
- ownerName
- ownerEmail
- category

Optional:

- city

Expected behavior:

- Validate required data.
- Reject duplicate store slug or owner email.
- Create a pending store registration.
- Send a time-limited owner verification email.
- After verification, create the tenant, owner user, owner staff membership, default campaign draft, and audit log.

Current contract behavior:

- Returns `202 verification_required`.
- Returns a demo verification URL.
- Does not persist.

## Public Customer Registration

Endpoint:

```text
GET /api/public/stores/:slug
POST /api/public/stores/:slug/join
```

Required fields:

- name
- email

Optional:

- phone
- marketingConsent

Expected behavior:

- Store slug opens only that store registration page.
- Suspended or paused stores cannot accept signup unless explicitly allowed.
- Duplicate email in the same store does not create another membership.
- The same email can join another store with a separate membership and balance.
- Marketing consent is separate from email verification.
- Customer receives a time-limited verification link.

## Email Verification

Endpoint:

```text
GET /api/public/verify-email/:token
```

Required behavior in Laravel:

- Token must be random, long, hashed at rest, and time-limited.
- Verification must be idempotent.
- Reopening an already-used link must not create duplicate memberships or cards.
- Expired tokens must return a clear error and allow controlled resend.
- Successful verification creates membership, loyalty account, web card, and wallet sync job in one transaction.

## Security Requirements

- Add rate limits to public registration and resend routes.
- Add bot protection if abuse appears.
- Never put raw email or personal data inside customer QR codes.
- Registration QR identifies store signup only, not purchase booking.
- Customer QR identifies membership only; it must not authorize balance changes by itself.
- Log sensitive actions without leaking tokens or personal data.

## UI Coverage

Phase 4 adds:

- Customer registration form in `customer-registration`.
- Demo verification link flow using the API contract server.
- Store onboarding form inside `platform-admin`.
- Clear messaging for backend-required email and persistence.

## Acceptance Criteria

- Public store lookup works by registration slug.
- Customer signup validates name/email.
- Duplicate store membership is rejected.
- Paused store signup is rejected.
- Demo verification handles invalid, expired, already verified, and pending tokens.
- Store onboarding validates required fields and returns a pending verification response.
- Build and typecheck pass.

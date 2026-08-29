# TreuePass Phase 10 Rollback Plan

## Purpose

Define the first rollback procedure for production releases.

This plan applies once the Laravel backend, provider integrations, and deployment pipeline replace contract-mode behavior.

## Rollback Triggers

Rollback is required when any of these happen after a release:

- SEV1 starts within 60 minutes of deployment.
- Customer registration, scanner purchase, reward redemption, or billing checkout fails for multiple tenants.
- Provider webhooks are accepted but not persisted.
- Tenant scoping is suspected to leak data.
- Database migration corrupts counts or cannot be completed.
- Error rate stays above the release threshold for 15 minutes.

## Pre-Release Requirements

Before launch, every release must have:

- Build artifact identifier.
- Database migration list.
- Backward-compatible migration review.
- Smoke test result.
- Backup timestamp.
- Previous release identifier.
- Owner available for rollback.

## Rollback Procedure

1. Announce deployment freeze.
2. Disable background job workers that may mutate affected data.
3. Restore the previous application release.
4. Keep the database forward if migrations are backward-compatible.
5. Restore the database backup only if data corruption is confirmed and approved by the incident owner.
6. Re-enable workers after health and smoke checks pass.
7. Replay provider webhooks only after idempotency keys and event IDs are confirmed.
8. Record the rollback in audit or release notes.

## Smoke Checks After Rollback

Run:

- `/api/health`
- Tenant context check with merchant owner.
- Customer registration request.
- Scanner purchase idempotency check.
- Reward redemption idempotency check.
- Billing plans read.
- Go-live gates read.

## Communication

Send merchant update when rollback begins and when service is stable.

Include:

- Impact.
- Start time.
- Current mitigation.
- Data safety statement.
- Next update time.

## Acceptance

Rollback is complete only when:

- Health checks pass.
- Smoke checks pass.
- Queues are not growing unexpectedly.
- No failed gate has worsened.
- Incident owner confirms customer messaging is complete.

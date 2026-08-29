# TreuePass Phase 10 Support And Incident Runbook

## Purpose

Define the first support and incident workflow for production launch decisions.

This runbook is written for platform admins, operators, and backend owners. It assumes the Admin Console exposes stores, email deliveries, wallet sync jobs, audit logs, production readiness, environment checks, and go-live gates.

## Severity Levels

### SEV1

Customer registration, scanner purchases, reward redemption, billing checkout, or wallet pass issuance is unavailable for multiple tenants.

Owner: ops

Response:

- Acknowledge within 15 minutes.
- Freeze deployments.
- Check `/api/health`, production environment checks, queue depth, and recent audit logs.
- Notify affected merchants with impact and next update time.
- Start rollback if the issue follows a release and no fix is ready within 30 minutes.

### SEV2

One major workflow is degraded for one tenant or one provider.

Owner: backend

Response:

- Acknowledge within 1 business hour.
- Identify tenant, user role, provider, and failed endpoint.
- Check audit logs and queue retry state.
- Apply manual retry only after tenant scope and idempotency are confirmed.

### SEV3

Cosmetic UI issue, delayed report export, non-critical copy issue, or isolated support question.

Owner: product

Response:

- Triage within 1 business day.
- Link issue to the affected phase and acceptance criterion.
- Schedule into the next maintenance batch.

## First Checks

Run these checks before changing data:

- Confirm the tenant ID and user role.
- Confirm the request was server-authorized.
- Check whether the action is idempotent.
- Check recent audit logs for the same target.
- Check whether the tenant plan allows the feature.
- Check whether the issue is provider-backed or still contract-mode.

## Manual Recovery Rules

- Never edit tenant data without a matching audit log.
- Never replay scanner purchase, reward redemption, export, checkout, or webhook actions without an idempotency key.
- Never unlock a billing or wallet gate based only on frontend state.
- Prefer provider webhook replay over manual status edits.

## Merchant Messaging

Use plain language:

- What is affected.
- Which stores or members are affected.
- Whether data is safe.
- What workaround exists.
- When the next update will arrive.

Avoid exposing provider secrets, internal IDs beyond tenant-safe references, or customer personal data.

## Handoff Notes

Every incident handoff must include:

- Severity.
- Tenant ID.
- Started at.
- Current owner.
- Suspected component.
- Last action taken.
- Next action.
- Customer-facing message status.

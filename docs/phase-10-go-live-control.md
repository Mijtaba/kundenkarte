# TreuePass Phase 10 Go-Live Control

## Goal

Add a launch-control layer above Phase 9 so the platform can decide whether a production release is allowed, risky, or blocked.

Phase 10 does not perform the production deployment. It defines release gates, smoke evidence, and launch-blocking conditions that Laravel and the operations workflow must satisfy before customer traffic is moved to production services.

## Go-Live Gates Endpoint

Endpoint:

```text
GET /api/platform/go-live-gates
```

Access:

- Platform admins only.
- Returns launch gates and status totals.
- Calculates `launchAllowed` from failed gates.
- Reuses Phase 9 environment checks so missing required secrets block launch automatically.

## Current Gates

Phase 10 starts with:

- Contract API smoke path.
- Production environment configured.
- Tenant data migration dry run.
- Billing lifecycle webhooks verified.
- Wallet provider signing verified.
- Support and incident runbook.
- Rollback plan.

## UI Coverage

Phase 10 adds:

- Go-Live Control panel in the platform admin console.
- Passed, warning, and failed counters.
- Launch allowed/blocked badge.
- Gate list with evidence and required action.
- Support incident runbook.
- Rollback plan.
- Data migration dry-run checklist.

## Acceptance Criteria

- Platform admin can load the go-live gates endpoint.
- UI shows launch gate totals.
- UI shows whether launch is allowed.
- Missing Phase 9 required environment configuration blocks launch.
- Billing and wallet provider gates remain failed until real provider staging checks pass.
- Support runbook and rollback plan are documented.
- Data migration dry run has documented count and integrity checks.
- Build and typecheck pass.

## Strict Evidence Rules

The implementation now prevents a release gate from passing merely because a variable exists:

- Billing requires a signed, tenant-mapped Stripe lifecycle webhook.
- Wallet requires successful Apple and Google signing smoke checks.
- Data migration requires a valid Laravel staging report at `MIGRATION_DRY_RUN_REPORT_PATH`, matching every dataset count with zero integrity violations.

The full provider and report contract is documented in `docs/phase-10-real-provider-enablements.md`.

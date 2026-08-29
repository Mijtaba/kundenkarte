# TreuePass Phase 10 Data Migration Dry Run

## Purpose

Define the dry-run checklist for moving contract data shapes into Laravel-owned tables.

This file does not claim that migration has been executed. It defines the evidence required before the go-live data gate can pass.

## Migration Groups

The dry run must cover:

- Stores and tenant status.
- Staff memberships, roles, and permissions.
- Customers and verified registrations.
- Campaigns and loyalty rules.
- Loyalty accounts and ledger entries.
- Purchases and redemptions.
- Email deliveries and wallet sync jobs.
- Wallet passes and provider identifiers.
- Export jobs and privacy requests.
- Billing plans, subscriptions, invoices, checkout sessions, and webhook events.
- Audit logs.

## Required Count Checks

For each tenant:

- Customer count.
- Verified customer count.
- Staff count.
- Campaign count.
- Loyalty account count.
- Ledger entry count.
- Purchase count.
- Redemption count.
- Wallet pass count.
- Invoice count.
- Audit log count.

## Integrity Checks

The dry run must prove:

- Every tenant-owned row has a tenant/store key.
- Every customer registration resolves to one tenant.
- Every loyalty account resolves to one customer and campaign.
- Ledger balances match account balances.
- Billing subscriptions resolve to valid plans.
- Invoices resolve to subscriptions.
- Wallet passes resolve to loyalty accounts.
- Audit logs preserve actor role, target type, and target ID.

## Failure Handling

If any count or integrity check fails:

- Mark the go-live data gate as warning or failed.
- Do not migrate production traffic.
- Record the affected tenant and table group.
- Fix the migration script and rerun from a clean staging database.

## Pass Evidence

The gate can pass only when a staging dry run records:

- Run timestamp.
- Source build or export version.
- Target migration version.
- Per-tenant count report.
- Integrity check report.
- Operator approval.

## Machine-Checked Evidence

The platform now reads a Laravel staging artifact from `MIGRATION_DRY_RUN_REPORT_PATH`. The report must have `schemaVersion: 1`, `environment: "staging"`, and `executor: "laravel"`; it must include target counts for stores, customers, loyalty accounts, ledger entries, wallet passes, subscriptions, invoices, and audit logs.

It must also report zero values for cross-tenant violations and orphaned loyalty accounts, ledger entries, wallet passes, and invoices. The API compares this report to the contract source counts and keeps the go-live gate failed unless all checks pass. Start from `docs/laravel-staging-migration-report.example.json`, replacing every placeholder count with the staging result.

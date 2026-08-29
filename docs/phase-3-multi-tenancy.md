# TreuePass Phase 3 Multi-Tenancy

## Goal

Every store is an isolated tenant. Store owners and staff can only access data for stores where they have an active staff membership. Platform admins can view platform-level data, but sensitive customer access must still be audited in the Laravel implementation.

## Local Contract Rules

The local API contract server uses temporary headers to simulate authenticated context:

```text
x-store-id: store-cafe-morgen
x-user-role: merchant-owner
x-user-id: user-anna
```

Rules implemented in `server/index.ts`:

- Unknown `x-store-id` returns `404 store_not_found`.
- Unknown role returns `403 invalid_role`.
- Merchant owner and merchant staff require an active staff membership for the selected store.
- Merchant staff can read dashboard/customers and record purchases.
- Merchant staff cannot read owner-only routes such as transactions, marketing, staff, or platform stores.
- Platform admin can read `/api/platform/stores`.
- Store-scoped endpoints return only rows with matching `storeId`.

## Positive Test Examples

Cafe Morgen owner:

```bash
curl -H "x-store-id: store-cafe-morgen" -H "x-user-role: merchant-owner" -H "x-user-id: user-anna" http://localhost:3001/api/customers
```

Velo Hof staff:

```bash
curl -H "x-store-id: store-velo-hof" -H "x-user-role: merchant-staff" -H "x-user-id: user-velo-cashier" http://localhost:3001/api/dashboard
```

Platform admin:

```bash
curl -H "x-store-id: store-cafe-morgen" -H "x-user-role: platform-admin" -H "x-user-id: platform-admin-demo" http://localhost:3001/api/platform/stores
```

## Negative Test Examples

Cafe owner trying to access Bloom Studio:

```bash
curl -i -H "x-store-id: store-bloom-studio" -H "x-user-role: merchant-owner" -H "x-user-id: user-anna" http://localhost:3001/api/customers
```

Expected: `403 tenant_membership_required`.

Staff trying to access owner-only transactions:

```bash
curl -i -H "x-store-id: store-cafe-morgen" -H "x-user-role: merchant-staff" -H "x-user-id: user-jonas" http://localhost:3001/api/transactions
```

Expected: `403 forbidden`.

## Laravel Requirements

When porting this phase to Laravel:

- Replace temporary headers with authenticated user/session context.
- Add a `store_user` or `staff_memberships` table.
- Add tenant resolver middleware.
- Add policies for every tenant-owned model.
- Never trust a frontend-provided `store_id` without checking user membership.
- Add tests for cross-tenant read, write, search, export, and background jobs.
- Queue jobs must include `store_id` and re-check the tenant before processing.
- Exports must be generated server-side after authorization, never by filtering in the browser.

## Acceptance Criteria

- Switching store in the UI shows different customers, campaign, staff, and transactions.
- API returns tenant-specific data for each store.
- A user from one store cannot read another store by changing `x-store-id`.
- Staff permissions are narrower than owner permissions.
- Build and typecheck pass.

import assert from 'node:assert/strict';
import { createHmac, generateKeyPairSync } from 'node:crypto';
import { existsSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyStripeWebhook } from './stripeBilling';
import { createGoogleWalletSaveUrl } from './walletProviders';

const dataPath = join(tmpdir(), `treuepass-smoke-data-${process.pid}.json`);
const reportPath = join(tmpdir(), `treuepass-migration-smoke-${process.pid}.json`);

if (existsSync(dataPath)) unlinkSync(dataPath);
if (existsSync(reportPath)) unlinkSync(reportPath);

process.env.APP_ENV = 'staging';
process.env.APP_URL = 'https://staging.treuepass.example';
process.env.DATA_FILE = dataPath;
process.env.BILLING_PROVIDER = 'stripe';
process.env.BILLING_PROVIDER_SECRET = 'sk_test_smoke_fixture';
process.env.BILLING_WEBHOOK_SECRET = 'whsec_smoke_fixture';
process.env.BILLING_STRIPE_PRICE_STARTER = 'price_starter_fixture';
process.env.BILLING_STRIPE_PRICE_GROWTH = 'price_growth_fixture';
process.env.BILLING_STRIPE_PRICE_PRO = 'price_pro_fixture';

const stripeEvent = JSON.stringify({
  id: 'evt_smoke',
  type: 'invoice.paid',
  data: { object: { id: 'in_smoke' } }
});
const timestamp = Math.floor(Date.now() / 1000);
const signature = createHmac('sha256', process.env.BILLING_WEBHOOK_SECRET)
  .update(`${timestamp}.${stripeEvent}`)
  .digest('hex');
const verifiedEvent = verifyStripeWebhook(Buffer.from(stripeEvent), `t=${timestamp},v1=${signature}`);
assert.equal(verifiedEvent.id, 'evt_smoke');

const keyPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
process.env.WALLET_GOOGLE_ISSUER_ID = '3388000000000000000';
process.env.WALLET_GOOGLE_SERVICE_ACCOUNT_EMAIL = 'wallet-smoke@treuepass-test.iam.gserviceaccount.com';
process.env.WALLET_GOOGLE_PRIVATE_KEY = keyPair.privateKey.export({ format: 'pem', type: 'pkcs8' }).toString();
const googlePass = await createGoogleWalletSaveUrl({
  serialNumber: 'tp-smoke-google',
  membershipCode: 'MEMBER-SMOKE',
  storeId: 'store-smoke',
  storeName: 'Smoke Store',
  brandColor: '#155EEF',
  balance: 5,
  unit: 'stamp'
}, { skipProvisioning: true });
assert.ok(googlePass.installUrl.startsWith('https://pay.google.com/gp/v/save/'));
assert.equal(googlePass.installUrl.split('/').at(-1)?.split('.').length, 3);

const liveStore = await import('./liveStore');
const { migrationDryRun } = await import('./migrationDryRun');

writeFileSync(reportPath, JSON.stringify({
  schemaVersion: 1,
  environment: 'staging',
  executor: 'laravel',
  generatedAt: new Date().toISOString(),
  datasets: {
    stores: liveStore.INITIAL_STORES.length,
    customers: liveStore.INITIAL_CUSTOMERS.length,
    loyaltyAccounts: liveStore.INITIAL_LOYALTY_ACCOUNTS.length,
    ledgerEntries: liveStore.INITIAL_LEDGER_ENTRIES.length,
    walletPasses: liveStore.INITIAL_WALLET_PASSES.length,
    subscriptions: liveStore.INITIAL_SUBSCRIPTIONS.length,
    invoices: liveStore.INITIAL_INVOICES.length,
    auditLogs: liveStore.INITIAL_AUDIT_LOGS.length
  },
  integrity: {
    crossTenantViolations: 0,
    orphanedLoyaltyAccounts: 0,
    orphanedLedgerEntries: 0,
    orphanedWalletPasses: 0,
    orphanedInvoices: 0
  }
}));
process.env.MIGRATION_DRY_RUN_REPORT_PATH = reportPath;

try {
  assert.equal(migrationDryRun().status, 'passed');
} finally {
  if (existsSync(reportPath)) unlinkSync(reportPath);
  if (existsSync(dataPath)) unlinkSync(dataPath);
}

console.log('Production smoke checks passed.');

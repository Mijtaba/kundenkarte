import express, { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_AUTH_SESSIONS,
  INITIAL_BILLING_PLANS,
  INITIAL_CAMPAIGNS,
  INITIAL_CAMPAIGN,
  INITIAL_CUSTOMERS,
  INITIAL_EMAIL_DELIVERIES,
  INITIAL_EXPORT_JOBS,
  INITIAL_GO_LIVE_GATES,
  INITIAL_INVOICES,
  INITIAL_LEDGER_ENTRIES,
  INITIAL_LOYALTY_ACCOUNTS,
  INITIAL_MARKETING_CAMPAIGNS,
  INITIAL_PRODUCTION_READINESS,
  INITIAL_PURCHASES,
  INITIAL_REDEMPTIONS,
  INITIAL_PRIVACY_REQUESTS,
  INITIAL_REGISTRATIONS,
  INITIAL_STAFF,
  INITIAL_STATS,
  INITIAL_STORES,
  INITIAL_TRANSACTIONS,
  INITIAL_USERS,
  INITIAL_SUBSCRIPTIONS,
  INITIAL_WALLET_PASSES,
  INITIAL_WALLET_SYNC_JOBS,
  INITIAL_STORE_REGISTRATIONS,
  liveDataFile,
  persistLiveData
} from './liveStore';
import {
  AuditLogEntry,
  AppUser,
  AuthPortal,
  BillingPlan,
  CampaignConfig,
  Customer,
  CustomerRegistration,
  EmailDelivery,
  ExportJob,
  Invoice,
  LoyaltyAccount,
  LoyaltyLedgerEntry,
  PurchaseRecord,
  RewardRedemption,
  StoreRegistration,
  TenantSubscription,
  Store,
  UserRole,
  WalletPass,
  WalletProvider,
  WalletSyncJob,
  PrivacyRequest
} from '../src/types';
import { allowsContractFallback, appleWalletConfiguration, googleWalletConfiguration, productionEnvChecks, stripeConfiguration } from './productionConfig';
import { migrationDryRun } from './migrationDryRun';
import {
  BillingProviderError,
  createStripeCheckoutSession,
  createStripePortalSession,
  isoFromUnixSeconds,
  planIdForStripePrice,
  verifyStripeWebhook
} from './stripeBilling';
import { createAppleWalletPass, createGoogleWalletSaveUrl, updateGoogleWalletPass, WalletPassPayload } from './walletProviders';
import { googleWalletHeroPng, googleWalletLogoPng } from './walletAssets';
import { createSession, hashPassword, passwordProblem, portalAllowsRole, publicUser, removeExpiredSessions, sessionForToken, verifyPassword } from './auth';
import { MailConfigurationError, sendSmtpMail, smtpConfigurationSummary } from './emailService';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || process.env.API_PORT || 3000);
const runtimeDirectory = path.dirname(fileURLToPath(import.meta.url));
const distDirectory = existsSync(path.join(runtimeDirectory, 'dist'))
  ? path.join(runtimeDirectory, 'dist')
  : path.resolve(runtimeDirectory, '../dist');

const stripeWebhookPath = '/api/billing/webhooks/stripe';
const jsonBodyParser = express.json();

// Stripe signs the exact raw body, so this route must bypass the global JSON parser.
app.use((req, res, next) => (req.path === stripeWebhookPath ? next() : jsonBodyParser(req, res, next)));
app.disable('x-powered-by');

app.get('/api/wallet-assets/google/:asset', (req, res) => {
  const asset = req.params.asset;
  const color = typeof req.query.color === 'string' ? req.query.color : undefined;

  if (!['logo.png', 'hero.png'].includes(asset)) {
    return res.status(404).send('Wallet asset not found');
  }

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(asset === 'logo.png' ? googleWalletLogoPng(color) : googleWalletHeroPng(color));
});

app.get('/api/wallet-assets/stores/:storeId/logo', (req, res) => {
  const store = INITIAL_STORES.find((item) => item.id === req.params.storeId);
  const color = typeof req.query.color === 'string' ? req.query.color : store?.brandColor;
  const logoUrl = store?.logoUrl || '';
  const match = logoUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([a-zA-Z0-9+/=]+)$/);

  if (match) {
    res.setHeader('Content-Type', match[1]!);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(Buffer.from(match[2]!, 'base64'));
  }

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.send(googleWalletLogoPng(color));
});

app.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();

  res.on('finish', () => {
    if (res.statusCode >= 500) return;
    try {
      persistLiveData();
    } catch (error) {
      console.error('Unable to persist live data:', error);
    }
  });
  next();
});

const loyaltyAccounts: LoyaltyAccount[] = INITIAL_LOYALTY_ACCOUNTS;
const ledgerEntries: LoyaltyLedgerEntry[] = INITIAL_LEDGER_ENTRIES;
const purchases: PurchaseRecord[] = INITIAL_PURCHASES;
const redemptions: RewardRedemption[] = INITIAL_REDEMPTIONS;
const customerRegistrations: CustomerRegistration[] = INITIAL_REGISTRATIONS;
const storeRegistrations: StoreRegistration[] = INITIAL_STORE_REGISTRATIONS;
const emailDeliveries: EmailDelivery[] = INITIAL_EMAIL_DELIVERIES;
const walletSyncJobs: WalletSyncJob[] = INITIAL_WALLET_SYNC_JOBS;
const auditLogs: AuditLogEntry[] = INITIAL_AUDIT_LOGS;
const exportJobs: ExportJob[] = INITIAL_EXPORT_JOBS;
const privacyRequests: PrivacyRequest[] = INITIAL_PRIVACY_REQUESTS;
const walletPasses: WalletPass[] = INITIAL_WALLET_PASSES;
const subscriptions: TenantSubscription[] = INITIAL_SUBSCRIPTIONS;
const invoices: Invoice[] = INITIAL_INVOICES;
const users: AppUser[] = INITIAL_USERS;
const authSessions = INITIAL_AUTH_SESSIONS;
const processedStripeWebhookEvents = new Set<string>();
const walletProviderSmokeEvidence: Partial<Record<WalletProvider, string>> = {};
let stripeWebhookEvidenceAt: string | undefined;
const walletDownloadTokens = new Map<string, { passId: string; expiresAt: number }>();

type ApiRequest = Request & {
  tenantId?: string;
  userRole?: UserRole;
  userId?: string;
  user?: AppUser;
  sessionId?: string;
};

const resolveContext = (req: ApiRequest, res: Response, next: NextFunction) => {
  // Apple Wallet follows a short-lived download token rather than a browser session.
  if (/^\/wallet-passes\/[^/]+\/download$/.test(req.path)) return next();
  const authorization = String(req.header('authorization') || '');
  const suppliedToken = authorization.replace(/^Bearer\s+/i, '').trim();
  removeExpiredSessions(authSessions);
  const session = sessionForToken(suppliedToken, authSessions);
  const user = session ? users.find((item) => item.id === session.userId && item.active) : undefined;

  if (!session || !user) {
    return res.status(401).json({
      error: 'authentication_required',
      message: 'Sign in with your account email and password to continue.'
    });
  }

  const requestedTenantId = String(req.header('x-store-id') || '').trim();
  const tenantId = user.role === 'platform-admin'
    ? requestedTenantId || user.storeId || INITIAL_STORES[0]?.id || ''
    : user.storeId || '';

  if (requestedTenantId && user.role !== 'platform-admin' && requestedTenantId !== tenantId) {
    return res.status(403).json({
      error: 'tenant_scope_forbidden',
      message: 'Your account cannot switch to a different store tenant.'
    });
  }

  if (!tenantId && user.role === 'platform-admin') {
    req.userRole = user.role;
    req.userId = user.id;
    req.user = user;
    req.sessionId = session.id;
    return next();
  }

  if (!tenantId) {
    return res.status(409).json({
      error: 'setup_required',
      message: 'Complete the protected first-run setup before using tenant APIs.'
    });
  }

  const storeExists = INITIAL_STORES.some((store) => store.id === tenantId);

  if (!storeExists) {
    return res.status(404).json({
      error: 'store_not_found',
      message: 'The requested store tenant does not exist.'
    });
  }

  if (user.role === 'merchant-owner' || user.role === 'merchant-staff') {
    const membership = INITIAL_STAFF.find((member) => (
      member.storeId === tenantId &&
      member.userId === user.id &&
      member.active
    ));

    if (!membership) {
      return res.status(403).json({
        error: 'tenant_membership_required',
        message: 'The authenticated user is not a member of this store tenant.'
      });
    }
  }

  if (user.role === 'customer' && (!user.customerId || !tenantCustomers(tenantId).some((customer) => customer.id === user.customerId))) {
    return res.status(403).json({
      error: 'customer_account_invalid',
      message: 'The customer account is not linked to an active membership.'
    });
  }

  req.tenantId = tenantId;
  req.userRole = user.role;
  req.userId = user.id;
  req.user = user;
  req.sessionId = session.id;
  next();
};

const requireRole = (roles: UserRole[]) => (req: ApiRequest, res: Response, next: NextFunction) => {
  if (!req.userRole || !roles.includes(req.userRole)) {
    return res.status(403).json({
      error: 'forbidden',
      message: 'This role cannot access this endpoint.'
    });
  }

  next();
};

const tenantCustomers = (tenantId: string) =>
  INITIAL_CUSTOMERS.filter((customer) => customer.storeId === tenantId);

const tenantTransactions = (tenantId: string) =>
  INITIAL_TRANSACTIONS.filter((transaction) => transaction.storeId === tenantId);

const tenantMarketingCampaigns = (tenantId: string) =>
  INITIAL_MARKETING_CAMPAIGNS.filter((campaign) => campaign.storeId === tenantId);

const tenantCampaign = (tenantId: string) =>
  INITIAL_CAMPAIGNS.find((campaign) => campaign.storeId === tenantId);

const storeServices = (store: Store) => ({
  customerRegistration: store.services?.customerRegistration ?? true,
  emailMarketing: store.services?.emailMarketing ?? true,
  walletPasses: store.services?.walletPasses ?? true,
  customerExports: store.services?.customerExports ?? true,
  privacyRequests: store.services?.privacyRequests ?? true
});

const tenantAccountForCustomer = (tenantId: string, customerId: string) =>
  loyaltyAccounts.find((account) => account.storeId === tenantId && account.customerId === customerId);

const tenantSubscription = (tenantId: string) =>
  subscriptions.find((subscription) => subscription.storeId === tenantId);

const tenantPlan = (tenantId: string) => {
  const subscription = tenantSubscription(tenantId);
  return INITIAL_BILLING_PLANS.find((plan) => plan.id === subscription?.planId) || INITIAL_BILLING_PLANS[0];
};

const requireFeature = (tenantId: string, feature: keyof BillingPlan['features']) => {
  const plan = tenantPlan(tenantId);
  return {
    allowed: Boolean(plan.features[feature]),
    plan
  };
};

const calculateCredit = (amount: number, campaign: NonNullable<ReturnType<typeof tenantCampaign>>) => {
  if (campaign.type === 'points') {
    return Math.max(0, Math.floor(amount * (campaign.pointsPerEuro || 1)));
  }

  if (campaign.minPurchaseAmount && amount < campaign.minPurchaseAmount) {
    return 0;
  }

  return 1;
};

const rewardCost = (campaign: NonNullable<ReturnType<typeof tenantCampaign>>) =>
  campaign.type === 'points' ? (campaign.rewardThreshold || campaign.totalStamps) : campaign.totalStamps;

const validHexColor = (value: string) => /^#[0-9a-fA-F]{6}$/.test(value);

const formatUnit = (unit: LoyaltyAccount['unit'], amount: number) => {
  const label = unit === 'point' ? 'Punkte' : 'Stempel';
  return `${amount >= 0 ? '+' : ''}${amount} ${label}`;
};

const idempotencyKeyFrom = (req: Request, fallback: string) =>
  String(req.header('idempotency-key') || req.body?.idempotencyKey || fallback);

const nowIso = () => new Date().toISOString();

const emailHint = (email: string) => {
  const [local, domain = 'hidden'] = email.split('@');
  return `${local.slice(0, 1) || '*'}***@${domain}`;
};

const addAuditLog = (entry: Omit<AuditLogEntry, 'id' | 'createdAt'>) => {
  const log: AuditLogEntry = {
    id: `audit-${Date.now()}-${auditLogs.length + 1}`,
    createdAt: nowIso(),
    ...entry
  };
  auditLogs.unshift(log);
  return log;
};

const queueEmail = (delivery: Omit<EmailDelivery, 'id' | 'status' | 'attempts' | 'requestedAt'>) => {
  const item: EmailDelivery = {
    id: `email-${Date.now()}-${emailDeliveries.length + 1}`,
    status: 'queued',
    attempts: 0,
    requestedAt: nowIso(),
    ...delivery
  };
  emailDeliveries.unshift(item);
  return item;
};

const appLink = (pathname: string) => {
  const base = process.env.APP_URL?.trim().replace(/\/$/, '');
  return base ? `${base}${pathname}` : pathname;
};

const htmlEscape = (value: string) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const mailDocument = (title: string, body: string, action?: { label: string; href: string }) => {
  const actionHtml = action
    ? `<p style="margin:24px 0"><a href="${htmlEscape(action.href)}" style="display:inline-block;background:#155eef;color:#ffffff;padding:12px 18px;text-decoration:none;font-weight:700">${htmlEscape(action.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f5f7fb;font-family:Arial,sans-serif;color:#182230"><main style="max-width:560px;margin:32px auto;background:#ffffff;padding:32px;border:1px solid #e4e7ec"><h1 style="margin:0 0 16px;font-size:24px">${htmlEscape(title)}</h1><p style="line-height:1.6">${body}</p>${actionHtml}<p style="color:#667085;font-size:12px;line-height:1.5">TreuePass</p></main></body></html>`;
};

type EmailMessage = { subject: string; text: string; html: string };

const verificationEmail = (store: Store, recipientName: string, token: string, resend = false): EmailMessage => {
  const link = appLink(`/verify/${encodeURIComponent(token)}`);
  const subject = resend ? `Neue Bestaetigung fuer ${store.name}` : `Bestaetige deine TreuePass-Mitgliedschaft bei ${store.name}`;
  const greeting = recipientName ? `Hallo ${recipientName},` : 'Hallo,';
  return {
    subject,
    text: `${greeting}\n\nBitte bestaetige deine E-Mail-Adresse fuer ${store.name}: ${link}\n\nDer Link ist 24 Stunden gueltig.`,
    html: mailDocument(subject, `${htmlEscape(greeting)}<br><br>Bitte bestaetige deine E-Mail-Adresse fuer <strong>${htmlEscape(store.name)}</strong>. Der Link ist 24 Stunden gueltig.`, { label: 'E-Mail bestaetigen', href: link })
  };
};

const simpleEmail = (title: string, text: string): EmailMessage => ({
  subject: title,
  text,
  html: mailDocument(title, htmlEscape(text).replace(/\n/g, '<br>'))
});

const sendQueuedEmail = async (delivery: EmailDelivery, message: EmailMessage) => {
  delivery.attempts += 1;
  delivery.lastAttemptAt = nowIso();
  delivery.subject = message.subject;

  if (!delivery.recipientEmail) {
    delivery.status = 'failed';
    delivery.lastError = 'Recipient email address is unavailable.';
    persistLiveData();
    return delivery;
  }

  try {
    await sendSmtpMail({ to: delivery.recipientEmail, ...message });
    delivery.status = 'sent';
    delivery.sentAt = nowIso();
    delivery.lastError = undefined;
    delivery.provider = 'smtp';
  } catch (error) {
    delivery.status = 'failed';
    delivery.lastError = (error instanceof Error ? error.message : 'Email delivery failed.').slice(0, 300);
  }

  persistLiveData();
  return delivery;
};

const publicCustomerRegistration = (registration: CustomerRegistration) => {
  const { verificationToken, passwordHash, passwordSalt, ...safeRegistration } = registration;
  return safeRegistration;
};

const publicEmailDelivery = (delivery: EmailDelivery) => {
  const { recipientEmail, ...safeDelivery } = delivery;
  return safeDelivery;
};

const emailVerificationReady = () => Boolean(smtpConfigurationSummary().configured && process.env.APP_URL?.trim());

const queueWalletSync = (job: Omit<WalletSyncJob, 'id' | 'status' | 'attempts' | 'createdAt'>) => {
  const item: WalletSyncJob = {
    id: `wallet-${Date.now()}-${walletSyncJobs.length + 1}`,
    status: 'queued',
    attempts: 0,
    createdAt: nowIso(),
    ...job
  };
  walletSyncJobs.unshift(item);
  return item;
};

const buildReportSummary = (tenantId: string) => {
  const customers = tenantCustomers(tenantId);
  const transactions = tenantTransactions(tenantId);
  const verifiedMembers = customers.filter((customer) => customer.emailVerified).length;
  const marketingReach = customers.filter((customer) => customer.emailVerified && customer.marketingConsent).length;
  const walletOpen = customers.filter((customer) => customer.walletSyncStatus === 'pending' || customer.walletSyncStatus === 'failed').length;

  return {
    tenantId,
    memberCount: customers.length,
    verifiedMembers,
    marketingReach,
    walletOpen,
    trackedTransactions: transactions.length,
    redemptions: transactions.filter((tx) => tx.type === 'reward').length,
    exportableRows: customers.length,
    generatedAt: nowIso()
  };
};

const walletProviderName = (provider: WalletProvider) =>
  provider === 'apple' ? 'Apple Wallet' : 'Google Wallet';

const money = (cents: number) => `${(cents / 100).toFixed(2)} EUR`;

const recordValue = (record: Record<string, unknown> | undefined, key: string) => {
  const value = record?.[key];
  return typeof value === 'string' && value ? value : undefined;
};

const recordObject = (value: unknown): Record<string, unknown> | undefined => (
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
);

const stripeMetadata = (object: Record<string, unknown>) => recordObject(object.metadata);

const storeForStripeObject = (object: Record<string, unknown>) => {
  const storeId = recordValue(stripeMetadata(object), 'storeId');
  const customerId = recordValue(object, 'customer');

  return INITIAL_STORES.find((store) => store.id === storeId) ||
    INITIAL_STORES.find((store) => subscriptions.some((subscription) => (
      subscription.storeId === store.id && subscription.paymentProviderCustomerId === customerId
    )));
};

const stripeSubscriptionStatus = (value: unknown): TenantSubscription['status'] => (
  value === 'trialing' || value === 'active' || value === 'past_due' || value === 'canceled'
    ? value
    : 'active'
);

const stripePriceId = (object: Record<string, unknown>) => {
  const items = recordObject(object.items);
  const firstItem = Array.isArray(items?.data) ? recordObject(items.data[0]) : undefined;
  return recordValue(recordObject(firstItem?.price), 'id');
};

const syncStripeSubscription = (object: Record<string, unknown>) => {
  const store = storeForStripeObject(object);
  const stripeSubscriptionId = recordValue(object, 'id');
  const customerId = recordValue(object, 'customer');

  if (!store || !stripeSubscriptionId) return undefined;

  const existing = subscriptions.find((subscription) => (
    subscription.id === stripeSubscriptionId ||
    (customerId && subscription.paymentProviderCustomerId === customerId && subscription.storeId === store.id)
  ));
  const planId = recordValue(stripeMetadata(object), 'planId') as BillingPlan['id'] | undefined ||
    planIdForStripePrice(stripePriceId(object)) ||
    existing?.planId ||
    'starter';
  const subscription: TenantSubscription = existing || {
    id: stripeSubscriptionId,
    storeId: store.id,
    planId,
    status: 'active',
    currentPeriodStart: nowIso(),
    currentPeriodEnd: nowIso()
  };

  subscription.id = stripeSubscriptionId;
  subscription.planId = planId;
  subscription.status = stripeSubscriptionStatus(object.status);
  subscription.currentPeriodStart = isoFromUnixSeconds(object.current_period_start, subscription.currentPeriodStart);
  subscription.currentPeriodEnd = isoFromUnixSeconds(object.current_period_end, subscription.currentPeriodEnd);
  subscription.paymentProviderCustomerId = customerId || subscription.paymentProviderCustomerId;

  if (!existing) subscriptions.unshift(subscription);
  return subscription;
};

const syncStripeInvoice = (object: Record<string, unknown>) => {
  const store = storeForStripeObject(object);
  const stripeInvoiceId = recordValue(object, 'id');
  const stripeSubscriptionId = recordValue(object, 'subscription');

  if (!store || !stripeInvoiceId || !stripeSubscriptionId) return undefined;

  const existing = invoices.find((invoice) => invoice.id === stripeInvoiceId);
  const status = object.status === 'paid' ? 'paid' : object.status === 'void' ? 'void' : 'open';
  const invoice: Invoice = existing || {
    id: stripeInvoiceId,
    storeId: store.id,
    subscriptionId: stripeSubscriptionId,
    number: recordValue(object, 'number') || stripeInvoiceId,
    status,
    amountDueCents: typeof object.amount_due === 'number' ? object.amount_due : 0,
    currency: 'EUR',
    issuedAt: isoFromUnixSeconds(object.created),
    dueAt: isoFromUnixSeconds(object.due_date, isoFromUnixSeconds(object.created))
  };

  invoice.status = status;
  invoice.amountDueCents = typeof object.amount_due === 'number' ? object.amount_due : invoice.amountDueCents;
  invoice.number = recordValue(object, 'number') || invoice.number;
  invoice.hostedInvoiceUrl = recordValue(object, 'hosted_invoice_url') || invoice.hostedInvoiceUrl;
  const statusTransitions = recordObject(object.status_transitions);
  invoice.paidAt = status === 'paid' ? isoFromUnixSeconds(statusTransitions?.paid_at, nowIso()) : undefined;

  if (!existing) invoices.unshift(invoice);
  return invoice;
};

const processStripeWebhook = (event: ReturnType<typeof verifyStripeWebhook>) => {
  if (processedStripeWebhookEvents.has(event.id)) {
    return { duplicate: true, handled: false };
  }

  const object = event.data.object;
  let store = storeForStripeObject(object);
  let targetId = recordValue(object, 'id') || event.id;
  let targetType: AuditLogEntry['targetType'] = 'checkout';
  let handled = false;

  if (event.type.startsWith('customer.subscription.')) {
    const subscription = syncStripeSubscription(object);
    store = subscription ? INITIAL_STORES.find((item) => item.id === subscription.storeId) : store;
    targetId = subscription?.id || targetId;
    targetType = 'subscription';
    handled = Boolean(subscription);
  } else if (['invoice.paid', 'invoice.payment_failed', 'invoice.voided'].includes(event.type)) {
    const invoice = syncStripeInvoice(object);
    store = invoice ? INITIAL_STORES.find((item) => item.id === invoice.storeId) : store;
    targetId = invoice?.id || targetId;
    targetType = 'invoice';
    handled = Boolean(invoice);
  } else if (event.type === 'checkout.session.completed') {
    handled = Boolean(store);
  }

  processedStripeWebhookEvents.add(event.id);

  if (store && handled) {
    addAuditLog({
      storeId: store.id,
      actorId: 'stripe',
      actorRole: 'platform-admin',
      action: `stripe_webhook_${event.type}`,
      targetType,
      targetId
    });
    stripeWebhookEvidenceAt = nowIso();
  }

  return { duplicate: false, handled };
};

const walletPayloadForPass = (pass: WalletPass): WalletPassPayload | undefined => {
  const customer = INITIAL_CUSTOMERS.find((item) => item.id === pass.customerId && item.storeId === pass.storeId);
  const account = loyaltyAccounts.find((item) => item.id === pass.accountId && item.storeId === pass.storeId);
  const store = INITIAL_STORES.find((item) => item.id === pass.storeId);

  if (!customer || !account || !store) return undefined;

  return {
    serialNumber: pass.serialNumber,
    membershipCode: customer.code,
    storeId: store.id,
    storeName: store.name,
    brandColor: store.cardBackgroundColor || store.brandColor,
    logoUrl: store.logoUrl,
    balance: account.balance,
    balanceGoal: customer.maxStamps,
    unit: account.unit
  };
};

const processWalletSyncJob = async (job: WalletSyncJob) => {
  job.status = 'processing';
  job.attempts += 1;
  job.lastAttemptAt = nowIso();

  const customer = INITIAL_CUSTOMERS.find((item) => item.id === job.customerId && item.storeId === job.storeId);
  const account = loyaltyAccounts.find((item) => item.id === job.accountId && item.storeId === job.storeId);
  const googlePass = walletPasses.find((pass) => (
    pass.storeId === job.storeId &&
    pass.customerId === job.customerId &&
    pass.accountId === job.accountId &&
    pass.provider === 'google' &&
    pass.objectId
  ));

  if (!customer || !account) {
    job.status = 'failed';
    return job;
  }

  if (!googlePass) {
    job.status = 'synced';
    customer.walletSyncStatus = 'synced';
    account.walletSyncStatus = 'synced';
    return job;
  }

  const payload = walletPayloadForPass(googlePass);

  if (!payload) {
    job.status = 'failed';
    customer.walletSyncStatus = 'failed';
    account.walletSyncStatus = 'failed';
    return job;
  }

  try {
    await updateGoogleWalletPass(payload, googlePass.objectId);
    googlePass.lastSyncedAt = nowIso();
    googlePass.status = googlePass.status === 'revoked' ? 'issued' : googlePass.status;
    job.status = 'synced';
    customer.walletSyncStatus = 'synced';
    account.walletSyncStatus = 'synced';
  } catch (error) {
    console.error('Google Wallet sync failed:', error);
    job.status = 'failed';
    customer.walletSyncStatus = 'failed';
    account.walletSyncStatus = 'failed';
  }

  return job;
};

const appleDownloadUrl = (passId: string) => {
  const token = randomBytes(24).toString('base64url');
  walletDownloadTokens.set(token, {
    passId,
    expiresAt: Date.now() + 10 * 60 * 1000
  });
  const appUrl = process.env.APP_URL?.trim().replace(/\/$/, '');
  const path = `/api/wallet-passes/${passId}/download?token=${encodeURIComponent(token)}`;
  return appUrl ? `${appUrl}${path}` : path;
};

const hasValidAppleDownloadToken = (passId: string, token: string | undefined) => {
  if (!token) return false;
  const entry = walletDownloadTokens.get(token);

  if (!entry || entry.passId !== passId || entry.expiresAt <= Date.now()) {
    if (entry) walletDownloadTokens.delete(token);
    return false;
  }

  return true;
};

const authenticatedPayload = (user: AppUser) => {
  const { token, session } = createSession(user.id, authSessions);
  return {
    token,
    expiresAt: session.expiresAt,
    user: publicUser(user),
    tenant: user.storeId ? INITIAL_STORES.find((store) => store.id === user.storeId) : undefined
  };
};

const customerAccessAllowed = (req: ApiRequest, customerId: string) => (
  req.userRole !== 'customer' || req.user?.customerId === customerId
);

type LoginAttempt = { attempts: number; resetAt: number };
const loginAttempts = new Map<string, LoginAttempt>();
const loginWindowMs = 15 * 60 * 1000;
const loginAttemptLimit = 8;

const loginKey = (req: Request, email: string) => `${req.ip || req.socket.remoteAddress || 'unknown'}:${email}`;

const loginBlocked = (key: string) => {
  const entry = loginAttempts.get(key);
  if (!entry) return false;
  if (entry.resetAt <= Date.now()) {
    loginAttempts.delete(key);
    return false;
  }
  return entry.attempts >= loginAttemptLimit;
};

const registerFailedLogin = (key: string) => {
  const current = loginAttempts.get(key);
  if (!current || current.resetAt <= Date.now()) {
    loginAttempts.set(key, { attempts: 1, resetAt: Date.now() + loginWindowMs });
    return;
  }
  current.attempts += 1;
};

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'treuepass-api',
    mode: 'live',
    setupRequired: INITIAL_STORES.length === 0,
    dataFile: path.basename(liveDataFile),
    timestamp: new Date().toISOString()
  });
});

app.get('/api/public/setup-status', (_req, res) => {
  res.json({
    data: {
      initialized: INITIAL_STORES.length > 0,
      setupTokenConfigured: Boolean(process.env.SETUP_TOKEN?.trim()),
      accountsReady: users.some((user) => user.role === 'platform-admin') && users.some((user) => user.role === 'merchant-owner'),
      smtpConfigured: smtpConfigurationSummary().configured
    }
  });
});

app.post('/api/public/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const portal = String(req.body?.portal || '') as AuthPortal;
  const storeSlug = String(req.body?.storeSlug || '').trim();
  const key = loginKey(req, email || 'unknown');

  if (!['platform', 'merchant', 'customer'].includes(portal) || !email.includes('@') || !password) {
    return res.status(422).json({
      error: 'invalid_login',
      message: 'Email, password, and a valid portal are required.'
    });
  }

  if (loginBlocked(key)) {
    return res.status(429).json({
      error: 'login_rate_limited',
      message: 'Too many sign-in attempts. Please wait 15 minutes and try again.'
    });
  }

  const requestedStore = portal === 'customer' && storeSlug
    ? INITIAL_STORES.find((store) => store.registrationSlug === storeSlug)
    : undefined;
  if (portal === 'customer' && storeSlug && !requestedStore) {
    return res.status(422).json({
      error: 'invalid_store_code',
      message: 'The store code is not valid.'
    });
  }

  const matchingUsers = users.filter((item) => (
    item.active &&
    item.email.toLowerCase() === email &&
    portalAllowsRole(portal, item.role) &&
    (!requestedStore || item.storeId === requestedStore.id)
  ));
  if (portal === 'customer' && !storeSlug && matchingUsers.length > 1) {
    return res.status(422).json({
      error: 'store_code_required',
      message: 'Enter the store code to choose the correct customer account.'
    });
  }
  const user = matchingUsers[0];

  if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    registerFailedLogin(key);
    return res.status(401).json({
      error: 'invalid_credentials',
      message: 'Email or password is incorrect for this portal.'
    });
  }

  loginAttempts.delete(key);
  user.lastLoginAt = nowIso();
  const payload = authenticatedPayload(user);
  persistLiveData();
  return res.json({ status: 'authenticated', data: payload });
});

app.post('/api/public/setup', (req, res) => {
  const setupToken = process.env.SETUP_TOKEN?.trim();

  if (!setupToken) {
    return res.status(503).json({
      error: 'setup_token_not_configured',
      message: 'SETUP_TOKEN must be configured on the host before first-run setup.'
    });
  }

  if (String(req.header('x-setup-token') || '') !== setupToken) {
    return res.status(401).json({
      error: 'invalid_setup_token',
      message: 'The setup token is invalid.'
    });
  }

  if (users.length > 0) {
    return res.status(409).json({
      error: 'already_initialized',
      message: 'Administrator accounts already exist. Use the sign-in page.'
    });
  }

  const storeName = String(req.body?.storeName || '').trim();
  const ownerName = String(req.body?.ownerName || '').trim();
  const ownerEmail = String(req.body?.ownerEmail || '').trim().toLowerCase();
  const category = String(req.body?.category || '').trim();
  const city = String(req.body?.city || '').trim();
  const brandColor = String(req.body?.brandColor || '#155EEF').trim();
  const ownerPassword = String(req.body?.ownerPassword || '');
  const adminName = String(req.body?.adminName || '').trim();
  const adminEmail = String(req.body?.adminEmail || '').trim().toLowerCase();
  const adminPassword = String(req.body?.adminPassword || '');

  if (INITIAL_STORES.length === 0 && (storeName.length < 2 || category.length < 2 || city.length < 2)) {
    return res.status(422).json({
      error: 'invalid_setup',
      message: 'Store name, category, and city are required for first-run setup.'
    });
  }

  if (ownerName.length < 2 || !ownerEmail.includes('@') || adminName.length < 2 || !adminEmail.includes('@')) {
    return res.status(422).json({
      error: 'invalid_account_setup',
      message: 'Owner and platform administrator names and email addresses are required.'
    });
  }

  const ownerPasswordError = passwordProblem(ownerPassword);
  const adminPasswordError = passwordProblem(adminPassword);
  if (ownerPasswordError || adminPasswordError) {
    return res.status(422).json({
      error: 'invalid_password',
      message: ownerPasswordError || adminPasswordError
    });
  }

  let store = INITIAL_STORES[0];
  let campaign = store ? tenantCampaign(store.id) : undefined;
  const suffix = Date.now();

  if (!store) {
    const slug = storeName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slug) {
      return res.status(422).json({
        error: 'invalid_store_slug',
        message: 'The store name cannot be converted into a valid registration slug.'
      });
    }

    const storeId = `store-${slug}`;
    store = {
      id: storeId,
      name: storeName,
      category,
      status: 'active',
      city,
      address: city,
      contactEmail: ownerEmail,
      brandColor: /^#[0-9a-fA-F]{6}$/.test(brandColor) ? brandColor : '#155EEF',
      registrationSlug: slug
    };
    campaign = {
      ...INITIAL_CAMPAIGN,
      id: `campaign-${slug}`,
      storeId,
      title: `${storeName} Treuekarte`,
      status: 'active'
    };
    INITIAL_STORES.push(store);
    INITIAL_CAMPAIGNS.push(campaign);
    subscriptions.push({
      id: `sub-${slug}-${suffix}`,
      storeId,
      planId: 'starter',
      status: 'trialing',
      currentPeriodStart: nowIso(),
      currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
    });
  }

  if (!campaign) {
    campaign = {
      ...INITIAL_CAMPAIGN,
      id: `campaign-${store.registrationSlug}`,
      storeId: store.id,
      title: `${store.name} Treuekarte`,
      status: 'active'
    };
    INITIAL_CAMPAIGNS.push(campaign);
  }

  const ownerId = `owner-${store.registrationSlug}-${suffix}`;
  const ownerCredentials = hashPassword(ownerPassword);
  const adminCredentials = hashPassword(adminPassword);
  const ownerUser: AppUser = {
    id: ownerId,
    storeId: store.id,
    role: 'merchant-owner',
    name: ownerName,
    email: ownerEmail,
    ...ownerCredentials,
    active: true,
    createdAt: nowIso()
  };
  const platformUser: AppUser = {
    id: `platform-admin-${suffix}`,
    role: 'platform-admin',
    name: adminName,
    email: adminEmail,
    ...adminCredentials,
    active: true,
    createdAt: nowIso()
  };
  users.push(ownerUser, platformUser);
  INITIAL_STAFF.push({
    id: `staff-${store.registrationSlug}-${suffix}`,
    storeId: store.id,
    userId: ownerId,
    name: ownerName,
    email: ownerEmail,
    role: 'owner',
    permissions: ['campaign:write', 'customers:export', 'staff:manage', 'marketing:send'],
    lastActive: nowIso(),
    active: true
  });
  addAuditLog({
    storeId: store.id,
    actorId: 'setup',
    actorRole: 'platform-admin',
    action: 'first_run_setup_completed',
    targetType: 'store',
    targetId: store.id
  });

  const authentication = authenticatedPayload(ownerUser);
  persistLiveData();
  return res.status(201).json({
    status: 'initialized',
    data: { store, campaign, ownerId, authentication }
  });
});

app.get('/api/public/stores/:slug', (req, res) => {
  const store = INITIAL_STORES.find((item) => item.registrationSlug === req.params.slug);

  if (!store) {
    return res.status(404).json({
      error: 'store_not_found',
      message: 'No public registration page exists for this slug.'
    });
  }

  const campaign = tenantCampaign(store.id);

  res.json({
    data: {
      store,
      campaign,
      registrationUrl: `/join/${store.registrationSlug}`
    }
  });
});

app.post('/api/public/stores/:slug/join', async (req, res) => {
  const store = INITIAL_STORES.find((item) => item.registrationSlug === req.params.slug);

  if (!store) {
    return res.status(404).json({
      error: 'store_not_found',
      message: 'No public registration page exists for this slug.'
    });
  }

  if (store.status !== 'active') {
    return res.status(409).json({
      error: 'store_not_active',
      message: 'This store is not currently accepting new registrations.'
    });
  }

  if (!storeServices(store).customerRegistration) {
    return res.status(409).json({
      error: 'customer_registration_paused',
      message: 'Customer registration is currently paused for this store.'
    });
  }

  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = String(req.body?.phone || '').trim();
  const password = String(req.body?.password || '');
  const marketingConsent = Boolean(req.body?.marketingConsent);

  if (name.length < 2 || !email.includes('@')) {
    return res.status(422).json({
      error: 'invalid_registration',
      message: 'Name and a valid email are required.'
    });
  }

  const passwordError = passwordProblem(password);
  if (passwordError) {
    return res.status(422).json({
      error: 'invalid_password',
      message: passwordError
    });
  }

  if (!emailVerificationReady()) {
    return res.status(503).json({
      error: 'email_not_configured',
      message: 'Customer registration is temporarily unavailable because transactional email is not configured.'
    });
  }

  const existingCustomer = INITIAL_CUSTOMERS.find((customer) => (
    customer.storeId === store.id &&
    customer.email?.toLowerCase() === email
  ));

  if (existingCustomer) {
    return res.status(409).json({
      error: 'already_member',
      message: 'This email is already a member of this store.',
      data: {
        customerId: existingCustomer.id,
        emailVerified: existingCustomer.emailVerified
      }
    });
  }

  const token = `verify-${randomBytes(24).toString('base64url')}`;
  const timestamp = nowIso();
  const credentials = hashPassword(password);
  const registration: CustomerRegistration = {
    id: `reg-${Date.now()}`,
    storeId: store.id,
    name,
    email,
    phone: phone || undefined,
    marketingConsent,
    status: 'pending_email_verification',
    verificationToken: token,
    requestedAt: timestamp,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    ...credentials
  };
  customerRegistrations.unshift(registration);
  const emailDelivery = queueEmail({
    storeId: store.id,
    recipientHint: emailHint(email),
    recipientEmail: email,
    template: 'customer_verification'
  });
  await sendQueuedEmail(emailDelivery, verificationEmail(store, name, token));
  addAuditLog({
    storeId: store.id,
    actorId: 'public',
    actorRole: 'public',
    action: 'customer_registration_requested',
    targetType: 'registration',
    targetId: registration.id
  });

  if (emailDelivery.status !== 'sent') {
    return res.status(503).json({
      error: 'email_delivery_failed',
      message: 'We could not send the verification email. Please try again later.',
      data: { emailDelivery: publicEmailDelivery(emailDelivery) }
    });
  }

  return res.status(202).json({
    status: 'verification_required',
    mode: 'live',
    message: 'Registration accepted. Complete email verification to activate the loyalty card.',
    data: {
      registration: publicCustomerRegistration(registration),
      emailDelivery: publicEmailDelivery(emailDelivery)
    }
  });
});

app.post('/api/public/store-registrations', (req, res) => {
  const storeName = String(req.body?.storeName || '').trim();
  const ownerName = String(req.body?.ownerName || '').trim();
  const ownerEmail = String(req.body?.ownerEmail || '').trim().toLowerCase();
  const category = String(req.body?.category || '').trim();
  const city = String(req.body?.city || '').trim();

  if (storeName.length < 2 || ownerName.length < 2 || !ownerEmail.includes('@') || category.length < 2) {
    return res.status(422).json({
      error: 'invalid_store_registration',
      message: 'Store name, owner name, owner email, and category are required.'
    });
  }

  const slug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const exists = INITIAL_STORES.some((store) => store.registrationSlug === slug || store.contactEmail.toLowerCase() === ownerEmail);

  if (exists) {
    return res.status(409).json({
      error: 'store_registration_conflict',
      message: 'A store with this slug or owner email already exists.'
    });
  }

  const registration: StoreRegistration = {
    id: `store-reg-${Date.now()}`,
    storeName,
    ownerName,
    ownerEmail,
    category,
    city: city || 'Unbekannt',
    status: 'pending_email_verification',
    verificationToken: `verify-store-${slug}-${Date.now()}`,
    requestedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  };
  storeRegistrations.unshift(registration);
  const emailDelivery = queueEmail({
    recipientHint: emailHint(ownerEmail),
    recipientEmail: ownerEmail,
    template: 'owner_verification'
  });
  addAuditLog({
    actorId: 'public',
    actorRole: 'public',
    action: 'store_registration_requested',
    targetType: 'registration',
    targetId: registration.id
  });

  res.status(202).json({
    status: 'verification_required',
    mode: 'live',
    message: 'Store registration accepted. A platform administrator can review and create the tenant.',
    data: {
      registration,
      verificationUrl: `/verify-store/${registration.verificationToken}`,
      emailDelivery
    }
  });
});

app.get('/api/public/verify-email/:token', (req, res) => {
  const registration = customerRegistrations.find((item) => item.verificationToken === req.params.token);

  if (!registration) {
    return res.status(404).json({
      error: 'invalid_token',
      message: 'The verification token is invalid or was not issued by this system.'
    });
  }

  const expiresAt = Date.parse(registration.expiresAt);
  if (!Number.isNaN(expiresAt) && expiresAt < Date.now()) {
    registration.status = 'expired';
    addAuditLog({
      storeId: registration.storeId,
      actorId: 'public',
      actorRole: 'public',
      action: 'customer_verification_expired',
      targetType: 'registration',
      targetId: registration.id
    });
    return res.status(410).json({
      error: 'expired_token',
      message: 'The verification link has expired. A resend flow is required.'
    });
  }

  if (registration.status === 'expired') {
    return res.status(410).json({
      error: 'expired_token',
      message: 'The verification link has expired. A resend flow is required.'
    });
  }

  if (registration.status === 'verified') {
    return res.status(200).json({
      status: 'already_verified',
      message: 'This registration was already verified. No duplicate card was created.',
      data: publicCustomerRegistration(registration)
    });
  }

  const campaign = tenantCampaign(registration.storeId);
  if (!campaign) {
    return res.status(409).json({
      error: 'campaign_not_available',
      message: 'No active loyalty campaign is available for this store.'
    });
  }

  if (!registration.passwordHash || !registration.passwordSalt) {
    return res.status(409).json({
      error: 'password_setup_required',
      message: 'This older registration has no password. Start a new registration to create a customer account.'
    });
  }

  if (users.some((user) => user.role === 'customer' && user.storeId === registration.storeId && user.email.toLowerCase() === registration.email.toLowerCase())) {
    return res.status(409).json({
      error: 'customer_account_exists',
      message: 'A customer account already exists for this email and store.'
    });
  }

  registration.status = 'verified';
  registration.verifiedAt = nowIso();
  const customerId = `customer-${Date.now()}`;
  const customer: Customer = {
    id: customerId,
    storeId: registration.storeId,
    name: registration.name,
    code: `TP-${randomBytes(4).toString('hex').toUpperCase()}`,
    stamps: 0,
    maxStamps: campaign.totalStamps,
    totalRedemptions: 0,
    totalVisits: 0,
    lastVisit: registration.verifiedAt,
    rewardName: campaign.reward,
    joinedAt: registration.verifiedAt,
    emailVerified: true,
    marketingConsent: registration.marketingConsent,
    walletSyncStatus: 'pending',
    email: registration.email,
    phone: registration.phone
  };
  const account: LoyaltyAccount = {
    id: `acct-${customerId}`,
    storeId: registration.storeId,
    customerId,
    campaignId: campaign.id || 'campaign-template',
    unit: campaign.type === 'points' ? 'point' : 'stamp',
    balance: 0,
    lifetimeEarned: 0,
    lifetimeRedeemed: 0,
    walletSyncStatus: 'pending',
    updatedAt: registration.verifiedAt
  };
  registration.customerId = customerId;
  INITIAL_CUSTOMERS.unshift(customer);
  users.push({
    id: `user-${customerId}`,
    storeId: registration.storeId,
    customerId,
    role: 'customer',
    name: customer.name,
    email: registration.email,
    passwordHash: registration.passwordHash,
    passwordSalt: registration.passwordSalt,
    active: true,
    createdAt: registration.verifiedAt
  });
  loyaltyAccounts.unshift(account);
  INITIAL_TRANSACTIONS.unshift({
    id: `tx-registration-${Date.now()}`,
    storeId: registration.storeId,
    customerName: customer.name,
    customerId,
    customerInitials: customer.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    action: 'Mitgliedschaft aktiviert',
    value: 'Neu',
    date: new Date().toLocaleDateString('de-DE'),
    time: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
    status: 'Erfolgreich',
    type: 'register'
  });
  const walletJob = queueWalletSync({
    storeId: registration.storeId,
    customerId,
    accountId: account.id,
    reason: 'registration'
  });
  addAuditLog({
    storeId: registration.storeId,
    actorId: 'public',
    actorRole: 'public',
    action: 'customer_email_verified',
    targetType: 'registration',
    targetId: registration.id
  });

  res.json({
    status: 'verified',
    mode: 'live',
    message: 'Email verified. The member card and loyalty account are active.',
    data: {
      ...publicCustomerRegistration(registration),
      customer,
      account,
      walletJob
    }
  });
});

app.post('/api/public/registration-verifications/resend', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const storeSlug = String(req.body?.storeSlug || '').trim();
  const store = storeSlug ? INITIAL_STORES.find((item) => item.registrationSlug === storeSlug) : undefined;

  if (!email.includes('@')) {
    return res.status(422).json({
      error: 'invalid_resend_request',
      message: 'A valid email is required to resend verification.'
    });
  }

  if (!emailVerificationReady()) {
    return res.status(503).json({
      error: 'email_not_configured',
      message: 'Verification email is temporarily unavailable because transactional email is not configured.'
    });
  }

  const registration = customerRegistrations.find((item) => (
    item.email.toLowerCase() === email &&
    (!store || item.storeId === store.id) &&
    item.status !== 'verified'
  ));

  if (!registration) {
    return res.status(404).json({
      error: 'registration_not_found',
      message: 'No pending or expired registration exists for this email.'
    });
  }

  const registrationStore = INITIAL_STORES.find((item) => item.id === registration.storeId);
  if (!registrationStore) {
    return res.status(409).json({
      error: 'store_not_found',
      message: 'The store for this registration no longer exists.'
    });
  }

  registration.status = 'pending_email_verification';
  registration.verificationToken = `verify-${randomBytes(24).toString('base64url')}`;
  registration.requestedAt = nowIso();
  registration.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const emailDelivery = queueEmail({
    storeId: registration.storeId,
    recipientHint: emailHint(registration.email),
    recipientEmail: registration.email,
    template: 'verification_resend'
  });
  await sendQueuedEmail(emailDelivery, verificationEmail(registrationStore, registration.name, registration.verificationToken, true));
  addAuditLog({
    storeId: registration.storeId,
    actorId: 'public',
    actorRole: 'public',
    action: 'customer_verification_resent',
    targetType: 'registration',
    targetId: registration.id
  });

  if (emailDelivery.status !== 'sent') {
    return res.status(503).json({
      error: 'email_delivery_failed',
      message: 'We could not send the verification email. Please try again later.',
      data: { emailDelivery: publicEmailDelivery(emailDelivery) }
    });
  }

  return res.status(202).json({
    status: 'verification_required',
    mode: 'live',
    message: 'Verification email was queued again.',
    data: {
      registration: publicCustomerRegistration(registration),
      emailDelivery: publicEmailDelivery(emailDelivery)
    }
  });
});

app.post('/api/public/privacy-requests', async (req, res) => {
  const storeSlug = String(req.body?.storeSlug || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const type = String(req.body?.type || 'data_export') as PrivacyRequest['type'];
  const store = INITIAL_STORES.find((item) => item.registrationSlug === storeSlug);

  if (!store || !email.includes('@') || !['data_export', 'delete_account', 'marketing_opt_out'].includes(type)) {
    return res.status(422).json({
      error: 'invalid_privacy_request',
      message: 'Store slug, valid email, and supported request type are required.'
    });
  }

  const customer = INITIAL_CUSTOMERS.find((item) => item.storeId === store.id && item.email?.toLowerCase() === email);

  if (!customer) {
    return res.status(404).json({
      error: 'customer_not_found',
      message: 'No customer account exists for this email in the selected store.'
    });
  }

  if (!storeServices(store).privacyRequests) {
    return res.status(409).json({
      error: 'privacy_requests_paused',
      message: 'Privacy requests are currently paused for this store.'
    });
  }

  if (!smtpConfigurationSummary().configured) {
    return res.status(503).json({
      error: 'email_not_configured',
      message: 'Privacy requests are temporarily unavailable because transactional email is not configured.'
    });
  }

  const requestedAt = nowIso();
  const privacyRequest: PrivacyRequest = {
    id: `privacy-${Date.now()}-${privacyRequests.length + 1}`,
    storeId: store.id,
    customerEmailHint: emailHint(email),
    type,
    status: 'verification_required',
    verificationToken: `privacy-${store.registrationSlug}-${Date.now()}`,
    requestedAt,
    dueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
  };

  privacyRequests.unshift(privacyRequest);
  const emailDelivery = queueEmail({
    storeId: store.id,
    recipientHint: emailHint(email),
    recipientEmail: email,
    template: 'privacy_request'
  });
  await sendQueuedEmail(emailDelivery, simpleEmail(
    `Datenschutzanfrage bei ${store.name}`,
    `Hallo ${customer.name},\n\nWir haben deine Anfrage (${type}) erhalten und bearbeiten sie nach Bestaetigung gemaess unserer Datenschutzprozesse.`
  ));
  addAuditLog({
    storeId: store.id,
    actorId: 'public',
    actorRole: 'public',
    action: 'privacy_request_received',
    targetType: 'privacy_request',
    targetId: privacyRequest.id
  });

  if (emailDelivery.status !== 'sent') {
    return res.status(503).json({
      error: 'email_delivery_failed',
      message: 'We could not send the privacy request confirmation. Please try again later.',
      data: { emailDelivery: publicEmailDelivery(emailDelivery) }
    });
  }

  return res.status(202).json({
    status: 'verification_required',
    mode: 'live',
    message: 'Privacy request received. Customer verification is required before processing.',
    data: {
      privacyRequest,
      emailDelivery: publicEmailDelivery(emailDelivery)
    }
  });
});

app.post(stripeWebhookPath, express.raw({ type: 'application/json' }), (req, res) => {
  try {
    const payload = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    const event = verifyStripeWebhook(payload, req.header('stripe-signature'));
    const result = processStripeWebhook(event);

    res.status(200).json({
      received: true,
      duplicate: result.duplicate,
      handled: result.handled
    });
  } catch (error) {
    const status = error instanceof BillingProviderError ? error.status : 400;
    const message = error instanceof Error ? error.message : 'Stripe webhook could not be processed.';
    res.status(status).json({
      error: 'stripe_webhook_rejected',
      message
    });
  }
});

app.use('/api', resolveContext);

app.post('/api/auth/logout', (req: ApiRequest, res) => {
  const index = authSessions.findIndex((session) => session.id === req.sessionId);
  if (index >= 0) authSessions.splice(index, 1);
  return res.json({ status: 'signed_out' });
});

app.post('/api/auth/change-password', (req: ApiRequest, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  const problem = passwordProblem(newPassword);

  if (!req.user || !verifyPassword(currentPassword, req.user.passwordHash, req.user.passwordSalt)) {
    return res.status(401).json({
      error: 'current_password_invalid',
      message: 'The current password is incorrect.'
    });
  }

  if (problem) {
    return res.status(422).json({
      error: 'invalid_password',
      message: problem
    });
  }

  Object.assign(req.user, hashPassword(newPassword));
  for (let index = authSessions.length - 1; index >= 0; index -= 1) {
    if (authSessions[index]!.userId === req.user.id && authSessions[index]!.id !== req.sessionId) {
      authSessions.splice(index, 1);
    }
  }
  addAuditLog({
    storeId: req.user.storeId,
    actorId: req.user.id,
    actorRole: req.user.role,
    action: 'password_changed',
    targetType: 'store',
    targetId: req.user.storeId || req.user.id
  });
  return res.json({ status: 'password_changed', message: 'Password changed. Other active sessions were signed out.' });
});

app.get('/api/me', (req: ApiRequest, res) => {
  const store = INITIAL_STORES.find((item) => item.id === req.tenantId);

  res.json({
    role: req.userRole,
    userId: req.userId,
    user: req.user ? publicUser(req.user) : undefined,
    tenant: store,
    permissions:
      req.userRole === 'merchant-staff'
        ? ['scanner:use', 'purchase:create', 'reward:redeem']
        : req.userRole === 'customer'
          ? ['pass:read', 'wallet:issue']
          : req.userRole === 'platform-admin'
            ? ['platform:read', 'stores:read', 'email:manage', 'wallet:manage']
            : ['campaign:write', 'customers:read', 'transactions:read', 'staff:read', 'marketing:read']
  });
});

app.get('/api/platform/stores', requireRole(['platform-admin']), (_req, res) => {
  res.json({
    data: INITIAL_STORES,
    meta: {
      total: INITIAL_STORES.length
    }
  });
});

app.get('/api/platform/email/config', requireRole(['platform-admin']), (_req, res) => {
  res.json({ data: smtpConfigurationSummary() });
});

app.post('/api/platform/email/test', requireRole(['platform-admin']), async (req: ApiRequest, res) => {
  const recipientEmail = String(req.body?.recipientEmail || '').trim().toLowerCase();
  if (!recipientEmail.includes('@')) {
    return res.status(422).json({
      error: 'invalid_recipient',
      message: 'A valid recipient email address is required.'
    });
  }

  if (!smtpConfigurationSummary().configured) {
    return res.status(503).json({
      error: 'email_not_configured',
      message: 'SMTP is not configured. Add the SMTP settings on the host, then restart the app.'
    });
  }

  const delivery = queueEmail({
    recipientHint: emailHint(recipientEmail),
    recipientEmail,
    template: 'platform_test'
  });
  await sendQueuedEmail(delivery, simpleEmail('TreuePass SMTP-Test', 'This is a successful test message from your TreuePass production configuration.'));
  addAuditLog({
    actorId: req.userId || 'platform-admin',
    actorRole: 'platform-admin',
    action: 'smtp_test_requested',
    targetType: 'email_delivery',
    targetId: delivery.id
  });

  if (delivery.status !== 'sent') {
    return res.status(502).json({
      error: 'email_delivery_failed',
      message: 'The SMTP server did not accept the test email. Review the delivery log and host SMTP settings.',
      data: publicEmailDelivery(delivery)
    });
  }

  return res.status(201).json({
    status: 'sent',
    message: 'The SMTP test email was sent.',
    data: publicEmailDelivery(delivery)
  });
});

app.get('/api/platform/production-readiness', requireRole(['platform-admin']), (_req, res) => {
  const billingConfigured = Boolean(stripeConfiguration());
  const walletConfigured = Boolean(appleWalletConfiguration() && googleWalletConfiguration());
  const walletTested = Boolean(walletProviderSmokeEvidence.apple && walletProviderSmokeEvidence.google);
  const smtpConfigured = smtpConfigurationSummary().configured;
  const readiness = INITIAL_PRODUCTION_READINESS.map((item) => {
    if (item.id === 'phase9-billing-provider') {
      return {
        ...item,
        status: stripeWebhookEvidenceAt ? 'ready' as const : billingConfigured ? 'in_progress' as const : 'blocked' as const,
        nextStep: stripeWebhookEvidenceAt
          ? 'A valid Stripe lifecycle webhook was verified and recorded by this runtime.'
          : billingConfigured
            ? 'Send a signed Stripe subscription or invoice webhook to the configured endpoint.'
            : 'Set Stripe provider, secret, webhook secret, and recurring price IDs.'
      };
    }

    if (item.id === 'phase9-wallet-signing') {
      return {
        ...item,
        status: walletTested ? 'ready' as const : walletConfigured ? 'in_progress' as const : 'blocked' as const,
        nextStep: walletTested
          ? 'Apple pkpass signing and Google save-JWT signing have both completed a smoke check.'
          : walletConfigured
            ? 'Run the Apple and Google signing smoke checks from the platform console.'
            : 'Set the Apple signing certificates and Google issuer service-account credentials.'
      };
    }

    if (item.id === 'phase9-mail-queue') {
      return {
        ...item,
        status: smtpConfigured ? 'ready' as const : 'blocked' as const,
        nextStep: smtpConfigured
          ? 'Use the Platform Admin SMTP test and complete one customer verification delivery.'
          : 'Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM_EMAIL on the host.'
      };
    }

    if (item.id === 'phase9-entitlement-middleware') {
      return {
        ...item,
        status: 'ready' as const,
        nextStep: 'Per-user sessions derive the tenant and role server-side; keep the data file backed up for the pilot.'
      };
    }

    return item;
  });
  const totals = readiness.reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});

  res.json({
    data: readiness,
    meta: {
      phase: 9,
      total: readiness.length,
      ready: totals.ready || 0,
      inProgress: totals.in_progress || 0,
      blocked: totals.blocked || 0
    }
  });
});

app.get('/api/platform/production-environment', requireRole(['platform-admin']), (_req, res) => {
  const checks = productionEnvChecks();
  const configured = checks.filter((check) => check.status === 'configured').length;
  const missingRequired = checks.filter((check) => check.required && check.status !== 'configured').length;

  res.json({
    data: checks,
    meta: {
      phase: 9,
      total: checks.length,
      configured,
      missingRequired,
      productionReady: missingRequired === 0
    }
  });
});

app.get('/api/platform/data-migration-dry-run', requireRole(['platform-admin']), (_req, res) => {
  const result = migrationDryRun();
  res.json({ data: result });
});

app.post('/api/platform/wallet-provider-smoke/:provider', requireRole(['platform-admin']), async (req: ApiRequest, res) => {
  const provider = String(req.params.provider) as WalletProvider;
  const pass = walletPasses.find((item) => item.provider === provider);
  const smokeStore = pass ? INITIAL_STORES.find((store) => store.id === pass.storeId) : INITIAL_STORES[0];
  const payload = pass
    ? walletPayloadForPass(pass)
    : smokeStore
      ? {
          serialNumber: `tp-smoke-${provider}-${Date.now()}`,
          membershipCode: 'TP-SMOKE',
          storeId: smokeStore.id,
          storeName: smokeStore.name,
          brandColor: smokeStore.brandColor,
          balance: 0,
          unit: 'stamp' as const
        }
      : undefined;

  if (!['apple', 'google'].includes(provider) || !payload) {
    return res.status(422).json({
      error: 'wallet_smoke_unavailable',
      message: 'Create the first store before running a Wallet smoke check.'
    });
  }

  try {
    if (provider === 'apple') {
      const signedPass = createAppleWalletPass(payload);
      if (signedPass.subarray(0, 2).toString('utf8') !== 'PK') {
        throw new Error('Apple signing did not produce a pkpass ZIP artifact.');
      }
    } else {
      const issued = await createGoogleWalletSaveUrl(payload);
      if (!issued.installUrl.startsWith('https://pay.google.com/gp/v/save/')) {
        throw new Error('Google signing did not produce a valid Save to Wallet URL.');
      }
    }

    const verifiedAt = nowIso();
    walletProviderSmokeEvidence[provider] = verifiedAt;
    addAuditLog({
      storeId: smokeStore?.id,
      actorId: req.userId || 'platform-admin',
      actorRole: 'platform-admin',
      action: `${provider}_wallet_provider_smoke_verified`,
      targetType: 'wallet_pass',
      targetId: pass?.id || smokeStore!.id
    });

    return res.json({
      status: 'verified',
      provider,
      verifiedAt
    });
  } catch (error) {
    return res.status(503).json({
      error: 'wallet_smoke_failed',
      message: error instanceof Error ? error.message : 'Wallet provider smoke check failed.'
    });
  }
});

app.get('/api/platform/go-live-gates', requireRole(['platform-admin']), (_req, res) => {
  const envChecks = productionEnvChecks();
  const missingRequiredEnv = envChecks.some((check) => check.required && check.status !== 'configured');
  const migration = migrationDryRun();
  const walletSigningVerified = Boolean(walletProviderSmokeEvidence.apple && walletProviderSmokeEvidence.google);
  const billingWebhookVerified = Boolean(stripeWebhookEvidenceAt);
  const data = INITIAL_GO_LIVE_GATES.map((gate) => {
    if (gate.id === 'phase10-environment-lock') {
      return {
        ...gate,
        status: missingRequiredEnv ? 'failed' : 'passed',
        evidence: missingRequiredEnv
          ? 'Phase 9 production environment checks are still missing required secrets.'
          : 'All required Phase 9 production environment checks are configured.'
      };
    }

    if (gate.id === 'phase10-data-migration') {
      return {
        ...gate,
        status: migration.status === 'passed' ? 'passed' : 'failed',
        evidence: migration.status === 'passed'
          ? 'A Laravel staging dry-run report matched every source count and reported zero tenant or relation violations.'
          : migration.checks.find((check) => check.status !== 'passed')?.details || 'Laravel staging migration evidence is missing.'
      };
    }

    if (gate.id === 'phase10-billing-webhooks') {
      return {
        ...gate,
        status: billingWebhookVerified ? 'passed' : 'failed',
        evidence: billingWebhookVerified
          ? `A signed Stripe lifecycle webhook was verified at ${stripeWebhookEvidenceAt}.`
          : stripeConfiguration()
            ? 'Stripe is configured, but no signed lifecycle webhook has been verified by this runtime.'
            : 'Stripe provider configuration is incomplete.'
      };
    }

    if (gate.id === 'phase10-wallet-provider') {
      return {
        ...gate,
        status: walletSigningVerified ? 'passed' : 'failed',
        evidence: walletSigningVerified
          ? `Apple and Google Wallet signing smoke checks completed at ${walletProviderSmokeEvidence.apple} and ${walletProviderSmokeEvidence.google}.`
          : appleWalletConfiguration() && googleWalletConfiguration()
            ? 'Wallet credentials are configured, but both provider signing smoke checks have not completed.'
            : 'Apple or Google Wallet credentials are incomplete.'
      };
    }

    return gate;
  });
  const totals = data.reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});

  res.json({
    data,
    meta: {
      phase: 10,
      total: data.length,
      passed: totals.passed || 0,
      warning: totals.warning || 0,
      failed: totals.failed || 0,
      launchAllowed: (totals.failed || 0) === 0
    }
  });
});

app.get('/api/billing/plans', requireRole(['merchant-owner', 'platform-admin']), (_req, res) => {
  res.json({
    data: INITIAL_BILLING_PLANS
  });
});

app.get('/api/billing/subscription', requireRole(['merchant-owner', 'platform-admin']), (req: ApiRequest, res) => {
  const subscription = tenantSubscription(req.tenantId!);
  const plan = tenantPlan(req.tenantId!);
  const customers = tenantCustomers(req.tenantId!);
  const membersUsed = customers.length;
  const staffUsed = INITIAL_STAFF.filter((member) => member.storeId === req.tenantId && member.active).length;

  res.json({
    data: {
      subscription,
      plan,
      usage: {
        membersUsed,
        membersLimit: plan.limits.members,
        staffUsed,
        staffLimit: plan.limits.staff,
        monthlyMarketingEmailsUsed: emailDeliveries.filter((item) => item.storeId === req.tenantId && item.template === 'marketing').length,
        monthlyMarketingEmailsLimit: plan.limits.monthlyMarketingEmails
      }
    }
  });
});

app.post('/api/billing/subscription/change', requireRole(['merchant-owner', 'platform-admin']), async (req: ApiRequest, res) => {
  const planId = String(req.body?.planId || '') as BillingPlan['id'];
  const plan = INITIAL_BILLING_PLANS.find((item) => item.id === planId);

  if (!plan) {
    return res.status(422).json({
      error: 'invalid_plan',
      message: 'Requested plan does not exist.'
    });
  }

  const current = tenantSubscription(req.tenantId!);

  if (stripeConfiguration()) {
    const store = INITIAL_STORES.find((item) => item.id === req.tenantId)!;

    try {
      if (current?.paymentProviderCustomerId) {
        const portal = await createStripePortalSession({
          customerId: current.paymentProviderCustomerId
        });
        addAuditLog({
          storeId: req.tenantId,
          actorId: req.userId || 'unknown',
          actorRole: req.userRole || 'merchant-owner',
          action: 'stripe_billing_portal_created',
          targetType: 'subscription',
          targetId: current.id
        });

        return res.status(202).json({
          status: 'portal_required',
          mode: 'stripe',
          message: `Open the Stripe Billing Portal to change to ${plan.name}; Stripe will confirm the change by webhook.`,
          data: {
            subscription: current,
            plan,
            portalUrl: portal.portalUrl
          }
        });
      }

      const checkout = await createStripeCheckoutSession({
        store,
        plan,
        subscription: current
      });
      addAuditLog({
        storeId: req.tenantId,
        actorId: req.userId || 'unknown',
        actorRole: req.userRole || 'merchant-owner',
        action: 'stripe_checkout_created',
        targetType: 'checkout',
        targetId: checkout.checkoutId
      });

      return res.status(202).json({
        status: 'checkout_required',
        mode: 'stripe',
        message: `Open Stripe Checkout to select ${plan.name}; the subscription will change only after its verified webhook arrives.`,
        data: {
          subscription: current,
          plan,
          checkoutId: checkout.checkoutId,
          checkoutUrl: checkout.checkoutUrl
        }
      });
    } catch (error) {
      const status = error instanceof BillingProviderError ? error.status : 502;
      return res.status(status).json({
        error: 'stripe_billing_portal_failed',
        message: error instanceof Error ? error.message : 'Stripe could not create a billing session.'
      });
    }
  }

  if (!allowsContractFallback()) {
    return res.status(503).json({
      error: 'billing_not_configured',
      message: 'Stripe must be configured before a subscription can be changed.'
    });
  }

  const subscription: TenantSubscription = current || {
    id: `sub-${Date.now()}-${subscriptions.length + 1}`,
    storeId: req.tenantId!,
    planId,
    status: 'active',
    currentPeriodStart: nowIso(),
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
  };

  subscription.planId = plan.id;
  subscription.status = 'active';

  if (!current) {
    subscriptions.unshift(subscription);
  }

  addAuditLog({
    storeId: req.tenantId,
    actorId: req.userId || 'unknown',
    actorRole: req.userRole || 'merchant-owner',
    action: 'subscription_plan_changed',
    targetType: 'subscription',
    targetId: subscription.id
  });

  res.status(202).json({
    status: 'accepted',
    mode: 'manual',
    message: `Subscription changed to ${plan.name}. Connect Stripe before charging customers.`,
    data: {
      subscription,
      plan
    }
  });
});

app.post('/api/billing/checkout-session', requireRole(['merchant-owner', 'platform-admin']), async (req: ApiRequest, res) => {
  const planId = String(req.body?.planId || tenantPlan(req.tenantId!).id) as BillingPlan['id'];
  const plan = INITIAL_BILLING_PLANS.find((item) => item.id === planId);

  if (!plan) {
    return res.status(422).json({
      error: 'invalid_plan',
      message: 'Requested plan does not exist.'
    });
  }

  if (stripeConfiguration()) {
    const store = INITIAL_STORES.find((item) => item.id === req.tenantId)!;

    try {
      const checkout = await createStripeCheckoutSession({
        store,
        plan,
        subscription: tenantSubscription(req.tenantId!)
      });
      addAuditLog({
        storeId: req.tenantId,
        actorId: req.userId || 'unknown',
        actorRole: req.userRole || 'merchant-owner',
        action: 'stripe_checkout_created',
        targetType: 'checkout',
        targetId: checkout.checkoutId
      });

      return res.status(201).json({
        status: 'created',
        mode: 'stripe',
        message: `Stripe Checkout created for ${plan.name} (${money(plan.monthlyPriceCents)}).`,
        data: {
          ...checkout,
          plan
        }
      });
    } catch (error) {
      const status = error instanceof BillingProviderError ? error.status : 502;
      return res.status(status).json({
        error: 'stripe_checkout_failed',
        message: error instanceof Error ? error.message : 'Stripe Checkout could not be created.'
      });
    }
  }

  return res.status(503).json({
    error: 'billing_not_configured',
    message: 'Stripe must be configured before Checkout can be created.'
  });
});

app.post('/api/billing/portal-session', requireRole(['merchant-owner', 'platform-admin']), async (req: ApiRequest, res) => {
  const subscription = tenantSubscription(req.tenantId!);

  if (!stripeConfiguration() || !subscription?.paymentProviderCustomerId) {
    return res.status(503).json({
      error: 'billing_portal_unavailable',
      message: 'A Stripe configuration and a provider-backed customer are required for the Billing Portal.'
    });
  }

  try {
    const portal = await createStripePortalSession({
      customerId: subscription.paymentProviderCustomerId
    });
    addAuditLog({
      storeId: req.tenantId,
      actorId: req.userId || 'unknown',
      actorRole: req.userRole || 'merchant-owner',
      action: 'stripe_billing_portal_created',
      targetType: 'subscription',
      targetId: subscription.id
    });
    return res.status(201).json({
      status: 'created',
      mode: 'stripe',
      data: portal
    });
  } catch (error) {
    const status = error instanceof BillingProviderError ? error.status : 502;
    return res.status(status).json({
      error: 'stripe_billing_portal_failed',
      message: error instanceof Error ? error.message : 'Stripe Billing Portal could not be created.'
    });
  }
});

app.get('/api/billing/invoices', requireRole(['merchant-owner', 'platform-admin']), (req: ApiRequest, res) => {
  const data = invoices.filter((invoice) => invoice.storeId === req.tenantId);

  res.json({
    data,
    meta: {
      total: data.length,
      open: data.filter((invoice) => invoice.status === 'open').length
    }
  });
});

app.get('/api/dashboard', requireRole(['merchant-owner', 'merchant-staff', 'platform-admin']), (req: ApiRequest, res) => {
  const customers = tenantCustomers(req.tenantId!);
  const transactions = tenantTransactions(req.tenantId!);

  res.json({
    stats: {
      ...INITIAL_STATS,
      verifiedMembers: customers.filter((customer) => customer.emailVerified).length,
      trackedPurchases: transactions.filter((tx) => tx.type === 'stamp' || tx.type === 'purchase').length,
      redeemedRewards: transactions.filter((tx) => tx.type === 'reward').length
    },
    recentTransactions: transactions.slice(0, 10)
  });
});

app.get('/api/customers', requireRole(['merchant-owner', 'merchant-staff', 'platform-admin']), (req: ApiRequest, res) => {
  const search = String(req.query.search || '').toLowerCase();
  const data = tenantCustomers(req.tenantId!).filter((customer) => {
    if (!search) return true;
    return (
      customer.name.toLowerCase().includes(search) ||
      customer.code.toLowerCase().includes(search) ||
      Boolean(customer.email?.toLowerCase().includes(search))
    );
  });

  res.json({
    data,
    meta: {
      total: data.length,
      tenantId: req.tenantId
    }
  });
});

app.get('/api/transactions', requireRole(['merchant-owner', 'platform-admin']), (req: ApiRequest, res) => {
  res.json({
    data: tenantTransactions(req.tenantId!),
    meta: {
      tenantId: req.tenantId
    }
  });
});

app.put('/api/store/settings', requireRole(['merchant-owner', 'platform-admin']), async (req: ApiRequest, res) => {
  const store = INITIAL_STORES.find((item) => item.id === req.tenantId);
  const input = req.body as Partial<Store> | undefined;

  if (!store || !input) {
    return res.status(404).json({
      error: 'store_not_found',
      message: 'No store exists for this tenant.'
    });
  }

  const logoUrl = String(input.logoUrl ?? store.logoUrl ?? '').trim();
  const logoIsImageDataUrl = logoUrl.startsWith('data:image/') && logoUrl.length <= 500_000;
  const logoIsRemoteImage = /^https?:\/\/\S+\.(png|jpe?g|webp|gif|svg)(\?\S*)?$/i.test(logoUrl);
  if (logoUrl && !logoIsImageDataUrl && !logoIsRemoteImage) {
    return res.status(422).json({
      error: 'invalid_logo',
      message: 'Logo must be an image upload below 500 KB or a direct image URL.'
    });
  }

  Object.assign(store, {
    name: String(input.name ?? store.name).trim() || store.name,
    category: String(input.category ?? store.category).trim() || store.category,
    city: String(input.city ?? store.city).trim() || store.city,
    address: String(input.address ?? store.address).trim() || store.address,
    contactEmail: String(input.contactEmail ?? store.contactEmail).trim().toLowerCase() || store.contactEmail,
    website: String(input.website ?? store.website ?? '').trim() || undefined,
    brandColor: validHexColor(String(input.brandColor || '')) ? String(input.brandColor) : store.brandColor,
    logoUrl: logoUrl || undefined,
    cardBackgroundColor: validHexColor(String(input.cardBackgroundColor || '')) ? String(input.cardBackgroundColor) : store.cardBackgroundColor,
    cardTextColor: validHexColor(String(input.cardTextColor || '')) ? String(input.cardTextColor) : store.cardTextColor,
    services: {
      customerRegistration: input.services?.customerRegistration ?? store.services?.customerRegistration ?? true,
      emailMarketing: input.services?.emailMarketing ?? store.services?.emailMarketing ?? true,
      walletPasses: input.services?.walletPasses ?? store.services?.walletPasses ?? true,
      customerExports: input.services?.customerExports ?? store.services?.customerExports ?? true,
      privacyRequests: input.services?.privacyRequests ?? store.services?.privacyRequests ?? true
    }
  });

  const walletSyncResults = googleWalletConfiguration() && storeServices(store).walletPasses
    ? await Promise.allSettled(walletPasses
      .filter((pass) => pass.storeId === store.id && pass.provider === 'google' && pass.objectId)
      .map((pass) => {
        const account = loyaltyAccounts.find((item) => item.id === pass.accountId && item.storeId === store.id);
        const customer = INITIAL_CUSTOMERS.find((item) => item.id === pass.customerId && item.storeId === store.id);
        if (!account || !customer) return Promise.resolve(undefined);

        account.walletSyncStatus = 'pending';
        customer.walletSyncStatus = 'pending';
        return processWalletSyncJob(queueWalletSync({
          storeId: store.id,
          customerId: customer.id,
          accountId: account.id,
          reason: 'manual_retry'
        }));
      }))
    : [];
  const syncedWalletPasses = walletSyncResults.filter((result) => (
    result.status === 'fulfilled' && result.value?.status === 'synced'
  )).length;

  addAuditLog({
    storeId: req.tenantId,
    actorId: req.userId || 'unknown',
    actorRole: req.userRole || 'merchant-owner',
    action: 'store_settings_updated',
    targetType: 'store',
    targetId: store.id
  });

  return res.json({
    status: 'saved',
    message: syncedWalletPasses > 0
      ? `Store settings were saved and ${syncedWalletPasses} Google Wallet pass(es) were synced.`
      : 'Store settings were saved.',
    data: store
  });
});

app.get('/api/campaigns/current', requireRole(['merchant-owner', 'merchant-staff', 'platform-admin']), (req: ApiRequest, res) => {
  const campaign = tenantCampaign(req.tenantId!);

  if (!campaign) {
    return res.status(404).json({
      error: 'campaign_not_found',
      message: 'No active campaign exists for this tenant.'
    });
  }

  res.json({
    data: campaign
  });
});

app.put('/api/campaigns/current', requireRole(['merchant-owner', 'platform-admin']), (req: ApiRequest, res) => {
  const campaign = tenantCampaign(req.tenantId!);
  const input = req.body as Partial<CampaignConfig> | undefined;

  if (!campaign || !input) {
    return res.status(404).json({
      error: 'campaign_not_found',
      message: 'No campaign exists for this tenant.'
    });
  }

  const totalStamps = Number(input.totalStamps ?? campaign.totalStamps);
  if (!Number.isInteger(totalStamps) || totalStamps < 1 || totalStamps > 100) {
    return res.status(422).json({
      error: 'invalid_campaign',
      message: 'totalStamps must be an integer between 1 and 100.'
    });
  }

  Object.assign(campaign, {
    title: String(input.title ?? campaign.title).trim() || campaign.title,
    rule: String(input.rule ?? campaign.rule).trim() || campaign.rule,
    reward: String(input.reward ?? campaign.reward).trim() || campaign.reward,
    type: input.type === 'points' ? 'points' : 'stamp',
    status: input.status || campaign.status,
    totalStamps,
    pointsPerEuro: input.type === 'points' ? Number(input.pointsPerEuro ?? campaign.pointsPerEuro ?? 1) : undefined,
    rewardThreshold: input.type === 'points' ? Number(input.rewardThreshold ?? campaign.rewardThreshold ?? totalStamps) : undefined,
    minPurchaseAmount: input.minPurchaseAmount === undefined ? campaign.minPurchaseAmount : Number(input.minPurchaseAmount),
    autoRenew: Boolean(input.autoRenew),
    active: input.active === undefined ? campaign.active : Boolean(input.active),
    primaryColor: /^#[0-9a-fA-F]{6}$/.test(String(input.primaryColor || '')) ? String(input.primaryColor) : campaign.primaryColor,
    secondaryColor: /^#[0-9a-fA-F]{6}$/.test(String(input.secondaryColor || '')) ? String(input.secondaryColor) : campaign.secondaryColor,
    cardImage: String(input.cardImage ?? campaign.cardImage).trim() || campaign.cardImage
  });

  INITIAL_CUSTOMERS
    .filter((customer) => customer.storeId === req.tenantId)
    .forEach((customer) => {
      customer.maxStamps = campaign.totalStamps;
      customer.rewardName = campaign.reward;
    });
  addAuditLog({
    storeId: req.tenantId,
    actorId: req.userId || 'unknown',
    actorRole: req.userRole || 'merchant-owner',
    action: 'campaign_updated',
    targetType: 'store',
    targetId: campaign.id || req.tenantId!
  });

  return res.json({ data: campaign });
});

app.get('/api/marketing/campaigns', requireRole(['merchant-owner', 'platform-admin']), (req: ApiRequest, res) => {
  res.json({
    data: tenantMarketingCampaigns(req.tenantId!)
  });
});

app.post('/api/marketing/campaigns/:campaignId/send', requireRole(['merchant-owner', 'platform-admin']), async (req: ApiRequest, res) => {
  const feature = requireFeature(req.tenantId!, 'marketing');
  const store = INITIAL_STORES.find((item) => item.id === req.tenantId);

  if (!feature.allowed) {
    return res.status(402).json({
      error: 'plan_upgrade_required',
      message: `Marketing is not included in the ${feature.plan.name} plan.`
    });
  }

  if (store && !storeServices(store).emailMarketing) {
    return res.status(409).json({
      error: 'email_marketing_paused',
      message: 'Email marketing is currently paused for this store.'
    });
  }

  const campaign = tenantMarketingCampaigns(req.tenantId!).find((item) => item.id === req.params.campaignId);

  if (!campaign) {
    return res.status(404).json({
      error: 'marketing_campaign_not_found',
      message: 'No marketing campaign exists for this tenant.'
    });
  }

  if (!campaign.consentChecked) {
    return res.status(409).json({
      error: 'consent_check_required',
      message: 'Campaign cannot be sent until consent rules are checked.'
    });
  }

  const recipients = tenantCustomers(req.tenantId!).filter((customer) => customer.emailVerified && customer.marketingConsent && customer.email);

  if (recipients.length === 0) {
    return res.status(409).json({
      error: 'empty_consent_audience',
      message: 'No verified customers with marketing consent are available for this campaign.'
    });
  }

  if (!smtpConfigurationSummary().configured) {
    return res.status(503).json({
      error: 'email_not_configured',
      message: 'Marketing email is unavailable because SMTP is not configured.'
    });
  }

  const deliveries: EmailDelivery[] = [];
  for (const customer of recipients) {
    const delivery = queueEmail({
      storeId: req.tenantId,
      recipientHint: emailHint(customer.email!),
      recipientEmail: customer.email,
      template: 'marketing'
    });
    deliveries.push(await sendQueuedEmail(delivery, simpleEmail(
      `${campaign.title} - ${INITIAL_STORES.find((store) => store.id === req.tenantId)?.name || 'TreuePass'}`,
      `Hallo ${customer.name},\n\n${campaign.title}`
    )));
  }

  addAuditLog({
    storeId: req.tenantId,
    actorId: req.userId || 'unknown',
    actorRole: req.userRole || 'merchant-owner',
    action: 'marketing_campaign_send_queued',
    targetType: 'marketing_campaign',
    targetId: campaign.id
  });

  const failedCount = deliveries.filter((delivery) => delivery.status === 'failed').length;
  return res.status(failedCount ? 207 : 202).json({
    status: failedCount ? 'partially_sent' : 'sent',
    mode: 'live',
    message: failedCount ? 'Some marketing emails could not be delivered.' : 'Marketing campaign sent to verified customers with consent.',
    data: {
      campaign,
      recipientCount: recipients.length,
      deliveries: deliveries.map(publicEmailDelivery)
    }
  });
});

app.get('/api/staff', requireRole(['merchant-owner', 'platform-admin']), (req: ApiRequest, res) => {
  res.json({
    data: INITIAL_STAFF.filter((member) => member.storeId === req.tenantId)
  });
});

app.get('/api/loyalty/accounts/:customerId', requireRole(['merchant-owner', 'merchant-staff', 'platform-admin']), (req: ApiRequest, res) => {
  const account = tenantAccountForCustomer(req.tenantId!, req.params.customerId);

  if (!account) {
    return res.status(404).json({
      error: 'loyalty_account_not_found',
      message: 'No loyalty account exists for this customer in the selected tenant.'
    });
  }

  res.json({
    data: account,
    ledger: ledgerEntries.filter((entry) => entry.accountId === account.id).slice(-10).reverse()
  });
});

app.get('/api/customer/pass/:customerId', requireRole(['customer', 'merchant-owner', 'merchant-staff', 'platform-admin']), (req: ApiRequest, res) => {
  if (!customerAccessAllowed(req, req.params.customerId)) {
    return res.status(403).json({
      error: 'customer_scope_forbidden',
      message: 'Customers can only access their own loyalty card.'
    });
  }

  const customer = tenantCustomers(req.tenantId!).find((item) => item.id === req.params.customerId);

  if (!customer) {
    return res.status(404).json({
      error: 'customer_not_found',
      message: 'No customer exists for this tenant.'
    });
  }

  const account = tenantAccountForCustomer(req.tenantId!, customer.id);
  const passes = walletPasses.filter((pass) => pass.storeId === req.tenantId && pass.customerId === customer.id);

  res.json({
    data: {
      customer,
      account,
      passes,
      qrPayload: {
        type: 'membership',
        membershipId: customer.code,
        storeId: req.tenantId
      }
    }
  });
});

app.post('/api/customer/wallet-passes/:provider', requireRole(['customer', 'merchant-owner', 'platform-admin']), async (req: ApiRequest, res) => {
  const provider = String(req.params.provider) as WalletProvider;
  const customerId = String(req.body?.customerId || '');

  if (!customerAccessAllowed(req, customerId)) {
    return res.status(403).json({
      error: 'customer_scope_forbidden',
      message: 'Customers can only issue a Wallet pass for their own loyalty card.'
    });
  }

  if (!['apple', 'google'].includes(provider)) {
    return res.status(422).json({
      error: 'unsupported_wallet_provider',
      message: 'Wallet provider must be apple or google.'
    });
  }

  const walletFeature = requireFeature(req.tenantId!, 'walletPasses');
  const store = INITIAL_STORES.find((item) => item.id === req.tenantId);
  if (!store) {
    return res.status(404).json({
      error: 'store_not_found',
      message: 'No store exists for this tenant.'
    });
  }

  if (!walletFeature.allowed) {
    return res.status(402).json({
      error: 'plan_upgrade_required',
      message: `Wallet passes are not included in the ${walletFeature.plan.name} plan.`
    });
  }

  if (store && !storeServices(store).walletPasses) {
    return res.status(409).json({
      error: 'wallet_passes_paused',
      message: 'Wallet passes are currently paused for this store.'
    });
  }

  if ((provider === 'apple' && !appleWalletConfiguration()) || (provider === 'google' && !googleWalletConfiguration())) {
    return res.status(503).json({
      error: 'wallet_provider_not_configured',
      message: `${walletProviderName(provider)} credentials must be configured before a pass can be issued.`
    });
  }

  const customer = tenantCustomers(req.tenantId!).find((item) => item.id === customerId);

  if (!customer) {
    return res.status(404).json({
      error: 'customer_not_found',
      message: 'No customer exists for this tenant.'
    });
  }

  if (!customer.emailVerified) {
    return res.status(409).json({
      error: 'email_verification_required',
      message: 'Customer email must be verified before a wallet pass can be issued.'
    });
  }

  const account = tenantAccountForCustomer(req.tenantId!, customer.id);

  if (!account) {
    return res.status(404).json({
      error: 'loyalty_account_not_found',
      message: 'No loyalty account exists for this customer.'
    });
  }

  const existing = walletPasses.find((pass) => pass.storeId === req.tenantId && pass.customerId === customer.id && pass.provider === provider);
  const issuedAt = nowIso();
  const newPassId = `pass-${provider}-${Date.now()}-${walletPasses.length + 1}`;
  const pass = existing || {
    id: newPassId,
    storeId: req.tenantId!,
    customerId: customer.id,
    accountId: account.id,
    provider,
    status: 'issued',
    serialNumber: `tp-${req.tenantId}-${customer.id}-${provider}`,
    installUrl: provider === 'apple'
      ? `/api/wallet-passes/${newPassId}/download`
      : '',
    lastIssuedAt: issuedAt,
    ...(provider === 'apple'
      ? { passTypeIdentifier: `pass.example.treuepass.${req.tenantId}` }
      : {})
  } satisfies WalletPass;
  const providerPayload: WalletPassPayload = {
    serialNumber: pass.serialNumber,
    membershipCode: customer.code,
    storeId: store.id,
    storeName: store.name,
    brandColor: store.cardBackgroundColor || store.brandColor,
    logoUrl: store.logoUrl,
    balance: account.balance,
    balanceGoal: customer.maxStamps,
    unit: account.unit
  };
  let mode = provider === 'apple' ? 'apple-wallet' : 'google-wallet';
  let message = `${walletProviderName(provider)} pass ${existing ? 'already exists' : 'issued'}.`;

  try {
    if (provider === 'apple') {
      // Sign once during issuance so a bad production certificate fails before an install URL is returned.
      createAppleWalletPass(providerPayload);
      pass.passTypeIdentifier = appleWalletConfiguration()!.passTypeIdentifier;
      pass.installUrl = appleDownloadUrl(pass.id);
      mode = 'apple-wallet';
      message = `Signed Apple Wallet pass ${existing ? 're-issued' : 'issued'} with a 10-minute download link.`;
    } else {
      const issued = await createGoogleWalletSaveUrl(providerPayload);
      pass.objectId = issued.objectId;
      pass.installUrl = issued.installUrl;
      mode = 'google-wallet';
      message = `Google Wallet pass ${existing ? 're-issued' : 'issued'} and synchronized with Google before creating the Save URL.`;
    }
  } catch (error) {
    return res.status(502).json({
      error: 'wallet_pass_generation_failed',
      message: error instanceof Error ? error.message : 'Wallet pass generation failed.'
    });
  }

  pass.status = pass.status === 'revoked' ? 'issued' : pass.status;
  pass.lastIssuedAt = issuedAt;

  if (!existing) {
    walletPasses.unshift(pass);
  }

  const walletJob = queueWalletSync({
    storeId: req.tenantId!,
    customerId: customer.id,
    accountId: account.id,
    reason: 'pass_issued'
  });
  customer.walletSyncStatus = 'pending';
  addAuditLog({
    storeId: req.tenantId,
    actorId: req.userId || customer.id,
    actorRole: req.userRole || 'customer',
    action: `${provider}_wallet_pass_issued`,
    targetType: 'wallet_pass',
    targetId: pass.id
  });

  res.status(existing ? 200 : 201).json({
    status: existing ? 'already_issued' : 'issued',
    mode,
    message,
    data: {
      pass,
      walletJob
    }
  });
});

app.get('/api/wallet-passes/:passId/download', (req, res) => {
  const pass = walletPasses.find((item) => item.id === req.params.passId);

  if (!pass) {
    return res.status(404).json({
      error: 'wallet_pass_not_found',
      message: 'No wallet pass exists with this id.'
    });
  }

  if (pass.provider === 'google' && googleWalletConfiguration()) {
    return res.redirect(302, pass.installUrl);
  }

  if (pass.provider === 'apple' && appleWalletConfiguration()) {
    const token = typeof req.query.token === 'string' ? req.query.token : undefined;

    if (!hasValidAppleDownloadToken(pass.id, token)) {
      return res.status(401).json({
        error: 'wallet_download_token_invalid',
        message: 'A valid, unexpired Apple Wallet download token is required.'
      });
    }

    const payload = walletPayloadForPass(pass);

    if (!payload) {
      return res.status(404).json({
        error: 'wallet_pass_source_not_found',
        message: 'The customer, account, or store backing this pass no longer exists.'
      });
    }

    try {
      const signedPass = createAppleWalletPass(payload);
      res.type('application/vnd.apple.pkpass');
      res.attachment(`${pass.serialNumber}.pkpass`);
      return res.send(signedPass);
    } catch (error) {
      return res.status(502).json({
        error: 'wallet_pass_generation_failed',
        message: error instanceof Error ? error.message : 'Apple Wallet pass could not be generated.'
      });
    }
  }

  return res.status(503).json({
    error: 'wallet_provider_not_configured',
    message: `${walletProviderName(pass.provider)} credentials are not configured.`
  });
});

app.post('/api/wallet/webhooks/:provider', requireRole(['platform-admin']), (req, res) => {
  const provider = String(req.params.provider) as WalletProvider;
  const serialNumber = String(req.body?.serialNumber || '');
  const event = String(req.body?.event || 'pass_installed');

  if (!['apple', 'google'].includes(provider) || !serialNumber) {
    return res.status(422).json({
      error: 'invalid_wallet_webhook',
      message: 'Provider and serial number are required.'
    });
  }

  const pass = walletPasses.find((item) => item.provider === provider && item.serialNumber === serialNumber);

  if (!pass) {
    return res.status(404).json({
      error: 'wallet_pass_not_found',
      message: 'No pass exists for this provider serial number.'
    });
  }

  if (event === 'pass_revoked') {
    pass.status = 'revoked';
    pass.revokedAt = nowIso();
  } else {
    pass.status = 'installed';
    pass.lastSyncedAt = nowIso();
  }

  addAuditLog({
    storeId: pass.storeId,
    actorId: provider,
    actorRole: 'platform-admin',
    action: `wallet_webhook_${event}`,
    targetType: 'wallet_pass',
    targetId: pass.id
  });

  res.json({
    status: 'accepted',
    mode: 'live',
    message: 'Wallet webhook accepted.',
    data: pass
  });
});

app.get('/api/reports/summary', requireRole(['merchant-owner', 'platform-admin']), (req: ApiRequest, res) => {
  res.json({
    data: buildReportSummary(req.tenantId!)
  });
});

app.get('/api/exports', requireRole(['merchant-owner', 'platform-admin']), (req: ApiRequest, res) => {
  const data = exportJobs.filter((job) => job.storeId === req.tenantId);

  res.json({
    data,
    meta: {
      total: data.length,
      ready: data.filter((job) => job.status === 'ready').length
    }
  });
});

app.post('/api/exports/customers', requireRole(['merchant-owner', 'platform-admin']), (req: ApiRequest, res) => {
  const feature = requireFeature(req.tenantId!, 'exports');
  const store = INITIAL_STORES.find((item) => item.id === req.tenantId);

  if (!feature.allowed) {
    return res.status(402).json({
      error: 'plan_upgrade_required',
      message: `Exports are not included in the ${feature.plan.name} plan.`
    });
  }

  if (store && !storeServices(store).customerExports) {
    return res.status(409).json({
      error: 'customer_exports_paused',
      message: 'Customer exports are currently paused for this store.'
    });
  }

  const format = String(req.body?.format || 'csv') as ExportJob['format'];

  if (!['csv', 'xlsx', 'pdf'].includes(format)) {
    return res.status(422).json({
      error: 'invalid_export_format',
      message: 'Export format must be csv, xlsx, or pdf.'
    });
  }

  const rows = tenantCustomers(req.tenantId!);
  const exportId = `export-${Date.now()}-${exportJobs.length + 1}`;
  const job: ExportJob = {
    id: exportId,
    storeId: req.tenantId!,
    requestedBy: req.userId || 'unknown',
    type: 'customers',
    status: 'ready',
    format,
    rowCount: rows.length,
    createdAt: nowIso(),
    readyAt: nowIso(),
    downloadUrl: `/api/exports/${exportId}/download`
  };

  exportJobs.unshift(job);
  addAuditLog({
    storeId: req.tenantId,
    actorId: req.userId || 'unknown',
    actorRole: req.userRole || 'merchant-owner',
    action: 'customer_export_requested',
    targetType: 'export',
    targetId: job.id
  });

  res.status(202).json({
    status: 'ready',
    mode: 'live',
    message: 'Customer export is ready for download.',
    data: job
  });
});

app.get('/api/exports/:jobId/download', requireRole(['merchant-owner', 'platform-admin']), (req: ApiRequest, res) => {
  const job = exportJobs.find((item) => item.id === req.params.jobId && item.storeId === req.tenantId);

  if (!job) {
    return res.status(404).json({
      error: 'export_not_found',
      message: 'No export exists for this tenant.'
    });
  }

  if (job.format !== 'csv') {
    return res.status(409).json({
      error: 'export_format_not_ready',
      message: 'Only CSV exports are available in this deployment.'
    });
  }

  const escapeCsv = (value: string | number | boolean | undefined) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const rows = tenantCustomers(req.tenantId!).map((customer) => [
    customer.id,
    customer.name,
    customer.email,
    customer.code,
    customer.stamps,
    customer.maxStamps,
    customer.totalVisits,
    customer.emailVerified,
    customer.marketingConsent,
    customer.joinedAt
  ].map(escapeCsv).join(','));
  const csv = ['id,name,email,code,stamps,maxStamps,totalVisits,emailVerified,marketingConsent,joinedAt', ...rows].join('\n');

  res.type('text/csv; charset=utf-8');
  res.attachment(`${req.tenantId}-customers.csv`);
  return res.send(`\uFEFF${csv}`);
});

app.post('/api/scanner/purchases', requireRole(['merchant-owner', 'merchant-staff']), async (req: ApiRequest, res) => {
  const { customerCode, amount } = req.body || {};
  const customer = tenantCustomers(req.tenantId!).find((item) => item.code === String(customerCode || '').toUpperCase());
  const campaign = tenantCampaign(req.tenantId!);

  if (!customer) {
    return res.status(404).json({
      error: 'customer_not_found',
      message: 'No member exists for this store and code.'
    });
  }

  if (!campaign || !campaign.active) {
    return res.status(409).json({
      error: 'campaign_inactive',
      message: 'No active loyalty campaign is available for this store.'
    });
  }

  const account = tenantAccountForCustomer(req.tenantId!, customer.id);

  if (!account) {
    return res.status(404).json({
      error: 'loyalty_account_not_found',
      message: 'No loyalty account exists for this customer.'
    });
  }

  const numericAmount = Number(amount || 0);
  const idempotencyKey = idempotencyKeyFrom(req, `purchase-${req.tenantId}-${customer.code}-${numericAmount}`);
  const existing = purchases.find((purchase) => purchase.storeId === req.tenantId && purchase.idempotencyKey === idempotencyKey);

  if (existing) {
    return res.status(200).json({
      status: 'duplicate_ignored',
      mode: 'live',
      message: 'This purchase was already recorded with the same idempotency key.',
      data: existing
    });
  }

  const credit = calculateCredit(numericAmount, campaign);

  if (credit <= 0) {
    return res.status(422).json({
      error: 'purchase_not_eligible',
      message: 'This purchase does not meet the campaign rule for earning loyalty balance.'
    });
  }

  const balanceBefore = account.balance;
  account.balance += credit;
  account.lifetimeEarned += credit;
  account.walletSyncStatus = 'pending';
  account.updatedAt = new Date().toISOString();

  const purchase: PurchaseRecord = {
    id: `purchase-${Date.now()}`,
    storeId: req.tenantId!,
    customerId: customer.id,
    campaignId: campaign.id || 'campaign-template',
    amount: numericAmount,
    creditedAmount: credit,
    unit: account.unit,
    createdBy: req.userId || 'unknown',
    idempotencyKey,
    createdAt: account.updatedAt
  };

  const ledger: LoyaltyLedgerEntry = {
    id: `ledger-${Date.now()}`,
    storeId: req.tenantId!,
    accountId: account.id,
    customerId: customer.id,
    campaignId: campaign.id || 'campaign-template',
    type: 'purchase_credit',
    unit: account.unit,
    delta: credit,
    balanceBefore,
    balanceAfter: account.balance,
    source: 'scanner',
    reason: `Purchase recorded: ${numericAmount.toFixed(2)} EUR`,
    idempotencyKey,
    createdAt: account.updatedAt
  };

  purchases.unshift(purchase);
  ledgerEntries.push(ledger);
  customer.stamps = account.balance;
  customer.totalVisits += 1;
  customer.lastVisit = account.updatedAt;
  customer.walletSyncStatus = 'pending';
  INITIAL_TRANSACTIONS.unshift({
    id: `tx-purchase-${Date.now()}`,
    storeId: req.tenantId!,
    customerName: customer.name,
    customerId: customer.id,
    customerInitials: customer.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    action: `Kauf erfasst (${numericAmount.toFixed(2)} EUR)`,
    value: formatUnit(account.unit, credit),
    date: new Date().toLocaleDateString('de-DE'),
    time: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
    status: 'Erfolgreich',
    type: campaign.type === 'points' ? 'purchase' : 'stamp'
  });
  const walletJob = queueWalletSync({
    storeId: req.tenantId!,
    customerId: customer.id,
    accountId: account.id,
    reason: 'purchase'
  });
  await processWalletSyncJob(walletJob);
  addAuditLog({
    storeId: req.tenantId,
    actorId: req.userId || 'unknown',
    actorRole: req.userRole || 'merchant-staff',
    action: 'purchase_recorded',
    targetType: 'purchase',
    targetId: purchase.id
  });

  res.status(201).json({
    status: 'recorded',
    mode: 'live',
    message: walletJob.status === 'synced'
      ? 'Purchase recorded and Google Wallet was updated.'
      : 'Purchase recorded. Google Wallet update needs retry.',
    data: {
      purchase,
      ledger,
      account,
      walletJob
    }
  });
});

app.post('/api/rewards/redeem', requireRole(['merchant-owner', 'merchant-staff']), async (req: ApiRequest, res) => {
  const { customerCode } = req.body || {};
  const customer = tenantCustomers(req.tenantId!).find((item) => item.code === String(customerCode || '').toUpperCase());
  const campaign = tenantCampaign(req.tenantId!);

  if (!customer || !campaign) {
    return res.status(404).json({
      error: 'reward_context_not_found',
      message: 'Customer or campaign could not be found for this store.'
    });
  }

  const account = tenantAccountForCustomer(req.tenantId!, customer.id);

  if (!account) {
    return res.status(404).json({
      error: 'loyalty_account_not_found',
      message: 'No loyalty account exists for this customer.'
    });
  }

  const cost = rewardCost(campaign);

  if (account.balance < cost) {
    return res.status(409).json({
      error: 'insufficient_balance',
      message: 'The customer does not have enough balance for this reward.',
      data: {
        required: cost,
        current: account.balance,
        unit: account.unit
      }
    });
  }

  const idempotencyKey = idempotencyKeyFrom(req, `redeem-${req.tenantId}-${customer.code}-${cost}`);
  const existing = redemptions.find((redemption) => redemption.storeId === req.tenantId && redemption.idempotencyKey === idempotencyKey);

  if (existing) {
    return res.status(200).json({
      status: 'duplicate_ignored',
      mode: 'live',
      message: 'This reward was already redeemed with the same idempotency key.',
      data: existing
    });
  }

  const balanceBefore = account.balance;
  account.balance -= cost;
  account.lifetimeRedeemed += cost;
  account.walletSyncStatus = 'pending';
  account.updatedAt = new Date().toISOString();

  const redemption: RewardRedemption = {
    id: `redemption-${Date.now()}`,
    storeId: req.tenantId!,
    customerId: customer.id,
    campaignId: campaign.id || 'campaign-template',
    rewardName: campaign.reward,
    cost,
    unit: account.unit,
    balanceBefore,
    balanceAfter: account.balance,
    createdBy: req.userId || 'unknown',
    idempotencyKey,
    createdAt: account.updatedAt
  };

  const ledger: LoyaltyLedgerEntry = {
    id: `ledger-${Date.now()}-redeem`,
    storeId: req.tenantId!,
    accountId: account.id,
    customerId: customer.id,
    campaignId: campaign.id || 'campaign-template',
    type: 'reward_debit',
    unit: account.unit,
    delta: -cost,
    balanceBefore,
    balanceAfter: account.balance,
    source: 'scanner',
    reason: `Reward redeemed: ${campaign.reward}`,
    idempotencyKey,
    createdAt: account.updatedAt
  };

  redemptions.unshift(redemption);
  ledgerEntries.push(ledger);
  customer.stamps = account.balance;
  customer.totalRedemptions += 1;
  customer.lastVisit = account.updatedAt;
  customer.walletSyncStatus = 'pending';
  INITIAL_TRANSACTIONS.unshift({
    id: `tx-redemption-${Date.now()}`,
    storeId: req.tenantId!,
    customerName: customer.name,
    customerId: customer.id,
    customerInitials: customer.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    action: `Belohnung eingelost (${campaign.reward})`,
    value: formatUnit(account.unit, -cost),
    date: new Date().toLocaleDateString('de-DE'),
    time: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
    status: 'Erfolgreich',
    type: 'reward'
  });
  const walletJob = queueWalletSync({
    storeId: req.tenantId!,
    customerId: customer.id,
    accountId: account.id,
    reason: 'redemption'
  });
  await processWalletSyncJob(walletJob);
  addAuditLog({
    storeId: req.tenantId,
    actorId: req.userId || 'unknown',
    actorRole: req.userRole || 'merchant-staff',
    action: 'reward_redeemed',
    targetType: 'redemption',
    targetId: redemption.id
  });

  res.status(201).json({
    status: 'redeemed',
    mode: 'live',
    message: walletJob.status === 'synced'
      ? 'Reward redeemed and Google Wallet was updated.'
      : 'Reward redeemed. Google Wallet update needs retry.',
    data: {
      redemption,
      ledger,
      account,
      walletJob
    }
  });
});

app.get('/api/ops/email-deliveries', requireRole(['platform-admin']), (_req, res) => {
  res.json({
    data: emailDeliveries.map(publicEmailDelivery),
    meta: {
      total: emailDeliveries.length,
      queued: emailDeliveries.filter((item) => item.status === 'queued').length,
      failed: emailDeliveries.filter((item) => item.status === 'failed').length
    }
  });
});

app.get('/api/ops/wallet-sync-jobs', requireRole(['platform-admin']), (_req, res) => {
  res.json({
    data: walletSyncJobs,
    meta: {
      total: walletSyncJobs.length,
      queued: walletSyncJobs.filter((item) => item.status === 'queued').length,
      failed: walletSyncJobs.filter((item) => item.status === 'failed').length
    }
  });
});

app.post('/api/ops/wallet-sync-jobs/:jobId/retry', requireRole(['platform-admin']), async (req: ApiRequest, res) => {
  const job = walletSyncJobs.find((item) => item.id === req.params.jobId);

  if (!job) {
    return res.status(404).json({
      error: 'wallet_job_not_found',
      message: 'No wallet sync job exists with this id.'
    });
  }

  await processWalletSyncJob(job);
  addAuditLog({
    storeId: job.storeId,
    actorId: req.userId || 'platform-admin',
    actorRole: 'platform-admin',
    action: 'wallet_sync_retry_queued',
    targetType: 'wallet_job',
    targetId: job.id
  });

  res.status(job.status === 'synced' ? 200 : 502).json({
    status: job.status,
    mode: 'live',
    message: job.status === 'synced' ? 'Wallet sync completed.' : 'Wallet sync retry failed.',
    data: job
  });
});

app.get('/api/audit-logs', requireRole(['platform-admin']), (_req, res) => {
  res.json({
    data: auditLogs.slice(0, 50),
    meta: {
      total: auditLogs.length
    }
  });
});

if (existsSync(distDirectory)) {
  app.use(express.static(distDirectory, { index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(distDirectory, 'index.html'));
  });
}

app.use((_req, res) => {
  res.status(404).json({
    error: 'not_found',
    message: 'Endpoint not found.'
  });
});

app.listen(port, () => {
  console.log(`TreuePass live server running on http://0.0.0.0:${port}`);
});

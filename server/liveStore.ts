import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import {
  INITIAL_BILLING_PLANS as BILLING_PLANS,
  INITIAL_CAMPAIGN as DEFAULT_CAMPAIGN,
  INITIAL_GO_LIVE_GATES as GO_LIVE_GATES,
  INITIAL_PRODUCTION_READINESS as PRODUCTION_READINESS,
  EMPTY_STATS
} from '../src/data/initialData';
import {
  AuditLogEntry,
  AppUser,
  AuthSession,
  CampaignConfig,
  Customer,
  CustomerRegistration,
  EmailDelivery,
  ExportJob,
  Invoice,
  LoyaltyAccount,
  LoyaltyLedgerEntry,
  MarketingCampaign,
  MetricStats,
  PrivacyRequest,
  PurchaseRecord,
  RewardRedemption,
  StaffMember,
  Store,
  StoreRegistration,
  TenantSubscription,
  Transaction,
  WalletPass,
  WalletSyncJob
} from '../src/types';

dotenv.config();

export type LiveData = {
  version: 2;
  stores: Store[];
  customers: Customer[];
  campaigns: CampaignConfig[];
  transactions: Transaction[];
  stats: MetricStats;
  staff: StaffMember[];
  marketingCampaigns: MarketingCampaign[];
  customerRegistrations: CustomerRegistration[];
  storeRegistrations: StoreRegistration[];
  loyaltyAccounts: LoyaltyAccount[];
  ledgerEntries: LoyaltyLedgerEntry[];
  purchases: PurchaseRecord[];
  redemptions: RewardRedemption[];
  emailDeliveries: EmailDelivery[];
  walletSyncJobs: WalletSyncJob[];
  auditLogs: AuditLogEntry[];
  exportJobs: ExportJob[];
  privacyRequests: PrivacyRequest[];
  walletPasses: WalletPass[];
  subscriptions: TenantSubscription[];
  invoices: Invoice[];
  users: AppUser[];
  authSessions: AuthSession[];
};

const newLiveData = (): LiveData => ({
  version: 2,
  stores: [], customers: [], campaigns: [], transactions: [], stats: { ...EMPTY_STATS }, staff: [], marketingCampaigns: [],
  customerRegistrations: [], storeRegistrations: [], loyaltyAccounts: [], ledgerEntries: [], purchases: [], redemptions: [],
  emailDeliveries: [], walletSyncJobs: [], auditLogs: [], exportJobs: [], privacyRequests: [], walletPasses: [], subscriptions: [], invoices: [],
  users: [], authSessions: []
});

const arrayValue = <T>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];

const hydrate = (value: unknown): LiveData => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return newLiveData();
  const source = value as Partial<LiveData>;
  const empty = newLiveData();

  return {
    ...empty,
    version: 2,
    stores: arrayValue<Store>(source.stores),
    customers: arrayValue<Customer>(source.customers),
    campaigns: arrayValue<CampaignConfig>(source.campaigns),
    transactions: arrayValue<Transaction>(source.transactions),
    stats: { ...empty.stats, ...(source.stats || {}) },
    staff: arrayValue<StaffMember>(source.staff),
    marketingCampaigns: arrayValue<MarketingCampaign>(source.marketingCampaigns),
    customerRegistrations: arrayValue<CustomerRegistration>(source.customerRegistrations),
    storeRegistrations: arrayValue<StoreRegistration>(source.storeRegistrations),
    loyaltyAccounts: arrayValue<LoyaltyAccount>(source.loyaltyAccounts),
    ledgerEntries: arrayValue<LoyaltyLedgerEntry>(source.ledgerEntries),
    purchases: arrayValue<PurchaseRecord>(source.purchases),
    redemptions: arrayValue<RewardRedemption>(source.redemptions),
    emailDeliveries: arrayValue<EmailDelivery>(source.emailDeliveries),
    walletSyncJobs: arrayValue<WalletSyncJob>(source.walletSyncJobs),
    auditLogs: arrayValue<AuditLogEntry>(source.auditLogs),
    exportJobs: arrayValue<ExportJob>(source.exportJobs),
    privacyRequests: arrayValue<PrivacyRequest>(source.privacyRequests),
    walletPasses: arrayValue<WalletPass>(source.walletPasses),
    subscriptions: arrayValue<TenantSubscription>(source.subscriptions),
    invoices: arrayValue<Invoice>(source.invoices),
    users: arrayValue<AppUser>(source.users),
    authSessions: arrayValue<AuthSession>(source.authSessions)
  };
};

export const liveDataFile = path.resolve(process.env.DATA_FILE?.trim() || path.join(process.cwd(), 'data', 'treuepass.json'));

const loadLiveData = () => {
  if (!existsSync(liveDataFile)) return newLiveData();

  try {
    return hydrate(JSON.parse(readFileSync(liveDataFile, 'utf8')));
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown JSON parse error.';
    throw new Error(`Cannot load DATA_FILE at ${liveDataFile}: ${reason}`);
  }
};

export const liveData = loadLiveData();

export const persistLiveData = () => {
  mkdirSync(path.dirname(liveDataFile), { recursive: true });
  const temporaryFile = `${liveDataFile}.${process.pid}.tmp`;
  writeFileSync(temporaryFile, `${JSON.stringify(liveData, null, 2)}\n`, 'utf8');
  renameSync(temporaryFile, liveDataFile);
};

if (!existsSync(liveDataFile)) persistLiveData();

export const INITIAL_STORES = liveData.stores;
export const INITIAL_CUSTOMERS = liveData.customers;
export const INITIAL_CAMPAIGNS = liveData.campaigns;
export const INITIAL_TRANSACTIONS = liveData.transactions;
export const INITIAL_STATS = liveData.stats;
export const INITIAL_STAFF = liveData.staff;
export const INITIAL_MARKETING_CAMPAIGNS = liveData.marketingCampaigns;
export const INITIAL_REGISTRATIONS = liveData.customerRegistrations;
export const INITIAL_STORE_REGISTRATIONS = liveData.storeRegistrations;
export const INITIAL_LOYALTY_ACCOUNTS = liveData.loyaltyAccounts;
export const INITIAL_LEDGER_ENTRIES = liveData.ledgerEntries;
export const INITIAL_PURCHASES = liveData.purchases;
export const INITIAL_REDEMPTIONS = liveData.redemptions;
export const INITIAL_EMAIL_DELIVERIES = liveData.emailDeliveries;
export const INITIAL_WALLET_SYNC_JOBS = liveData.walletSyncJobs;
export const INITIAL_AUDIT_LOGS = liveData.auditLogs;
export const INITIAL_EXPORT_JOBS = liveData.exportJobs;
export const INITIAL_PRIVACY_REQUESTS = liveData.privacyRequests;
export const INITIAL_WALLET_PASSES = liveData.walletPasses;
export const INITIAL_SUBSCRIPTIONS = liveData.subscriptions;
export const INITIAL_INVOICES = liveData.invoices;
export const INITIAL_USERS = liveData.users;
export const INITIAL_AUTH_SESSIONS = liveData.authSessions;
export const INITIAL_CAMPAIGN = DEFAULT_CAMPAIGN;
export const INITIAL_BILLING_PLANS = BILLING_PLANS;
export const INITIAL_PRODUCTION_READINESS = PRODUCTION_READINESS;
export const INITIAL_GO_LIVE_GATES = GO_LIVE_GATES;

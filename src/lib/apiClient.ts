import {
  AuditLogEntry,
  AuthPortal,
  AuthenticatedUser,
  BillingPlan,
  CampaignConfig,
  Customer,
  CustomerRegistration,
  EmailDelivery,
  ExportJob,
  GoLiveGate,
  Invoice,
  LoyaltyAccount,
  LoyaltyLedgerEntry,
  MarketingCampaign,
  MigrationDryRunResult,
  MetricStats,
  ProductionEnvironmentCheck,
  ProductionReadinessItem,
  StaffMember,
  Store,
  StoreRegistration,
  Transaction,
  UserRole,
  WalletPass,
  WalletProvider,
  WalletSyncJob,
  PrivacyRequest,
  TenantSubscription
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
const sessionTokenStorageKey = 'treuepass-session-token';
let sessionToken = typeof window === 'undefined' ? '' : window.sessionStorage.getItem(sessionTokenStorageKey) || '';

type ApiOptions = {
  storeId?: string;
  role?: UserRole;
};

type ApiList<T> = {
  data: T[];
  meta?: Record<string, unknown>;
};

type DashboardResponse = {
  stats: MetricStats;
  recentTransactions: Transaction[];
};

type CurrentCampaignResponse = {
  data: CampaignConfig;
};

type PublicStoreResponse = {
  data: {
    store: Store;
    campaign?: CampaignConfig;
    registrationUrl: string;
  };
};

type RegistrationPayload = {
  name: string;
  email: string;
  phone?: string;
  password: string;
  marketingConsent: boolean;
};

type LoyaltyAccountResponse = {
  data: LoyaltyAccount;
  ledger: LoyaltyLedgerEntry[];
};

type StoreRegistrationPayload = {
  storeName: string;
  ownerName: string;
  ownerEmail: string;
  category: string;
  city: string;
};

export type FirstRunSetupPayload = StoreRegistrationPayload & {
  brandColor?: string;
  ownerPassword: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
};

export type AuthSessionPayload = {
  token: string;
  expiresAt: string;
  user: AuthenticatedUser;
  tenant?: Store;
};

export type SetupStatus = {
  initialized: boolean;
  setupTokenConfigured: boolean;
  accountsReady: boolean;
  smtpConfigured: boolean;
};

type ReportSummary = {
  tenantId: string;
  memberCount: number;
  verifiedMembers: number;
  marketingReach: number;
  walletOpen: number;
  trackedTransactions: number;
  redemptions: number;
  exportableRows: number;
  generatedAt: string;
};

type CustomerPassResponse = {
  data: {
    customer: Customer;
    account?: LoyaltyAccount;
    passes: WalletPass[];
    qrPayload: {
      type: string;
      membershipId: string;
      storeId?: string;
    };
  };
};

type BillingSubscriptionResponse = {
  data: {
    subscription?: TenantSubscription;
    plan: BillingPlan;
    usage: {
      membersUsed: number;
      membersLimit: number;
      staffUsed: number;
      staffLimit: number;
      monthlyMarketingEmailsUsed: number;
      monthlyMarketingEmailsLimit: number;
    };
  };
};

type ProductionReadinessResponse = {
  data: ProductionReadinessItem[];
  meta: {
    phase: 9;
    total: number;
    ready: number;
    inProgress: number;
    blocked: number;
  };
};

type ProductionEnvironmentResponse = {
  data: ProductionEnvironmentCheck[];
  meta: {
    phase: 9;
    total: number;
    configured: number;
    missingRequired: number;
    productionReady: boolean;
  };
};

type GoLiveGatesResponse = {
  data: GoLiveGate[];
  meta: {
    phase: 10;
    total: number;
    passed: number;
    warning: number;
    failed: number;
    launchAllowed: boolean;
  };
};

type MigrationDryRunResponse = {
  data: MigrationDryRunResult;
};

export const setSessionToken = (token: string) => {
  sessionToken = token.trim();
  if (typeof window === 'undefined') return;

  if (sessionToken) {
    window.sessionStorage.setItem(sessionTokenStorageKey, sessionToken);
  } else {
    window.sessionStorage.removeItem(sessionTokenStorageKey);
  }
};

export const getSessionToken = () => sessionToken;

const request = async <T>(path: string, options: ApiOptions = {}, init: RequestInit = {}): Promise<T> => {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(init.headers as Record<string, string> | undefined)
  };

  if (options.storeId) headers['x-store-id'] = options.storeId;
  if (sessionToken) headers.authorization = `Bearer ${sessionToken}`;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => undefined) as { message?: string } | undefined;
    throw new Error(errorBody?.message || `API request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
};

export const apiClient = {
  health: () => request<{ status: string; service: string; setupRequired: boolean }>('/api/health'),
  setupStatus: () => request<{ data: SetupStatus }>('/api/public/setup-status'),
  firstRunSetup: (payload: FirstRunSetupPayload, setupToken: string) =>
    request<{ status: string; data: { store: Store; campaign: CampaignConfig; ownerId: string; authentication: AuthSessionPayload } }>(
      '/api/public/setup',
      {},
      {
        method: 'POST',
        headers: { 'x-setup-token': setupToken },
        body: JSON.stringify(payload)
      }
    ),
  login: (portal: AuthPortal, email: string, password: string, storeSlug?: string) =>
    request<{ status: string; data: AuthSessionPayload }>('/api/public/auth/login', {}, {
      method: 'POST',
      body: JSON.stringify({ portal, email, password, storeSlug })
    }),
  logout: () => request<{ status: string }>('/api/auth/logout', {}, { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ status: string; message: string }>('/api/auth/change-password', {}, {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    }),
  publicStore: (slug: string) => request<PublicStoreResponse>(`/api/public/stores/${slug}`),
  joinStore: (slug: string, payload: RegistrationPayload) =>
    request<{ status: string; message: string; data: { registration: CustomerRegistration; emailDelivery: EmailDelivery } }>(
      `/api/public/stores/${slug}/join`,
      {},
      {
        method: 'POST',
        body: JSON.stringify(payload)
      }
    ),
  registerStore: (payload: StoreRegistrationPayload) =>
    request<{ status: string; message: string; data: { registration: StoreRegistration; verificationUrl: string; emailDelivery: EmailDelivery } }>(
      '/api/public/store-registrations',
      {},
      {
        method: 'POST',
        body: JSON.stringify(payload)
      }
    ),
  verifyEmail: (token: string) =>
    request<{ status: string; message: string; data: CustomerRegistration & { walletJob?: WalletSyncJob } }>(`/api/public/verify-email/${token}`),
  resendVerification: (email: string, storeSlug?: string) =>
    request<{ status: string; message: string; data: { registration: CustomerRegistration; emailDelivery: EmailDelivery } }>(
      '/api/public/registration-verifications/resend',
      {},
      {
        method: 'POST',
        body: JSON.stringify({ email, storeSlug })
      }
    ),
  me: (options?: ApiOptions) => request<{ role: UserRole; userId: string; user: AuthenticatedUser; tenant?: Store; permissions: string[] }>('/api/me', options),
  updateStoreSettings: (options: ApiOptions, payload: Partial<Store>) =>
    request<{ status: string; message: string; data: Store }>('/api/store/settings', options, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  stores: () => request<ApiList<Store>>('/api/platform/stores', { role: 'platform-admin' }),
  productionReadiness: () => request<ProductionReadinessResponse>('/api/platform/production-readiness', { role: 'platform-admin' }),
  productionEnvironment: () => request<ProductionEnvironmentResponse>('/api/platform/production-environment', { role: 'platform-admin' }),
  goLiveGates: () => request<GoLiveGatesResponse>('/api/platform/go-live-gates', { role: 'platform-admin' }),
  dataMigrationDryRun: () => request<MigrationDryRunResponse>('/api/platform/data-migration-dry-run', { role: 'platform-admin' }),
  walletProviderSmoke: (provider: WalletProvider) => request<{ status: string; provider: WalletProvider; verifiedAt: string }>(
    `/api/platform/wallet-provider-smoke/${provider}`,
    { role: 'platform-admin' },
    { method: 'POST' }
  ),
  emailConfiguration: () => request<{ data: { configured: boolean; provider?: 'smtp'; host?: string; port?: number; secure?: boolean; fromEmail?: string; fromName?: string; requiredKeys: string[] } }>('/api/platform/email/config'),
  sendTestEmail: (recipientEmail: string) => request<{ status: string; message: string; data: EmailDelivery }>('/api/platform/email/test', {}, {
    method: 'POST',
    body: JSON.stringify({ recipientEmail })
  }),
  billingPlans: (options?: ApiOptions) => request<ApiList<BillingPlan>>('/api/billing/plans', options),
  billingSubscription: (options?: ApiOptions) => request<BillingSubscriptionResponse>('/api/billing/subscription', options),
  billingInvoices: (options?: ApiOptions) => request<ApiList<Invoice>>('/api/billing/invoices', options),
  changeSubscriptionPlan: (options: ApiOptions, planId: BillingPlan['id']) =>
    request<{ status: string; message: string; data: { subscription: TenantSubscription; plan: BillingPlan } }>(
      '/api/billing/subscription/change',
      options,
      {
        method: 'POST',
        body: JSON.stringify({ planId })
      }
    ),
  createCheckoutSession: (options: ApiOptions, planId: BillingPlan['id']) =>
    request<{ status: string; message: string; data: { checkoutId: string; checkoutUrl: string; plan: BillingPlan } }>(
      '/api/billing/checkout-session',
      options,
      {
        method: 'POST',
        body: JSON.stringify({ planId })
      }
    ),
  dashboard: (options?: ApiOptions) => request<DashboardResponse>('/api/dashboard', options),
  customers: (options?: ApiOptions, search = '') =>
    request<ApiList<Customer>>(`/api/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`, options),
  transactions: (options?: ApiOptions) => request<ApiList<Transaction>>('/api/transactions', options),
  currentCampaign: (options?: ApiOptions) => request<CurrentCampaignResponse>('/api/campaigns/current', options),
  updateCurrentCampaign: (options: ApiOptions, campaign: CampaignConfig) =>
    request<CurrentCampaignResponse>('/api/campaigns/current', options, {
      method: 'PUT',
      body: JSON.stringify(campaign)
    }),
  marketingCampaigns: (options?: ApiOptions) => request<ApiList<MarketingCampaign>>('/api/marketing/campaigns', options),
  sendMarketingCampaign: (options: ApiOptions, campaignId: string) =>
    request<{ status: string; message: string; data: { recipientCount: number; deliveries: EmailDelivery[] } }>(
      `/api/marketing/campaigns/${campaignId}/send`,
      options,
      { method: 'POST' }
    ),
  staff: (options?: ApiOptions) => request<ApiList<StaffMember>>('/api/staff', options),
  loyaltyAccount: (options: ApiOptions, customerId: string) =>
    request<LoyaltyAccountResponse>(`/api/loyalty/accounts/${customerId}`, options),
  customerPass: (options: ApiOptions, customerId: string) =>
    request<CustomerPassResponse>(`/api/customer/pass/${customerId}`, options),
  issueWalletPass: (options: ApiOptions, provider: WalletPass['provider'], customerId: string) =>
    request<{ status: string; message: string; data: { pass: WalletPass; walletJob: WalletSyncJob } }>(
      `/api/customer/wallet-passes/${provider}`,
      options,
      {
        method: 'POST',
        body: JSON.stringify({ customerId })
      }
    ),
  walletPassDownload: (passId: string) =>
    request<{ status: string; message: string; data: { passId: string; provider: WalletPass['provider']; serialNumber: string; expiresAt: string } }>(
      `/api/wallet-passes/${passId}/download`
    ),
  reportSummary: (options?: ApiOptions) => request<{ data: ReportSummary }>('/api/reports/summary', options),
  exportJobs: (options?: ApiOptions) => request<ApiList<ExportJob>>('/api/exports', options),
  requestCustomerExport: (options: ApiOptions, format: ExportJob['format'] = 'csv') =>
    request<{ status: string; message: string; data: ExportJob }>('/api/exports/customers', options, {
      method: 'POST',
      body: JSON.stringify({ format })
    }),
  createPrivacyRequest: (storeSlug: string, email: string, type: PrivacyRequest['type']) =>
    request<{ status: string; message: string; data: { privacyRequest: PrivacyRequest; emailDelivery: EmailDelivery } }>(
      '/api/public/privacy-requests',
      {},
      {
        method: 'POST',
        body: JSON.stringify({ storeSlug, email, type })
      }
    ),
  recordPurchase: (options: ApiOptions, customerCode: string, amount: number) =>
    request<{ status: string; message: string; data: { account: LoyaltyAccount; ledger: LoyaltyLedgerEntry } }>('/api/scanner/purchases', options, {
      method: 'POST',
      headers: {
        'idempotency-key': `purchase-${customerCode}-${amount}-${crypto.randomUUID()}`
      },
      body: JSON.stringify({ customerCode, amount })
    }),
  redeemReward: (options: ApiOptions, customerCode: string) =>
    request<{ status: string; message: string; data: { account: LoyaltyAccount; ledger: LoyaltyLedgerEntry } }>('/api/rewards/redeem', options, {
      method: 'POST',
      headers: {
        'idempotency-key': `redeem-${customerCode}-${crypto.randomUUID()}`
      },
      body: JSON.stringify({ customerCode })
    }),
  emailDeliveries: () => request<ApiList<EmailDelivery>>('/api/ops/email-deliveries', { role: 'platform-admin' }),
  walletSyncJobs: () => request<ApiList<WalletSyncJob>>('/api/ops/wallet-sync-jobs', { role: 'platform-admin' }),
  retryWalletSyncJob: (jobId: string) =>
    request<{ status: string; message: string; data: WalletSyncJob }>(`/api/ops/wallet-sync-jobs/${jobId}/retry`, { role: 'platform-admin' }, {
      method: 'POST'
    }),
  auditLogs: () => request<ApiList<AuditLogEntry>>('/api/audit-logs', { role: 'platform-admin' })
};

export type ActiveScreen = 
  | 'customer-pass'      // Screen 2: Kunde Stempelkarte & QR
  | 'scanner'            // Screen 1: Karte scannen Kamera
  | 'merchant-overview'  // Screen 4: Merchant Dashboard
  | 'merchant-campaign'  // Screen 3: Campaign Builder
  | 'merchant-customers' // Kundenliste
  | 'merchant-transactions' // Transaktionen
  | 'merchant-marketing'
  | 'merchant-reports'
  | 'merchant-qr'
  | 'merchant-staff'
  | 'merchant-settings'
  | 'platform-admin'
  | 'customer-registration';

export type TenantStatus = 'active' | 'paused' | 'suspended';
export type UserRole = 'platform-admin' | 'merchant-owner' | 'merchant-staff' | 'customer';
export type AuthPortal = 'platform' | 'merchant' | 'customer';
export type CampaignType = 'stamp' | 'points';
export type CampaignStatus = 'draft' | 'active' | 'paused' | 'archived';
export type WalletSyncStatus = 'synced' | 'pending' | 'failed';
export type RegistrationStatus = 'pending_email_verification' | 'verified' | 'expired' | 'duplicate';
export type DeliveryStatus = 'queued' | 'sent' | 'failed';
export type WalletJobStatus = 'queued' | 'processing' | 'synced' | 'failed';
export type ExportJobStatus = 'queued' | 'ready' | 'failed';
export type PrivacyRequestStatus = 'received' | 'verification_required' | 'processing' | 'completed' | 'rejected';
export type WalletProvider = 'apple' | 'google';
export type WalletPassStatus = 'issued' | 'installed' | 'revoked' | 'stale';
export type BillingPlanId = 'starter' | 'growth' | 'pro';
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled';
export type InvoiceStatus = 'draft' | 'open' | 'paid' | 'void';
export type LoyaltyUnit = 'stamp' | 'point';
export type LedgerEntryType = 'purchase_credit' | 'reward_debit' | 'manual_adjustment' | 'registration_bonus';
export type ProductionReadinessStatus = 'ready' | 'in_progress' | 'blocked';
export type ProductionEnvironmentStatus = 'configured' | 'missing';
export type GoLiveGateStatus = 'passed' | 'warning' | 'failed';
export type MigrationDryRunStatus = 'passed' | 'warning' | 'failed';

export interface StoreServiceSettings {
  customerRegistration: boolean;
  emailMarketing: boolean;
  walletPasses: boolean;
  customerExports: boolean;
  privacyRequests: boolean;
}

export interface Store {
  id: string;
  name: string;
  category: string;
  status: TenantStatus;
  city: string;
  address: string;
  contactEmail: string;
  website?: string;
  brandColor: string;
  logoUrl?: string;
  cardBackgroundColor?: string;
  cardTextColor?: string;
  services?: StoreServiceSettings;
  registrationSlug: string;
}

export interface StoreRegistration {
  id: string;
  storeName: string;
  ownerName: string;
  ownerEmail: string;
  category: string;
  city: string;
  status: RegistrationStatus;
  verificationToken: string;
  requestedAt: string;
  expiresAt: string;
}

export interface Customer {
  id: string;
  storeId?: string;
  name: string;
  code: string;
  stamps: number;
  maxStamps: number;
  totalRedemptions: number;
  totalVisits: number;
  lastVisit: string;
  rewardName: string;
  joinedAt?: string;
  emailVerified?: boolean;
  marketingConsent?: boolean;
  walletSyncStatus?: WalletSyncStatus;
  avatar?: string;
  phone?: string;
  email?: string;
}

export interface CampaignConfig {
  id?: string;
  storeId?: string;
  title: string;
  rule: string;
  reward: string;
  type?: CampaignType;
  status?: CampaignStatus;
  totalStamps: number;
  pointsPerEuro?: number;
  rewardThreshold?: number;
  minPurchaseAmount?: number;
  autoRenew: boolean;
  active: boolean;
  cardImage: string;
  primaryColor: string;
  secondaryColor: string;
}

export interface Transaction {
  id: string;
  storeId?: string;
  customerName: string;
  customerId: string;
  customerInitials: string;
  action: string;
  value: string;
  date: string;
  time: string;
  status: 'Erfolgreich' | 'Ausstehend' | 'Storniert';
  type: 'stamp' | 'reward' | 'register' | 'purchase' | 'wallet';
}

export interface LoyaltyAccount {
  id: string;
  storeId: string;
  customerId: string;
  campaignId: string;
  unit: LoyaltyUnit;
  balance: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  walletSyncStatus: WalletSyncStatus;
  updatedAt: string;
}

export interface LoyaltyLedgerEntry {
  id: string;
  storeId: string;
  accountId: string;
  customerId: string;
  campaignId: string;
  type: LedgerEntryType;
  unit: LoyaltyUnit;
  delta: number;
  balanceBefore: number;
  balanceAfter: number;
  source: 'scanner' | 'admin' | 'system';
  reason: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface PurchaseRecord {
  id: string;
  storeId: string;
  customerId: string;
  campaignId: string;
  amount: number;
  creditedAmount: number;
  unit: LoyaltyUnit;
  createdBy: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface RewardRedemption {
  id: string;
  storeId: string;
  customerId: string;
  campaignId: string;
  rewardName: string;
  cost: number;
  unit: LoyaltyUnit;
  balanceBefore: number;
  balanceAfter: number;
  createdBy: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface MetricStats {
  verifiedMembers: number;
  verifiedGrowth: number;
  activeCustomers30d: number;
  activeGrowth: number;
  trackedPurchases: number;
  purchasesGrowth: number;
  returnRate: number;
  redeemedRewards: number;
}

export interface StaffMember {
  id: string;
  storeId: string;
  userId?: string;
  name: string;
  email: string;
  role: 'owner' | 'manager' | 'cashier';
  permissions: string[];
  lastActive: string;
  active: boolean;
}

export interface MarketingCampaign {
  id: string;
  storeId: string;
  title: string;
  audience: string;
  status: 'draft' | 'scheduled' | 'sent' | 'blocked';
  consentChecked: boolean;
  sendAt?: string;
}

export interface CustomerRegistration {
  id: string;
  storeId: string;
  customerId?: string;
  name: string;
  email: string;
  phone?: string;
  marketingConsent: boolean;
  status: RegistrationStatus;
  verificationToken: string;
  requestedAt: string;
  expiresAt: string;
  verifiedAt?: string;
  // These values are derived with scrypt before persistence. Plain passwords are never stored.
  passwordHash?: string;
  passwordSalt?: string;
}

export interface AppUser {
  id: string;
  storeId?: string;
  customerId?: string;
  role: UserRole;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface AuthSession {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
  lastSeenAt: string;
}

export interface AuthenticatedUser {
  id: string;
  storeId?: string;
  customerId?: string;
  role: UserRole;
  name: string;
  email: string;
}

export interface EmailDelivery {
  id: string;
  storeId?: string;
  recipientHint: string;
  recipientEmail?: string;
  subject?: string;
  template: 'customer_verification' | 'owner_verification' | 'verification_resend' | 'marketing' | 'privacy_request' | 'platform_test';
  status: DeliveryStatus;
  attempts: number;
  requestedAt: string;
  lastAttemptAt?: string;
  sentAt?: string;
  lastError?: string;
  provider?: 'smtp';
}

export interface WalletSyncJob {
  id: string;
  storeId: string;
  customerId: string;
  accountId: string;
  reason: 'registration' | 'purchase' | 'redemption' | 'manual_retry' | 'pass_issued';
  status: WalletJobStatus;
  attempts: number;
  createdAt: string;
  lastAttemptAt?: string;
}

export interface WalletPass {
  id: string;
  storeId: string;
  customerId: string;
  accountId: string;
  provider: WalletProvider;
  status: WalletPassStatus;
  serialNumber: string;
  passTypeIdentifier?: string;
  objectId?: string;
  installUrl: string;
  lastIssuedAt: string;
  lastSyncedAt?: string;
  revokedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  storeId?: string;
  actorId: string;
  actorRole: UserRole | 'public';
  action: string;
  targetType: 'registration' | 'wallet_job' | 'wallet_pass' | 'email_delivery' | 'purchase' | 'redemption' | 'store' | 'export' | 'privacy_request' | 'marketing_campaign' | 'subscription' | 'invoice' | 'checkout';
  targetId: string;
  createdAt: string;
}

export interface ExportJob {
  id: string;
  storeId: string;
  requestedBy: string;
  type: 'customers' | 'transactions' | 'report_summary';
  status: ExportJobStatus;
  format: 'csv' | 'xlsx' | 'pdf';
  rowCount: number;
  createdAt: string;
  readyAt?: string;
  downloadUrl?: string;
}

export interface PrivacyRequest {
  id: string;
  storeId: string;
  customerEmailHint: string;
  type: 'data_export' | 'delete_account' | 'marketing_opt_out';
  status: PrivacyRequestStatus;
  verificationToken: string;
  requestedAt: string;
  dueAt: string;
}

export interface BillingPlan {
  id: BillingPlanId;
  name: string;
  monthlyPriceCents: number;
  currency: 'EUR';
  limits: {
    stores: number;
    members: number;
    staff: number;
    monthlyMarketingEmails: number;
  };
  features: {
    walletPasses: boolean;
    marketing: boolean;
    exports: boolean;
    prioritySupport: boolean;
  };
}

export interface TenantSubscription {
  id: string;
  storeId: string;
  planId: BillingPlanId;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  trialEndsAt?: string;
  paymentProviderCustomerId?: string;
}

export interface Invoice {
  id: string;
  storeId: string;
  subscriptionId: string;
  number: string;
  status: InvoiceStatus;
  amountDueCents: number;
  currency: 'EUR';
  issuedAt: string;
  dueAt: string;
  paidAt?: string;
  hostedInvoiceUrl?: string;
}

export interface ProductionReadinessItem {
  id: string;
  phase: 9;
  area: 'database' | 'billing' | 'email' | 'wallet' | 'security' | 'deployment';
  title: string;
  status: ProductionReadinessStatus;
  owner: 'backend' | 'ops' | 'product';
  contractSource: string;
  nextStep: string;
}

export interface ProductionEnvironmentCheck {
  id: string;
  label: string;
  envKey: string;
  status: ProductionEnvironmentStatus;
  required: boolean;
  details: string;
}

export interface GoLiveGate {
  id: string;
  phase: 10;
  area: 'contract' | 'environment' | 'data' | 'billing' | 'wallet' | 'support' | 'rollback';
  title: string;
  status: GoLiveGateStatus;
  evidence: string;
  action: string;
}

export interface MigrationDryRunCheck {
  id: string;
  label: string;
  sourceCount?: number;
  targetCount?: number;
  status: MigrationDryRunStatus;
  details: string;
}

export interface MigrationDryRunResult {
  phase: 10;
  status: MigrationDryRunStatus;
  executedAt: string;
  evidenceSource: 'contract' | 'laravel-staging';
  checks: MigrationDryRunCheck[];
  passed: number;
  warning: number;
  failed: number;
}

import { ProductionEnvironmentCheck } from '../src/types';
import { smtpConfigurationSummary } from './emailService';

type RuntimeEnvironment = 'local' | 'staging' | 'production';

export type StripeConfiguration = {
  secretKey: string;
  webhookSecret: string;
  priceIds: Record<'starter' | 'growth' | 'pro', string>;
  appUrl: string;
};

export type GoogleWalletConfiguration = {
  issuerId: string;
  serviceAccountEmail: string;
  privateKey: string;
  classSuffix: string;
  appUrl: string;
};

export type AppleWalletConfiguration = {
  passTypeIdentifier: string;
  teamIdentifier: string;
  signerCert: Buffer;
  signerKey: Buffer;
  signerKeyPassphrase?: string;
  wwdr: Buffer;
};

const placeholderValues = new Set([
  '',
  'change_me',
  'your_value_here',
  'my_app_url',
  'my_gemini_api_key',
  'replace_me',
  'todo'
]);

const isConfigured = (value: string | undefined) => {
  const normalized = value?.trim();

  if (!normalized) return false;

  const lower = normalized.toLowerCase();
  return !placeholderValues.has(lower) && !lower.includes('replace-with') && !lower.startsWith('your_');
};

const configuredValue = (key: string) => {
  const value = process.env[key]?.trim();
  return isConfigured(value) ? value! : undefined;
};

const configuredValues = (keys: string[]) => keys.map(configuredValue);

const allConfigured = (keys: string[]) => configuredValues(keys).every(Boolean);

const stripWrappingQuotes = (value: string) => value.replace(/^(['"])([\s\S]*)\1$/, '$2');

const normalizePemText = (value: string) => stripWrappingQuotes(value)
  .replace(/\\r\\n/g, '\n')
  .replace(/\\n/g, '\n')
  .replace(/\r\n/g, '\n')
  .replace(/\r/g, '\n')
  .trim();

const pemValue = (base64Key: string, plainKey: string) => {
  const base64Value = configuredValue(base64Key);

  if (base64Value) {
    try {
      const decoded = Buffer.from(base64Value, 'base64');
      return decoded.length && decoded.toString('utf8').includes('-----BEGIN') ? decoded : undefined;
    } catch {
      return undefined;
    }
  }

  const plainValue = configuredValue(plainKey);
  const decoded = plainValue ? Buffer.from(normalizePemText(plainValue), 'utf8') : undefined;
  return decoded?.toString('utf8').includes('-----BEGIN') ? decoded : undefined;
};

const googlePrivateKeyValue = () => {
  const base64Value = configuredValue('WALLET_GOOGLE_PRIVATE_KEY_BASE64');

  if (base64Value) {
    try {
      const decoded = normalizePemText(Buffer.from(stripWrappingQuotes(base64Value), 'base64').toString('utf8'));
      return decoded.includes('-----BEGIN PRIVATE KEY-----') ? decoded : undefined;
    } catch {
      return undefined;
    }
  }

  const plainValue = configuredValue('WALLET_GOOGLE_PRIVATE_KEY');
  if (!plainValue) return undefined;

  const normalized = normalizePemText(plainValue);
  return normalized.includes('-----BEGIN PRIVATE KEY-----') ? normalized : undefined;
};

export const runtimeEnvironment = (): RuntimeEnvironment => {
  const value = String(process.env.APP_ENV || process.env.NODE_ENV || 'local').toLowerCase();

  if (value === 'production') return 'production';
  if (value === 'staging' || value === 'stage') return 'staging';
  return 'local';
};

export const allowsContractFallback = () => runtimeEnvironment() === 'local';

export const applicationUrl = () => configuredValue('APP_URL');

const hasValidApplicationUrl = () => {
  const value = applicationUrl();
  if (!value) return false;

  try {
    const url = new URL(value);
    return runtimeEnvironment() === 'local'
      ? ['http:', 'https:'].includes(url.protocol)
      : url.protocol === 'https:';
  } catch {
    return false;
  }
};

export const stripeConfiguration = (): StripeConfiguration | undefined => {
  const priceKeys = {
    starter: 'BILLING_STRIPE_PRICE_STARTER',
    growth: 'BILLING_STRIPE_PRICE_GROWTH',
    pro: 'BILLING_STRIPE_PRICE_PRO'
  } as const;
  const provider = configuredValue('BILLING_PROVIDER')?.toLowerCase();
  const secretKey = configuredValue('BILLING_PROVIDER_SECRET');
  const webhookSecret = configuredValue('BILLING_WEBHOOK_SECRET');
  const appUrl = applicationUrl();

  if (provider !== 'stripe' || !secretKey || !webhookSecret || !appUrl || !allConfigured(Object.values(priceKeys))) {
    return undefined;
  }

  return {
    secretKey,
    webhookSecret,
    appUrl,
    priceIds: {
      starter: configuredValue(priceKeys.starter)!,
      growth: configuredValue(priceKeys.growth)!,
      pro: configuredValue(priceKeys.pro)!
    }
  };
};

export const googleWalletConfiguration = (): GoogleWalletConfiguration | undefined => {
  const issuerId = configuredValue('WALLET_GOOGLE_ISSUER_ID');
  const serviceAccountEmail = configuredValue('WALLET_GOOGLE_SERVICE_ACCOUNT_EMAIL');
  const privateKey = googlePrivateKeyValue();
  const appUrl = applicationUrl();

  if (!issuerId || !serviceAccountEmail || !privateKey?.includes('-----BEGIN') || !appUrl) return undefined;

  return {
    issuerId,
    serviceAccountEmail,
    privateKey,
    classSuffix: configuredValue('WALLET_GOOGLE_CLASS_SUFFIX') || 'treuepass-loyalty',
    appUrl
  };
};

export const appleWalletConfiguration = (): AppleWalletConfiguration | undefined => {
  const passTypeIdentifier = configuredValue('WALLET_APPLE_PASS_TYPE_IDENTIFIER');
  const teamIdentifier = configuredValue('WALLET_APPLE_TEAM_IDENTIFIER');
  const signerCert = pemValue('WALLET_APPLE_SIGNER_CERT_BASE64', 'WALLET_APPLE_SIGNER_CERT');
  const signerKey = pemValue('WALLET_APPLE_SIGNER_KEY_BASE64', 'WALLET_APPLE_SIGNER_KEY');
  const wwdr = pemValue('WALLET_APPLE_WWDR_CERT_BASE64', 'WALLET_APPLE_WWDR_CERT');

  if (!passTypeIdentifier || !teamIdentifier || !signerCert || !signerKey || !wwdr) return undefined;

  return {
    passTypeIdentifier,
    teamIdentifier,
    signerCert,
    signerKey,
    wwdr,
    signerKeyPassphrase: configuredValue('WALLET_APPLE_SIGNER_KEY_PASSPHRASE')
  };
};

export const productionEnvChecks = (): ProductionEnvironmentCheck[] => {
  const stripeKeys = [
    'BILLING_PROVIDER',
    'BILLING_PROVIDER_SECRET',
    'BILLING_STRIPE_PRICE_STARTER',
    'BILLING_STRIPE_PRICE_GROWTH',
    'BILLING_STRIPE_PRICE_PRO'
  ];
  const appleKeys = [
    'WALLET_APPLE_PASS_TYPE_IDENTIFIER',
    'WALLET_APPLE_TEAM_IDENTIFIER',
    'WALLET_APPLE_SIGNER_CERT_BASE64',
    'WALLET_APPLE_SIGNER_KEY_BASE64',
    'WALLET_APPLE_WWDR_CERT_BASE64'
  ];
  const googleKeys = [
    'WALLET_GOOGLE_ISSUER_ID',
    'WALLET_GOOGLE_SERVICE_ACCOUNT_EMAIL',
    'WALLET_GOOGLE_PRIVATE_KEY'
  ];
  const smtp = smtpConfigurationSummary();
  const checks = [
    {
      id: 'phase9-env-app-url',
      label: 'Public app URL',
      envKey: 'APP_URL',
      configured: hasValidApplicationUrl(),
      details: 'HTTPS public URL used for billing return links, Wallet origins, and hosted links.'
    },
    {
      id: 'phase9-env-data-file',
      label: 'Persistent application data',
      envKey: 'DATA_FILE',
      configured: Boolean(configuredValue('DATA_FILE')),
      details: 'Path mounted on persistent host storage for the live pilot data store.'
    },
    {
      id: 'phase9-env-session-policy',
      label: 'Account session policy',
      envKey: 'SESSION_TTL_HOURS',
      configured: true,
      details: 'Private APIs use per-user password sessions. SESSION_TTL_HOURS is optional and defaults to seven days.'
    },
    {
      id: 'phase9-env-setup-token',
      label: 'First-run setup token',
      envKey: 'SETUP_TOKEN',
      configured: Boolean(configuredValue('SETUP_TOKEN')),
      details: 'Protects the one-time store initialization endpoint.'
    },
    {
      id: 'phase9-env-mail',
      label: 'Transactional SMTP',
      envKey: 'SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM_EMAIL',
      configured: smtp.configured,
      details: 'SMTP sends account verification and transactional messages. Passwords are never exposed by this API.'
    },
    {
      id: 'phase9-env-billing-secret',
      label: 'Stripe billing configuration',
      envKey: stripeKeys.join(', '),
      configured: Boolean(stripeConfiguration()),
      details: 'Stripe secret plus one recurring price ID for Starter, Growth, and Pro are required for live checkout.'
    },
    {
      id: 'phase9-env-billing-webhook',
      label: 'Stripe webhook signature',
      envKey: 'BILLING_WEBHOOK_SECRET',
      configured: Boolean(configuredValue('BILLING_WEBHOOK_SECRET')),
      details: 'Used to validate the raw Stripe-Signature header before a subscription or invoice is changed.'
    },
    {
      id: 'phase9-env-apple-wallet',
      label: 'Apple Wallet signing credentials',
      envKey: appleKeys.join(', '),
      configured: Boolean(appleWalletConfiguration()),
      details: 'Pass type, team ID, signer certificate, private key, and Apple WWDR certificate are required to sign pkpass files.'
    },
    {
      id: 'phase9-env-google-wallet',
      label: 'Google Wallet issuer credentials',
      envKey: googleKeys.join(', '),
      configured: Boolean(googleWalletConfiguration()),
      details: 'Issuer ID and service-account credentials sign the Add to Google Wallet JWT server-side.'
    }
  ];

  return checks.map((check) => ({
    ...check,
    required: true,
    status: check.configured ? 'configured' : 'missing'
  }));
};

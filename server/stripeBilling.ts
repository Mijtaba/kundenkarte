import { createHmac, timingSafeEqual } from 'node:crypto';
import { BillingPlan, Store, TenantSubscription } from '../src/types';
import { stripeConfiguration } from './productionConfig';

export class BillingProviderError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
    this.name = 'BillingProviderError';
  }
}

type StripeResponse = {
  id: string;
  url?: string | null;
};

export type StripeWebhookEvent = {
  id: string;
  type: string;
  created?: number;
  data: {
    object: Record<string, unknown>;
  };
};

const stripeRequest = async <T>(path: string, params: URLSearchParams): Promise<T> => {
  const config = stripeConfiguration();

  if (!config) {
    throw new BillingProviderError('Stripe is not configured for this environment.', 503);
  }

  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${config.secretKey}`,
      'content-type': 'application/x-www-form-urlencoded'
    },
    body: params.toString()
  });
  const rawBody = await response.text();
  let body: { error?: { message?: string } } & T = {} as T;

  try {
    body = JSON.parse(rawBody) as { error?: { message?: string } } & T;
  } catch {
    // Stripe error bodies are normally JSON. Keep a provider-safe fallback if a proxy returns plain text.
  }

  if (!response.ok) {
    throw new BillingProviderError(body.error?.message || `Stripe request failed with status ${response.status}.`, response.status);
  }

  return body;
};

const applicationLink = (suffix: string) => {
  const config = stripeConfiguration();

  if (!config) throw new BillingProviderError('Stripe is not configured for this environment.', 503);
  return `${config.appUrl.replace(/\/$/, '')}${suffix}`;
};

export const createStripeCheckoutSession = async (input: {
  store: Store;
  plan: BillingPlan;
  subscription?: TenantSubscription;
}) => {
  const config = stripeConfiguration();

  if (!config) throw new BillingProviderError('Stripe is not configured for this environment.', 503);

  const params = new URLSearchParams();
  params.set('mode', 'subscription');
  params.set('line_items[0][price]', config.priceIds[input.plan.id]);
  params.set('line_items[0][quantity]', '1');
  params.set('success_url', applicationLink('/?billing=success&session_id={CHECKOUT_SESSION_ID}'));
  params.set('cancel_url', applicationLink('/?billing=cancelled'));
  params.set('client_reference_id', input.store.id);
  params.set('metadata[storeId]', input.store.id);
  params.set('metadata[planId]', input.plan.id);
  params.set('subscription_data[metadata][storeId]', input.store.id);
  params.set('subscription_data[metadata][planId]', input.plan.id);
  params.set('allow_promotion_codes', 'true');

  if (input.subscription?.paymentProviderCustomerId) {
    params.set('customer', input.subscription.paymentProviderCustomerId);
  } else {
    params.set('customer_email', input.store.contactEmail);
  }

  const result = await stripeRequest<StripeResponse>('/checkout/sessions', params);

  if (!result.url) {
    throw new BillingProviderError('Stripe did not return a Checkout URL.');
  }

  return {
    checkoutId: result.id,
    checkoutUrl: result.url
  };
};

export const createStripePortalSession = async (input: {
  customerId: string;
}) => {
  const params = new URLSearchParams();
  params.set('customer', input.customerId);
  params.set('return_url', applicationLink('/?billing=portal-return'));
  const result = await stripeRequest<StripeResponse>('/billing_portal/sessions', params);

  if (!result.url) {
    throw new BillingProviderError('Stripe did not return a Billing Portal URL.');
  }

  return {
    portalUrl: result.url
  };
};

export const verifyStripeWebhook = (payload: Buffer, signatureHeader: string | undefined): StripeWebhookEvent => {
  const config = stripeConfiguration();

  if (!config) throw new BillingProviderError('Stripe webhook received before Stripe was configured.', 503);
  if (!signatureHeader) throw new BillingProviderError('Missing Stripe-Signature header.', 400);

  const values = signatureHeader.split(',').reduce<Record<string, string[]>>((acc, part) => {
    const [key, value] = part.split('=', 2);
    if (key && value) (acc[key] ||= []).push(value);
    return acc;
  }, {});
  const timestamp = Number(values.t?.[0]);
  const signatures = values.v1 || [];
  const toleranceSeconds = Number(process.env.BILLING_WEBHOOK_TOLERANCE_SECONDS || 300);

  if (!Number.isFinite(timestamp) || !signatures.length) {
    throw new BillingProviderError('Malformed Stripe-Signature header.', 400);
  }

  if (Math.abs(Math.floor(Date.now() / 1000) - timestamp) > toleranceSeconds) {
    throw new BillingProviderError('Stripe webhook timestamp is outside the allowed tolerance.', 400);
  }

  const expected = createHmac('sha256', config.webhookSecret)
    .update(`${timestamp}.${payload.toString('utf8')}`)
    .digest('hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  const signatureMatches = signatures.some((candidate) => {
    const candidateBuffer = Buffer.from(candidate, 'hex');
    return candidateBuffer.length === expectedBuffer.length && timingSafeEqual(candidateBuffer, expectedBuffer);
  });

  if (!signatureMatches) {
    throw new BillingProviderError('Stripe webhook signature verification failed.', 400);
  }

  try {
    return JSON.parse(payload.toString('utf8')) as StripeWebhookEvent;
  } catch {
    throw new BillingProviderError('Stripe webhook body is not valid JSON.', 400);
  }
};

export const planIdForStripePrice = (priceId: unknown): BillingPlan['id'] | undefined => {
  const config = stripeConfiguration();
  if (!config || typeof priceId !== 'string') return undefined;

  return (Object.entries(config.priceIds).find(([, configuredPriceId]) => configuredPriceId === priceId)?.[0]) as BillingPlan['id'] | undefined;
};

export const isoFromUnixSeconds = (value: unknown, fallback = new Date().toISOString()) =>
  typeof value === 'number' && Number.isFinite(value) ? new Date(value * 1000).toISOString() : fallback;

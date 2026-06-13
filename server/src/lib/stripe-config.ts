import {
  getBillingSettingsSync,
  refreshBillingSettingsCache,
} from "../services/app-settings.js";

export interface StripeConfig {
  secretKey: string | null;
  webhookSecret: string | null;
  priceId: string | null;
}

export function getStripeConfig(): StripeConfig {
  const secretKey = (process.env.STRIPE_SECRET_KEY ?? "").trim() || null;
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim() || null;
  const priceId = (process.env.STRIPE_PRICE_ID ?? "").trim() || null;
  return { secretKey, webhookSecret, priceId };
}

/** Hard kill switch via env; otherwise uses admin DB setting. */
export function isGlobalCoachBillingEnabled(): boolean {
  if (process.env.COACH_BILLING_ENABLED === "false") {
    return false;
  }
  return getBillingSettingsSync().globalEnabled;
}

export function isCheckoutEnabled(): boolean {
  return isGlobalCoachBillingEnabled() && getBillingSettingsSync().checkoutEnabled;
}

export function isStripeConfigured(config: StripeConfig = getStripeConfig()): boolean {
  return Boolean(config.secretKey && config.webhookSecret && config.priceId);
}

/** Coaches can subscribe when checkout is enabled and Stripe env is complete. */
export function isBillingOperational(config: StripeConfig = getStripeConfig()): boolean {
  return isCheckoutEnabled() && isStripeConfigured(config);
}

export function stripeConfigDescription(config: StripeConfig = getStripeConfig()): string {
  if (!isGlobalCoachBillingEnabled()) {
    return "disabled (global billing off)";
  }
  if (!isCheckoutEnabled()) {
    return "trials only (checkout disabled in admin)";
  }
  if (!config.secretKey) return "missing STRIPE_SECRET_KEY";
  if (!config.webhookSecret) return "missing STRIPE_WEBHOOK_SECRET";
  if (!config.priceId) return "missing STRIPE_PRICE_ID";
  return "ready";
}

export { refreshBillingSettingsCache };

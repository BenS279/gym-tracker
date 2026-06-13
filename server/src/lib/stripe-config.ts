export interface StripeConfig {
  secretKey: string | null;
  webhookSecret: string | null;
  priceId: string | null;
  billingEnabled: boolean;
}

export function getStripeConfig(): StripeConfig {
  const secretKey = (process.env.STRIPE_SECRET_KEY ?? "").trim() || null;
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim() || null;
  const priceId = (process.env.STRIPE_PRICE_ID ?? "").trim() || null;
  const billingEnabled = process.env.COACH_BILLING_ENABLED === "true";
  return { secretKey, webhookSecret, priceId, billingEnabled };
}

export function isGlobalCoachBillingEnabled(): boolean {
  return getStripeConfig().billingEnabled;
}

export function isStripeConfigured(config: StripeConfig = getStripeConfig()): boolean {
  return Boolean(config.secretKey && config.webhookSecret && config.priceId);
}

export function isBillingOperational(config: StripeConfig = getStripeConfig()): boolean {
  return config.billingEnabled && isStripeConfigured(config);
}

export function stripeConfigDescription(config: StripeConfig = getStripeConfig()): string {
  if (!config.billingEnabled) {
    return "disabled (COACH_BILLING_ENABLED is not true)";
  }
  if (!config.secretKey) return "missing STRIPE_SECRET_KEY";
  if (!config.webhookSecret) return "missing STRIPE_WEBHOOK_SECRET";
  if (!config.priceId) return "missing STRIPE_PRICE_ID";
  return "ready";
}

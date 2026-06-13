import Stripe from "stripe";
import { getStripeConfig, isStripeConfigured } from "../lib/stripe-config.js";

let stripeClient: Stripe | null = null;
let cachedPlan: BillingPlanSummary | null = null;
let cachedPlanAt = 0;

export interface BillingPlanSummary {
  name: string;
  amountFormatted: string;
  interval: string;
  intervalLabel: string;
  checkoutSummary: string;
}

export interface BillingPaymentSummary {
  lastPaymentAmount: string | null;
  lastPaymentDate: string | null;
  nextChargeDate: string | null;
}

function getStripe(): Stripe | null {
  const config = getStripeConfig();
  if (!config.secretKey) return null;
  if (!stripeClient) {
    stripeClient = new Stripe(config.secretKey);
  }
  return stripeClient;
}

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}

function intervalLabel(interval: string, count: number): string {
  if (interval === "month" && count === 1) return "month";
  if (interval === "year" && count === 1) return "year";
  if (count === 1) return interval;
  return `${count} ${interval}s`;
}

export async function fetchBillingPlanSummary(): Promise<BillingPlanSummary | null> {
  if (!isStripeConfigured()) return null;
  const config = getStripeConfig();
  if (!config.priceId) return null;

  if (cachedPlan && Date.now() - cachedPlanAt < 5 * 60 * 1000) {
    return cachedPlan;
  }

  const stripe = getStripe();
  if (!stripe) return null;

  try {
    const price = await stripe.prices.retrieve(config.priceId, { expand: ["product"] });
    const product =
      typeof price.product === "string"
        ? null
        : (price.product as Stripe.Product | null);
    const name = product?.name?.trim() || "YourPT.app Coach";
    const currency = price.currency ?? "gbp";
    const unitAmount = price.unit_amount ?? 0;
    const recurring = price.recurring;
    const interval = recurring?.interval ?? "month";
    const count = recurring?.interval_count ?? 1;
    const label = intervalLabel(interval, count);
    const amountFormatted = formatMoney(unitAmount, currency);

    cachedPlan = {
      name,
      amountFormatted,
      interval,
      intervalLabel: label,
      checkoutSummary: `${amountFormatted}/${label}`,
    };
    cachedPlanAt = Date.now();
    return cachedPlan;
  } catch {
    return null;
  }
}

export async function fetchCoachPaymentSummary(input: {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionRenewsAt: string | null;
}): Promise<BillingPaymentSummary | null> {
  if (!isStripeConfigured() || !input.stripeCustomerId) return null;

  const stripe = getStripe();
  if (!stripe) return null;

  try {
    const invoices = await stripe.invoices.list({
      customer: input.stripeCustomerId,
      status: "paid",
      limit: 1,
    });
    const paid = invoices.data[0];
    const lastPaymentAmount =
      paid?.amount_paid != null && paid.currency
        ? formatMoney(paid.amount_paid, paid.currency)
        : null;
    const lastPaymentDate =
      paid?.status_transitions?.paid_at != null
        ? new Date(paid.status_transitions.paid_at * 1000).toISOString()
        : paid?.created != null
          ? new Date(paid.created * 1000).toISOString()
          : null;

    return {
      lastPaymentAmount,
      lastPaymentDate,
      nextChargeDate: input.subscriptionRenewsAt,
    };
  } catch {
    return null;
  }
}

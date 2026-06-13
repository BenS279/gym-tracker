import Stripe from "stripe";
import { query } from "../db.js";
import { jsonError } from "../lib/http.js";
import { getAppPublicUrl } from "../lib/app-url.js";
import { validateRelativeAppPath } from "../lib/input-security.js";
import {
  getStripeConfig,
  isBillingOperational,
  isStripeConfigured,
} from "../lib/stripe-config.js";
import {
  applyStripeSubscriptionUpdate,
  getCoachSubscription,
  publicSubscriptionPayload,
  refreshCoachSubscriptionState,
  setCoachStripeIds,
  type CoachSubscriptionRow,
} from "./coach-subscription.js";
import {
  fetchBillingPlanSummary,
  fetchCoachPaymentSummary,
  type BillingPaymentSummary,
  type BillingPlanSummary,
} from "./billing-stripe-details.js";
import { scheduleAutomatedBillingEmails } from "./billing-emails.js";

let stripeClient: Stripe | null = null;

function getStripe(): Stripe {
  const config = getStripeConfig();
  if (!config.secretKey) {
    jsonError(503, "Stripe is not configured.");
  }
  if (!stripeClient) {
    stripeClient = new Stripe(config.secretKey);
  }
  return stripeClient;
}

function coachBillingReturnUrl(returnPath?: string): string {
  const base = getAppPublicUrl();
  let path: string;
  try {
    path = validateRelativeAppPath(returnPath, "/coach/settings").replace(/^\//, "");
  } catch (e) {
    jsonError(400, e instanceof Error ? e.message : "Invalid return path.");
  }
  const hasBillingQuery = /[?&]billing=/.test(path);
  const billingSuffix = hasBillingQuery ? "" : `${path.includes("?") ? "&" : "?"}billing=return`;
  if (base.includes("localhost")) {
    const port = path.startsWith("coach/") ? "5175" : "8081";
    return `${base.replace(/:\d+$/, `:${port}`)}/${path}${billingSuffix}`;
  }
  return `${base}/${path}${billingSuffix}`;
}

function stripeSubscriptionPeriodEnd(subscription: Stripe.Subscription): number | null {
  const withLegacy = subscription as Stripe.Subscription & { current_period_end?: number };
  if (typeof withLegacy.current_period_end === "number" && withLegacy.current_period_end > 0) {
    return withLegacy.current_period_end;
  }

  const itemEnd = subscription.items?.data?.[0]?.current_period_end;
  if (typeof itemEnd === "number" && itemEnd > 0) {
    return itemEnd;
  }

  return null;
}

function stripeSubscriptionCancelAtPeriodEnd(subscription: Stripe.Subscription): boolean {
  return Boolean(subscription.cancel_at_period_end);
}

function stripeSubscriptionSyncPayload(subscription: Stripe.Subscription) {
  return {
    currentPeriodEnd: stripeSubscriptionPeriodEnd(subscription),
    cancelAtPeriodEnd: stripeSubscriptionCancelAtPeriodEnd(subscription),
  };
}

async function syncCoachSubscriptionFromStripe(
  sub: CoachSubscriptionRow
): Promise<CoachSubscriptionRow> {
  if (!sub.stripeSubscriptionId || !isStripeConfigured()) {
    return sub;
  }

  const needsSync =
    (sub.status === "active" && sub.trialEndsAt) ||
    sub.status === "active" ||
    (sub.stripeSubscriptionId &&
      !sub.subscriptionRenewsAt &&
      (sub.status === "past_due" || sub.status === "cancelled"));
  if (!needsSync) {
    return sub;
  }

  const stripe = getStripe();
  const subscription = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer?.id ?? null;

  return applyStripeSubscriptionUpdate(sub.coachId, {
    stripeStatus: subscription.status,
    stripeSubscriptionId: subscription.id,
    stripeCustomerId: customerId,
    ...stripeSubscriptionSyncPayload(subscription),
  });
}

async function loadCoachContact(coachId: string): Promise<{
  email: string;
  displayName: string;
}> {
  const res = await query<{ email: string | null; display_name: string }>(
    `SELECT email, display_name FROM users WHERE id = $1 LIMIT 1`,
    [coachId]
  );
  const row = res.rows[0];
  if (!row) {
    jsonError(404, "Coach not found.");
  }
  const email = row.email?.trim();
  if (!email) {
    jsonError(400, "Add an email to your profile before subscribing.");
  }
  return { email, displayName: row.display_name?.trim() || "Coach" };
}

export async function getCoachBillingStatus(coachId: string): Promise<{
  subscription: CoachSubscriptionRow;
  billingLive: boolean;
  stripeConfigured: boolean;
  plan: BillingPlanSummary | null;
  payments: BillingPaymentSummary | null;
  public: ReturnType<typeof publicSubscriptionPayload> & {
    accessAllowed: boolean;
    blockedReason: string | null;
    showTrialBanner: boolean;
  };
}> {
  let subscription = await refreshCoachSubscriptionState(coachId);
  subscription = await syncCoachSubscriptionFromStripe(subscription);
  const config = getStripeConfig();
  const billingLive = isBillingOperational(config);
  const stripeConfigured = isStripeConfigured(config);
  const accessAllowed =
    subscription.status === "trialing" ||
    subscription.status === "active" ||
    subscription.status === "complimentary";

  const [plan, payments, contactRow] = await Promise.all([
    billingLive ? fetchBillingPlanSummary() : Promise.resolve(null),
    stripeConfigured
      ? fetchCoachPaymentSummary({
          stripeCustomerId: subscription.stripeCustomerId,
          stripeSubscriptionId: subscription.stripeSubscriptionId,
          subscriptionRenewsAt: subscription.subscriptionRenewsAt,
        })
      : Promise.resolve(null),
    query<{ email: string | null; display_name: string }>(
      `SELECT email, display_name FROM users WHERE id = $1 LIMIT 1`,
      [coachId]
    ).then((r) => r.rows[0] ?? null),
  ]);

  scheduleAutomatedBillingEmails({
    coachId,
    email: contactRow?.email ?? null,
    displayName: contactRow?.display_name?.trim() || "Coach",
    subscription,
  });

  const publicPayload = publicSubscriptionPayload(subscription);
  const trialDays = publicPayload.trialDaysRemaining;
  const showTrialBanner =
    billingLive &&
    subscription.status === "trialing" &&
    accessAllowed &&
    trialDays !== null &&
    trialDays <= 14;

  return {
    subscription,
    billingLive,
    stripeConfigured,
    plan,
    payments,
    public: {
      ...publicPayload,
      accessAllowed,
      blockedReason: accessAllowed
        ? null
        : subscription.suspendedReason?.trim() ||
          "Subscription has expired. Renew now.",
      showTrialBanner,
    },
  };
}

export async function createCoachCheckoutSession(
  coachId: string,
  returnPath?: string
): Promise<{ url: string }> {
  if (!isBillingOperational()) {
    jsonError(503, "Coach billing is not enabled yet.");
  }

  const config = getStripeConfig();
  if (!config.priceId) {
    jsonError(503, "Stripe price is not configured.");
  }

  const contact = await loadCoachContact(coachId);
  const sub = (await getCoachSubscription(coachId)) ?? (await refreshCoachSubscriptionState(coachId));
  const stripe = getStripe();

  let customerId = sub.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: contact.email,
      name: contact.displayName,
      metadata: { coachId },
    });
    customerId = customer.id;
    await setCoachStripeIds(coachId, { stripeCustomerId: customerId });
  }

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: config.priceId, quantity: 1 }],
    success_url: coachBillingReturnUrl(returnPath ?? "/coach/settings?billing=success"),
    cancel_url: coachBillingReturnUrl(returnPath ?? "/coach/settings?billing=cancelled"),
    client_reference_id: coachId,
    metadata: { coachId },
    subscription_data: {
      metadata: { coachId },
    },
  });

  if (!session.url) {
    jsonError(500, "Could not create checkout session.");
  }
  return { url: session.url };
}

export async function createCoachBillingPortalSession(
  coachId: string,
  returnPath?: string
): Promise<{ url: string }> {
  if (!isBillingOperational()) {
    jsonError(503, "Coach billing is not enabled yet.");
  }

  const sub = await refreshCoachSubscriptionState(coachId);
  if (!sub.stripeCustomerId) {
    jsonError(400, "No billing account yet. Subscribe first.");
  }

  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: sub.stripeCustomerId,
    return_url: coachBillingReturnUrl(returnPath ?? "/coach/settings"),
  });

  return { url: session.url };
}

export async function handleStripeWebhook(
  rawBody: string,
  signature: string | undefined
): Promise<{ received: true }> {
  const config = getStripeConfig();
  if (!config.webhookSecret) {
    jsonError(503, "Stripe webhook secret is not configured.");
  }
  if (!signature) {
    jsonError(400, "Missing Stripe-Signature header.");
  }

  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, config.webhookSecret);
  } catch {
    jsonError(400, "Invalid Stripe webhook signature.");
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const coachId = session.metadata?.coachId ?? session.client_reference_id ?? null;
      if (!coachId) break;

      const customerId =
        typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
      const subscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id ?? null;

      if (customerId || subscriptionId) {
        await setCoachStripeIds(coachId, {
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscriptionId,
        });
      }

      if (subscriptionId) {
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        await applyStripeSubscriptionUpdate(coachId, {
          stripeStatus: subscription.status,
          stripeSubscriptionId: subscription.id,
          stripeCustomerId: customerId,
          ...stripeSubscriptionSyncPayload(subscription),
        });
      }
      break;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const coachId = subscription.metadata?.coachId ?? null;
      if (!coachId) break;

      const customerId =
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer?.id ?? null;

      await applyStripeSubscriptionUpdate(coachId, {
        stripeStatus: subscription.status,
        stripeSubscriptionId: subscription.id,
        stripeCustomerId: customerId,
        ...stripeSubscriptionSyncPayload(subscription),
      });
      break;
    }
    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      const subscriptionRef = (invoice as Stripe.Invoice & {
        subscription?: string | Stripe.Subscription | null;
      }).subscription;
      const subscriptionId =
        typeof subscriptionRef === "string" ? subscriptionRef : subscriptionRef?.id ?? null;
      if (!subscriptionId) break;

      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      const coachId = subscription.metadata?.coachId ?? null;
      if (!coachId) break;

      await applyStripeSubscriptionUpdate(coachId, {
        stripeStatus: subscription.status,
        stripeSubscriptionId: subscription.id,
        ...stripeSubscriptionSyncPayload(subscription),
      });
      break;
    }
    default:
      break;
  }

  return { received: true };
}

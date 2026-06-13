import { query } from "../db.js";
import { coachSubscriptionsTableExists, coachSubscriptionsHasStripeColumns, coachSubscriptionsHasRenewsAtColumn, coachSubscriptionsHasCancelAtPeriodEndColumn } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import { isGlobalCoachBillingEnabled } from "../lib/stripe-config.js";
import { defaultTrialEndsAt, getBillingSettingsSync } from "./app-settings.js";
import { fetchMemberCoachingStatus } from "./coaching-access.js";
import {
  formatSubscriptionStatusLine,
  friendlySubscriptionStatus,
  trialCountdownText,
  trialDaysRemaining,
} from "../lib/subscription-display.js";
import {
  clearPaymentFailedEmailFlag,
  handleCoachPastDueNotification,
} from "./billing-emails.js";

export type CoachSubscriptionStatus =
  | "trialing"
  | "active"
  | "complimentary"
  | "past_due"
  | "suspended"
  | "cancelled";

export interface CoachSubscriptionRow {
  coachId: string;
  status: CoachSubscriptionStatus;
  trialEndsAt: string | null;
  subscriptionRenewsAt: string | null;
  cancelAtPeriodEnd: boolean;
  billingEnabled: boolean;
  suspendedAt: string | null;
  suspendedReason: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
}

const ACCESS_ALLOWED: CoachSubscriptionStatus[] = [
  "trialing",
  "active",
  "complimentary",
];

type SubscriptionDbRow = {
  coach_id: string;
  status: string;
  trial_ends_at: Date | null;
  billing_enabled: boolean;
  suspended_at: Date | null;
  suspended_reason: string | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  subscription_renews_at?: Date | null;
  cancel_at_period_end?: boolean;
};

let stripeColumnsCached: boolean | null = null;
let renewsAtColumnCached: boolean | null = null;
let cancelAtPeriodEndColumnCached: boolean | null = null;

async function hasStripeColumns(): Promise<boolean> {
  if (stripeColumnsCached !== null) return stripeColumnsCached;
  const ok = await coachSubscriptionsHasStripeColumns();
  stripeColumnsCached = ok;
  return ok;
}

async function hasRenewsAtColumn(): Promise<boolean> {
  if (renewsAtColumnCached !== null) return renewsAtColumnCached;
  const ok = await coachSubscriptionsHasRenewsAtColumn();
  renewsAtColumnCached = ok;
  return ok;
}

async function hasCancelAtPeriodEndColumn(): Promise<boolean> {
  if (cancelAtPeriodEndColumnCached !== null) return cancelAtPeriodEndColumnCached;
  const ok = await coachSubscriptionsHasCancelAtPeriodEndColumn();
  cancelAtPeriodEndColumnCached = ok;
  return ok;
}

async function subscriptionSelectColumns(includeStripe: boolean): Promise<string> {
  const base =
    "coach_id, status, trial_ends_at, billing_enabled, suspended_at, suspended_reason";
  const includeRenews = await hasRenewsAtColumn();
  const includeCancel = await hasCancelAtPeriodEndColumn();
  const renews = includeRenews ? ", subscription_renews_at" : "";
  const cancel = includeCancel ? ", cancel_at_period_end" : "";
  if (!includeStripe) return `${base}${renews}${cancel}`;
  return `${base}${renews}${cancel}, stripe_customer_id, stripe_subscription_id`;
}

function mapRow(row: SubscriptionDbRow): CoachSubscriptionRow {
  return {
    coachId: row.coach_id,
    status: row.status as CoachSubscriptionStatus,
    trialEndsAt: row.trial_ends_at?.toISOString() ?? null,
    subscriptionRenewsAt: row.subscription_renews_at?.toISOString() ?? null,
    cancelAtPeriodEnd: row.cancel_at_period_end ?? false,
    billingEnabled: row.billing_enabled,
    suspendedAt: row.suspended_at?.toISOString() ?? null,
    suspendedReason: row.suspended_reason,
    stripeCustomerId: row.stripe_customer_id ?? null,
    stripeSubscriptionId: row.stripe_subscription_id ?? null,
  };
}

export function subscriptionAllowsPortalAccess(status: CoachSubscriptionStatus): boolean {
  return ACCESS_ALLOWED.includes(status);
}

function defaultTrialEndsAtDate(): Date {
  return defaultTrialEndsAt(getBillingSettingsSync().defaultTrialDays);
}

export async function ensureCoachSubscription(coachId: string): Promise<CoachSubscriptionRow> {
  if (!(await coachSubscriptionsTableExists())) {
    jsonError(503, "Coach billing is not set up yet. Run database migrations.");
  }

  const existing = await getCoachSubscription(coachId);
  if (existing) return existing;

  const globalBilling = isGlobalCoachBillingEnabled();
  const status: CoachSubscriptionStatus = globalBilling ? "trialing" : "complimentary";
  const trialEnds = globalBilling ? defaultTrialEndsAtDate() : null;

  const selectCols = await subscriptionSelectColumns(false);
  const res = await query<SubscriptionDbRow>(
    `INSERT INTO coach_subscriptions (coach_id, status, trial_ends_at, billing_enabled)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (coach_id) DO UPDATE SET coach_id = EXCLUDED.coach_id
     RETURNING ${selectCols}`,
    [coachId, status, trialEnds, globalBilling]
  );
  const row = res.rows[0];
  if (!row) {
    jsonError(500, "Could not create coach subscription.");
  }
  return mapRow(row);
}

export async function getCoachSubscription(
  coachId: string
): Promise<CoachSubscriptionRow | null> {
  if (!(await coachSubscriptionsTableExists())) return null;

  const includeStripe = await hasStripeColumns();
  const selectCols = await subscriptionSelectColumns(includeStripe);
  const res = await query<SubscriptionDbRow>(
    `SELECT ${selectCols}
     FROM coach_subscriptions
     WHERE coach_id = $1
     LIMIT 1`,
    [coachId]
  );
  const row = res.rows[0];
  return row ? mapRow(row) : null;
}

/** Expire trials when billing is enabled for this coach. Complimentary is never auto-expired. */
export async function refreshCoachSubscriptionState(
  coachId: string
): Promise<CoachSubscriptionRow> {
  const sub = (await getCoachSubscription(coachId)) ?? (await ensureCoachSubscription(coachId));

  if (!sub.billingEnabled || sub.status !== "trialing" || !sub.trialEndsAt) {
    return sub;
  }

  const trialEnd = new Date(sub.trialEndsAt);
  if (trialEnd.getTime() > Date.now()) {
    return sub;
  }

  return updateCoachSubscription(coachId, {
    status: "past_due",
    suspendedReason: "Subscription has expired. Renew now.",
  });
}

export async function assertCoachPortalBillingAccess(coachId: string): Promise<void> {
  const sub = await refreshCoachSubscriptionState(coachId);
  if (!subscriptionAllowsPortalAccess(sub.status)) {
    jsonError(
      403,
      sub.suspendedReason?.trim() ||
        "Subscription has expired. Renew now.",
      { code: "COACH_BILLING_INACTIVE" }
    );
  }
}

export async function getMemberBillingAccess(userId: string): Promise<{
  accessAllowed: boolean;
  reason: string | null;
  coachId: string | null;
}> {
  const coaching = await fetchMemberCoachingStatus(userId);
  if (!coaching.isCoached || !coaching.coachId) {
    return { accessAllowed: true, reason: null, coachId: null };
  }

  const sub = await refreshCoachSubscriptionState(coaching.coachId);

  if (subscriptionAllowsPortalAccess(sub.status)) {
    return { accessAllowed: true, reason: null, coachId: coaching.coachId };
  }

  const coachName = coaching.coachDisplayName?.trim() || "Your coach";
  return {
    accessAllowed: false,
    reason: `${coachName}'s coaching account is inactive. Please contact ${coachName} — their portal subscription needs to be renewed before you can use the app again.`,
    coachId: coaching.coachId,
  };
}

export async function assertMemberBillingAccess(userId: string): Promise<void> {
  const access = await getMemberBillingAccess(userId);
  if (!access.accessAllowed) {
    jsonError(403, access.reason ?? "Account access is temporarily unavailable.", {
      code: "COACH_BILLING_INACTIVE",
    });
  }
}

export async function updateCoachSubscription(
  coachId: string,
  input: {
    status: CoachSubscriptionStatus;
    suspendedReason?: string | null;
    billingEnabled?: boolean;
    trialEndsAt?: string | null;
    subscriptionRenewsAt?: string | null;
    cancelAtPeriodEnd?: boolean;
    clearStripeIds?: boolean;
  }
): Promise<CoachSubscriptionRow> {
  await ensureCoachSubscription(coachId);

  const blocked =
    input.status === "suspended" ||
    input.status === "cancelled" ||
    input.status === "past_due";
  const suspendedAt = blocked ? new Date() : null;
  const reason = blocked
    ? (input.suspendedReason?.trim() ||
        (input.status === "past_due"
          ? "Payment required."
          : "Suspended by administrator."))
    : null;

  const includeStripe = await hasStripeColumns();
  const includeRenews = await hasRenewsAtColumn();
  const includeCancel = await hasCancelAtPeriodEndColumn();
  const setClauses = [
    "status = $2",
    "suspended_at = $3",
    "suspended_reason = $4",
  ];
  const params: unknown[] = [coachId, input.status, suspendedAt, reason];
  let paramIndex = 5;

  if (input.billingEnabled !== undefined) {
    setClauses.push(`billing_enabled = $${paramIndex}`);
    params.push(input.billingEnabled);
    paramIndex += 1;
  }

  let trialEndsAt = input.trialEndsAt;
  if (input.status === "active" && trialEndsAt === undefined) {
    trialEndsAt = null;
  }
  if (trialEndsAt !== undefined) {
    setClauses.push(`trial_ends_at = $${paramIndex}`);
    params.push(trialEndsAt ? new Date(trialEndsAt) : null);
    paramIndex += 1;
  }

  if (includeRenews && input.subscriptionRenewsAt !== undefined) {
    setClauses.push(`subscription_renews_at = $${paramIndex}`);
    params.push(input.subscriptionRenewsAt ? new Date(input.subscriptionRenewsAt) : null);
    paramIndex += 1;
  }

  if (includeCancel && input.cancelAtPeriodEnd !== undefined) {
    setClauses.push(`cancel_at_period_end = $${paramIndex}`);
    params.push(input.cancelAtPeriodEnd);
    paramIndex += 1;
  }

  if (input.clearStripeIds && includeStripe) {
    setClauses.push("stripe_customer_id = NULL", "stripe_subscription_id = NULL");
    if (includeRenews) {
      setClauses.push("subscription_renews_at = NULL");
    }
    if (includeCancel) {
      setClauses.push("cancel_at_period_end = FALSE");
    }
  }

  const selectCols = await subscriptionSelectColumns(includeStripe);
  const res = await query<SubscriptionDbRow>(
    `UPDATE coach_subscriptions
     SET ${setClauses.join(", ")},
         updated_at = NOW()
     WHERE coach_id = $1
     RETURNING ${selectCols}`,
    params
  );
  const row = res.rows[0];
  if (!row) {
    jsonError(404, "Coach subscription not found.");
  }
  return mapRow(row);
}

export async function setCoachStripeIds(
  coachId: string,
  input: {
    stripeCustomerId?: string | null;
    stripeSubscriptionId?: string | null;
  }
): Promise<CoachSubscriptionRow> {
  if (!(await hasStripeColumns())) {
    jsonError(503, "Stripe billing columns are not set up yet. Run database migrations.");
  }
  await ensureCoachSubscription(coachId);

  const selectCols = await subscriptionSelectColumns(true);
  const res = await query<SubscriptionDbRow>(
    `UPDATE coach_subscriptions
     SET stripe_customer_id = COALESCE($2, stripe_customer_id),
         stripe_subscription_id = COALESCE($3, stripe_subscription_id),
         updated_at = NOW()
     WHERE coach_id = $1
     RETURNING ${selectCols}`,
    [coachId, input.stripeCustomerId ?? null, input.stripeSubscriptionId ?? null]
  );
  const row = res.rows[0];
  if (!row) {
    jsonError(404, "Coach subscription not found.");
  }
  return mapRow(row);
}

export function mapStripeSubscriptionStatus(
  stripeStatus: string
): CoachSubscriptionStatus {
  switch (stripeStatus) {
    case "trialing":
      return "trialing";
    case "active":
      return "active";
    case "past_due":
      return "past_due";
    case "canceled":
    case "cancelled":
      return "cancelled";
    case "unpaid":
    case "incomplete":
    case "incomplete_expired":
    case "paused":
      return "past_due";
    default:
      return "past_due";
  }
}

export async function applyStripeSubscriptionUpdate(
  coachId: string,
  input: {
    stripeStatus: string;
    stripeSubscriptionId?: string | null;
    stripeCustomerId?: string | null;
    currentPeriodEnd?: number | null;
    cancelAtPeriodEnd?: boolean;
  }
): Promise<CoachSubscriptionRow> {
  const previous = await getCoachSubscription(coachId);
  const status = mapStripeSubscriptionStatus(input.stripeStatus);
  const reason =
    status === "past_due"
      ? "Payment failed or subscription is unpaid."
      : status === "cancelled"
        ? "Subscription cancelled."
        : null;

  if (input.stripeCustomerId || input.stripeSubscriptionId) {
    await setCoachStripeIds(coachId, {
      stripeCustomerId: input.stripeCustomerId ?? undefined,
      stripeSubscriptionId: input.stripeSubscriptionId ?? undefined,
    });
  }

  const subscriptionRenewsAt =
    input.currentPeriodEnd != null && input.currentPeriodEnd > 0
      ? new Date(input.currentPeriodEnd * 1000).toISOString()
      : null;

  const cancelAtPeriodEnd =
    status === "active"
      ? Boolean(input.cancelAtPeriodEnd)
      : false;

  const clearTrial =
    status === "active" ||
    status === "past_due" ||
    status === "cancelled" ||
    Boolean(subscriptionRenewsAt);

  const updated = await updateCoachSubscription(coachId, {
    status,
    suspendedReason: reason,
    billingEnabled: true,
    cancelAtPeriodEnd,
    ...(clearTrial ? { trialEndsAt: null } : {}),
    ...(subscriptionRenewsAt ? { subscriptionRenewsAt } : {}),
  });

  if (status === "active" || status === "trialing" || status === "complimentary") {
    void clearPaymentFailedEmailFlag(coachId);
  }

  if (previous) {
    void handleCoachPastDueNotification({
      coachId,
      previousStatus: previous.status,
      nextStatus: status,
    });
  }

  return updated;
}

export function publicSubscriptionPayload(sub: CoachSubscriptionRow) {
  const base = {
    status: sub.status,
    statusLabel: friendlySubscriptionStatus(sub.status),
    statusLine: formatSubscriptionStatusLine({
      status: sub.status,
      trialEndsAt: sub.trialEndsAt,
      subscriptionRenewsAt: sub.subscriptionRenewsAt,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    }),
    trialEndsAt: sub.status === "trialing" ? sub.trialEndsAt : null,
    trialDaysRemaining: sub.status === "trialing" ? trialDaysRemaining(sub.trialEndsAt) : null,
    trialCountdownText:
      sub.status === "trialing" ? trialCountdownText(sub.trialEndsAt) : null,
    subscriptionRenewsAt:
      sub.status === "active" || sub.status === "past_due" || sub.status === "cancelled"
        ? sub.subscriptionRenewsAt
        : null,
    cancelAtPeriodEnd: sub.status === "active" && sub.cancelAtPeriodEnd,
    billingEnabled: sub.billingEnabled,
    hasStripeCustomer: Boolean(sub.stripeCustomerId),
    hasStripeSubscription: Boolean(sub.stripeSubscriptionId),
  };
  return base;
}

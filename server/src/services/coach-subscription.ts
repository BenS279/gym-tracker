import { query } from "../db.js";
import { coachSubscriptionsTableExists, coachSubscriptionsHasStripeColumns } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import { isGlobalCoachBillingEnabled } from "../lib/stripe-config.js";
import { defaultTrialEndsAt, getBillingSettingsSync } from "./app-settings.js";
import { fetchMemberCoachingStatus } from "./coaching-access.js";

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
};

let stripeColumnsCached: boolean | null = null;

async function hasStripeColumns(): Promise<boolean> {
  if (stripeColumnsCached !== null) return stripeColumnsCached;
  const ok = await coachSubscriptionsHasStripeColumns();
  stripeColumnsCached = ok;
  return ok;
}

function subscriptionSelectColumns(includeStripe: boolean): string {
  const base =
    "coach_id, status, trial_ends_at, billing_enabled, suspended_at, suspended_reason";
  if (!includeStripe) return base;
  return `${base}, stripe_customer_id, stripe_subscription_id`;
}

function mapRow(row: SubscriptionDbRow): CoachSubscriptionRow {
  return {
    coachId: row.coach_id,
    status: row.status as CoachSubscriptionStatus,
    trialEndsAt: row.trial_ends_at?.toISOString() ?? null,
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

  const res = await query<SubscriptionDbRow>(
    `INSERT INTO coach_subscriptions (coach_id, status, trial_ends_at, billing_enabled)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (coach_id) DO UPDATE SET coach_id = EXCLUDED.coach_id
     RETURNING ${subscriptionSelectColumns(false)}`,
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
  const res = await query<SubscriptionDbRow>(
    `SELECT ${subscriptionSelectColumns(includeStripe)}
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
    suspendedReason: "Your free trial has ended. Subscribe to restore access.",
  });
}

export async function assertCoachPortalBillingAccess(coachId: string): Promise<void> {
  const sub = await refreshCoachSubscriptionState(coachId);
  if (!subscriptionAllowsPortalAccess(sub.status)) {
    jsonError(
      403,
      sub.suspendedReason?.trim() ||
        "This coach account is inactive. Renew your subscription to restore access.",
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
    reason: `${coachName}'s coaching account is inactive. You cannot use the app until it is restored.`,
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

  if (input.trialEndsAt !== undefined) {
    setClauses.push(`trial_ends_at = $${paramIndex}`);
    params.push(input.trialEndsAt ? new Date(input.trialEndsAt) : null);
    paramIndex += 1;
  }

  if (input.clearStripeIds && includeStripe) {
    setClauses.push("stripe_customer_id = NULL", "stripe_subscription_id = NULL");
  }

  const res = await query<SubscriptionDbRow>(
    `UPDATE coach_subscriptions
     SET ${setClauses.join(", ")},
         updated_at = NOW()
     WHERE coach_id = $1
     RETURNING ${subscriptionSelectColumns(includeStripe)}`,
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

  const res = await query<SubscriptionDbRow>(
    `UPDATE coach_subscriptions
     SET stripe_customer_id = COALESCE($2, stripe_customer_id),
         stripe_subscription_id = COALESCE($3, stripe_subscription_id),
         updated_at = NOW()
     WHERE coach_id = $1
     RETURNING ${subscriptionSelectColumns(true)}`,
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
  }
): Promise<CoachSubscriptionRow> {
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

  return updateCoachSubscription(coachId, {
    status,
    suspendedReason: reason,
    billingEnabled: true,
  });
}

export function publicSubscriptionPayload(sub: CoachSubscriptionRow) {
  return {
    status: sub.status,
    trialEndsAt: sub.trialEndsAt,
    billingEnabled: sub.billingEnabled,
    hasStripeCustomer: Boolean(sub.stripeCustomerId),
    hasStripeSubscription: Boolean(sub.stripeSubscriptionId),
  };
}

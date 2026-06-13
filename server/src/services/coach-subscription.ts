import { query } from "../db.js";
import { coachSubscriptionsTableExists } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";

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
}

const ACCESS_ALLOWED: CoachSubscriptionStatus[] = [
  "trialing",
  "active",
  "complimentary",
];

function mapRow(row: {
  coach_id: string;
  status: string;
  trial_ends_at: Date | null;
  billing_enabled: boolean;
  suspended_at: Date | null;
  suspended_reason: string | null;
}): CoachSubscriptionRow {
  return {
    coachId: row.coach_id,
    status: row.status as CoachSubscriptionStatus,
    trialEndsAt: row.trial_ends_at?.toISOString() ?? null,
    billingEnabled: row.billing_enabled,
    suspendedAt: row.suspended_at?.toISOString() ?? null,
    suspendedReason: row.suspended_reason,
  };
}

export function subscriptionAllowsPortalAccess(status: CoachSubscriptionStatus): boolean {
  return ACCESS_ALLOWED.includes(status);
}

export async function ensureCoachSubscription(coachId: string): Promise<CoachSubscriptionRow> {
  if (!(await coachSubscriptionsTableExists())) {
    jsonError(503, "Coach billing is not set up yet. Run database migrations.");
  }

  const existing = await getCoachSubscription(coachId);
  if (existing) return existing;

  const trialEnds = new Date();
  trialEnds.setUTCDate(trialEnds.getUTCDate() + 30);

  const res = await query<{
    coach_id: string;
    status: string;
    trial_ends_at: Date | null;
    billing_enabled: boolean;
    suspended_at: Date | null;
    suspended_reason: string | null;
  }>(
    `INSERT INTO coach_subscriptions (coach_id, status, trial_ends_at, billing_enabled)
     VALUES ($1, 'complimentary', $2, FALSE)
     ON CONFLICT (coach_id) DO UPDATE SET coach_id = EXCLUDED.coach_id
     RETURNING coach_id, status, trial_ends_at, billing_enabled, suspended_at, suspended_reason`,
    [coachId, trialEnds]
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

  const res = await query<{
    coach_id: string;
    status: string;
    trial_ends_at: Date | null;
    billing_enabled: boolean;
    suspended_at: Date | null;
    suspended_reason: string | null;
  }>(
    `SELECT coach_id, status, trial_ends_at, billing_enabled, suspended_at, suspended_reason
     FROM coach_subscriptions
     WHERE coach_id = $1
     LIMIT 1`,
    [coachId]
  );
  const row = res.rows[0];
  return row ? mapRow(row) : null;
}

export async function assertCoachPortalBillingAccess(coachId: string): Promise<void> {
  const sub = (await getCoachSubscription(coachId)) ?? (await ensureCoachSubscription(coachId));
  if (!subscriptionAllowsPortalAccess(sub.status)) {
    jsonError(
      403,
      sub.suspendedReason?.trim() ||
        "This coach account is inactive. Renew your subscription to restore access.",
      { code: "COACH_BILLING_INACTIVE" }
    );
  }
}

import { fetchMemberCoachingStatus } from "./coaching-access.js";

export async function getMemberBillingAccess(userId: string): Promise<{
  accessAllowed: boolean;
  reason: string | null;
  coachId: string | null;
}> {
  const coaching = await fetchMemberCoachingStatus(userId);
  if (!coaching.isCoached || !coaching.coachId) {
    return { accessAllowed: true, reason: null, coachId: null };
  }

  const sub = await getCoachSubscription(coaching.coachId);
  if (!sub) {
    return { accessAllowed: true, reason: null, coachId: coaching.coachId };
  }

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
  }
): Promise<CoachSubscriptionRow> {
  await ensureCoachSubscription(coachId);

  const suspendedAt =
    input.status === "suspended" || input.status === "cancelled" || input.status === "past_due"
      ? new Date()
      : null;
  const reason =
    input.status === "suspended" || input.status === "cancelled" || input.status === "past_due"
      ? (input.suspendedReason?.trim() || "Suspended by administrator.")
      : null;

  const res = await query<{
    coach_id: string;
    status: string;
    trial_ends_at: Date | null;
    billing_enabled: boolean;
    suspended_at: Date | null;
    suspended_reason: string | null;
  }>(
    `UPDATE coach_subscriptions
     SET status = $2,
         suspended_at = $3,
         suspended_reason = $4,
         updated_at = NOW()
     WHERE coach_id = $1
     RETURNING coach_id, status, trial_ends_at, billing_enabled, suspended_at, suspended_reason`,
    [coachId, input.status, suspendedAt, reason]
  );
  const row = res.rows[0];
  if (!row) {
    jsonError(404, "Coach subscription not found.");
  }
  return mapRow(row);
}

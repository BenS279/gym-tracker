export interface CoachSubscriptionAccess {
  status: string;
  statusLabel?: string;
  statusLine?: string;
  accessAllowed: boolean;
  blockedReason: string | null;
  billingLive: boolean;
  trialEndsAt?: string | null;
  trialDaysRemaining?: number | null;
  trialCountdownText?: string | null;
  subscriptionRenewsAt?: string | null;
  cancelAtPeriodEnd?: boolean;
  showTrialBanner?: boolean;
}

export interface CoachUserSubscriptionState {
  role: "coach" | "admin";
  subscription?: CoachSubscriptionAccess | null;
}

export function isCoachBillingLocked(user: CoachUserSubscriptionState | null | undefined): boolean {
  return user?.role === "coach" && user.subscription?.accessAllowed === false;
}

export function coachBillingBlockedMessage(
  user: CoachUserSubscriptionState | null | undefined
): string {
  return user?.subscription?.blockedReason?.trim() || "Subscription has expired. Renew now.";
}

export const COACH_BILLING_INACTIVE_EVENT = "coach-billing-inactive";

export function notifyCoachBillingInactive(reason: string): void {
  window.dispatchEvent(
    new CustomEvent(COACH_BILLING_INACTIVE_EVENT, { detail: { reason } })
  );
}

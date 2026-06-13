import type { CoachSubscriptionStatus } from "../services/coach-subscription.js";

export function friendlySubscriptionStatus(status: CoachSubscriptionStatus | string): string {
  switch (status) {
    case "trialing":
      return "Free trial";
    case "active":
      return "Subscribed";
    case "complimentary":
      return "Complimentary access";
    case "past_due":
      return "Payment overdue";
    case "cancelled":
      return "Cancelled";
    case "suspended":
      return "Suspended";
    default:
      return String(status);
  }
}

export function trialDaysRemaining(trialEndsAt: string | null | undefined): number | null {
  if (!trialEndsAt) return null;
  const endMs = new Date(trialEndsAt).getTime();
  if (!Number.isFinite(endMs)) return null;
  const diffDays = Math.ceil((endMs - Date.now()) / (24 * 60 * 60 * 1000));
  return Math.max(0, diffDays);
}

function formatDisplayDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatSubscriptionStatusLine(input: {
  status: CoachSubscriptionStatus | string;
  trialEndsAt?: string | null;
  subscriptionRenewsAt?: string | null;
  cancelAtPeriodEnd?: boolean;
}): string {
  const periodDate = formatDisplayDate(input.subscriptionRenewsAt);

  switch (input.status) {
    case "trialing": {
      const trialDate = formatDisplayDate(input.trialEndsAt);
      return trialDate
        ? `Status: Free trial — trial ends ${trialDate}`
        : "Status: Free trial";
    }
    case "active":
      if (input.cancelAtPeriodEnd && periodDate) {
        return `Status: Subscribed — expires on ${periodDate} due to cancellation`;
      }
      if (periodDate) {
        return `Status: Subscribed — renews on ${periodDate}`;
      }
      return "Status: Subscribed";
    case "complimentary":
      return "Status: Complimentary access";
    case "past_due":
      return periodDate
        ? `Status: Payment overdue — renew by ${periodDate}`
        : "Status: Payment overdue";
    case "cancelled":
      return "Status: Cancelled";
    case "suspended":
      return "Status: Suspended";
    default:
      return `Status: ${input.status}`;
  }
}

export function trialCountdownText(trialEndsAt: string | null | undefined): string | null {
  const days = trialDaysRemaining(trialEndsAt);
  if (days === null) return null;
  const endLabel = formatDisplayDate(trialEndsAt);
  if (days === 0) {
    return endLabel
      ? `Your free trial ends today (${endLabel}). Subscribe to keep your portal and clients online.`
      : "Your free trial ends today. Subscribe to keep your portal and clients online.";
  }
  if (days === 1) {
    return endLabel
      ? `1 day left in your free trial (ends ${endLabel}). Subscribe to keep your portal and clients online.`
      : "1 day left in your free trial. Subscribe to keep your portal and clients online.";
  }
  return endLabel
    ? `${days} days left in your free trial (ends ${endLabel}). Subscribe to keep your portal and clients online.`
    : `${days} days left in your free trial. Subscribe to keep your portal and clients online.`;
}

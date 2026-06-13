export interface SubscriptionStatusDisplayInput {
  status: string;
  trialEndsAt?: string | null;
  subscriptionRenewsAt?: string | null;
  cancelAtPeriodEnd?: boolean;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Client-side fallback when API statusLine is unavailable. */
export function formatSubscriptionStatusLine(sub: SubscriptionStatusDisplayInput): string {
  const periodDate = formatDate(sub.subscriptionRenewsAt);

  switch (sub.status) {
    case "trialing":
      return sub.trialEndsAt
        ? `Status: Free trial — trial ends ${formatDate(sub.trialEndsAt)}`
        : "Status: Free trial";
    case "active":
      if (sub.cancelAtPeriodEnd && sub.subscriptionRenewsAt) {
        return `Status: Subscribed — expires on ${periodDate} due to cancellation`;
      }
      if (sub.subscriptionRenewsAt) {
        return `Status: Subscribed — renews on ${periodDate}`;
      }
      return "Status: Subscribed";
    case "complimentary":
      return "Status: Complimentary access";
    case "past_due":
      return sub.subscriptionRenewsAt
        ? `Status: Payment overdue — renew by ${periodDate}`
        : "Status: Payment overdue";
    case "cancelled":
      return "Status: Cancelled";
    case "suspended":
      return "Status: Suspended";
    default:
      return `Status: ${sub.status}`;
  }
}

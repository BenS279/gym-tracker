export function BillingHelpCopy() {
  return (
    <div style={{ gridColumn: "1 / -1" }}>
      <p className="muted" style={{ margin: "0 0 0.5rem", fontSize: "0.8125rem", fontWeight: 600 }}>
        If payment lapses
      </p>
      <ul
        className="muted"
        style={{ margin: 0, paddingLeft: "1.25rem", fontSize: "0.8125rem", lineHeight: 1.5 }}
      >
        <li>Your coach portal is paused</li>
        <li>Clients lose access to their app</li>
        <li>Your subdomain and data stay safe — renew anytime to restore access</li>
      </ul>
    </div>
  );
}

export function CancelAtPeriodEndHint() {
  return (
    <p className="muted" style={{ gridColumn: "1 / -1", margin: 0, fontSize: "0.8125rem" }}>
      Changed your mind? Use <strong>Manage billing</strong> to reactivate before the expiry date.
    </p>
  );
}

export function PreCheckoutSummary({ summary }: { summary: string }) {
  return (
    <p className="muted" style={{ gridColumn: "1 / -1", margin: 0, fontSize: "0.8125rem" }}>
      You&apos;ll be charged <strong>{summary}</strong>. Cancel anytime from Manage billing.
    </p>
  );
}

function formatPaymentDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function PaymentSummaryPanel({
  payments,
}: {
  payments: {
    lastPaymentAmount: string | null;
    lastPaymentDate: string | null;
    nextChargeDate: string | null;
  } | null;
}) {
  if (!payments) return null;
  if (!payments.lastPaymentAmount && !payments.nextChargeDate) return null;

  return (
    <div style={{ gridColumn: "1 / -1" }}>
      {payments.lastPaymentAmount && payments.lastPaymentDate ? (
        <p className="muted" style={{ margin: "0 0 0.35rem", fontSize: "0.8125rem" }}>
          Last payment: <strong>{payments.lastPaymentAmount}</strong> on{" "}
          {formatPaymentDate(payments.lastPaymentDate)}
        </p>
      ) : null}
      {payments.nextChargeDate ? (
        <p className="muted" style={{ margin: 0, fontSize: "0.8125rem" }}>
          Next charge: <strong>{formatPaymentDate(payments.nextChargeDate)}</strong>
        </p>
      ) : null}
    </div>
  );
}

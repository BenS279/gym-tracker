import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  createCoachBillingPortal,
  createCoachCheckout,
  fetchCoachBilling,
} from "../../api";
import { useAuth } from "../../auth";
import {
  BillingHelpCopy,
  CancelAtPeriodEndHint,
  PaymentSummaryPanel,
  PreCheckoutSummary,
} from "../billing/BillingHelpCopy";
import { formatSubscriptionStatusLine } from "../../lib/formatSubscriptionStatus";

interface BillingPlan {
  name: string;
  amountFormatted: string;
  intervalLabel: string;
  checkoutSummary: string;
}

interface BillingState {
  billingLive: boolean;
  stripeConfigured: boolean;
  plan: BillingPlan | null;
  payments: {
    lastPaymentAmount: string | null;
    lastPaymentDate: string | null;
    nextChargeDate: string | null;
  } | null;
  subscription: {
    status: string;
    statusLabel?: string;
    statusLine?: string;
    trialEndsAt: string | null;
    trialDaysRemaining?: number | null;
    trialCountdownText?: string | null;
    subscriptionRenewsAt: string | null;
    cancelAtPeriodEnd?: boolean;
    billingEnabled: boolean;
    hasStripeCustomer: boolean;
    hasStripeSubscription: boolean;
    accessAllowed: boolean;
    blockedReason: string | null;
  };
}

export function CoachBillingSection() {
  const { refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<BillingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const billingNotice = searchParams.get("billing");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchCoachBilling();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load billing.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (billingNotice === "success") {
      setMessage("Subscription updated. It may take a moment to reflect here.");
      searchParams.delete("billing");
      setSearchParams(searchParams, { replace: true });
      void refreshUser();
      void load();
    } else if (billingNotice === "cancelled") {
      setMessage("Checkout cancelled.");
      searchParams.delete("billing");
      setSearchParams(searchParams, { replace: true });
    }
  }, [billingNotice, load, refreshUser, searchParams, setSearchParams]);

  async function startCheckout() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { url } = await createCoachCheckout();
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start checkout.");
      setBusy(false);
    }
  }

  async function openPortal() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { url } = await createCoachBillingPortal();
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open billing portal.");
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="muted">Loading billing…</p>;
  }

  if (!data) {
    return error ? <p className="error">{error}</p> : null;
  }

  const sub = data.subscription;
  const blocked = !sub.accessAllowed;
  const renewLabel = blocked ? "Renew now" : sub.hasStripeSubscription ? "Update subscription" : "Subscribe";
  const statusLine =
    sub.statusLine?.trim() ||
    formatSubscriptionStatusLine({
      status: sub.status,
      trialEndsAt: sub.trialEndsAt,
      subscriptionRenewsAt: sub.subscriptionRenewsAt,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    });
  const showPreCheckout =
    data.billingLive &&
    data.plan?.checkoutSummary &&
    (blocked || sub.status === "trialing" || sub.status === "past_due");

  return (
    <div className="settings-grid">
      {blocked ? (
        <div className="insight-banner" style={{ gridColumn: "1 / -1" }}>
          <span>
            <strong>{sub.blockedReason ?? "Subscription has expired. Renew now."}</strong>
          </span>
        </div>
      ) : null}

      {data.plan ? (
        <div style={{ gridColumn: "1 / -1" }}>
          <p style={{ margin: "0 0 0.25rem", fontWeight: 600 }}>{data.plan.name}</p>
          <p className="muted" style={{ margin: 0, fontSize: "0.875rem" }}>
            {data.plan.amountFormatted}/{data.plan.intervalLabel}
          </p>
        </div>
      ) : null}

      <p style={{ gridColumn: "1 / -1", margin: 0 }}>{statusLine}</p>

      {sub.status === "trialing" && sub.trialCountdownText ? (
        <p className="muted" style={{ gridColumn: "1 / -1", margin: 0, fontSize: "0.875rem" }}>
          {sub.trialCountdownText}
        </p>
      ) : null}

      <PaymentSummaryPanel payments={data.payments} />

      {sub.status === "active" && sub.cancelAtPeriodEnd ? <CancelAtPeriodEndHint /> : null}

      {showPreCheckout && data.plan ? (
        <PreCheckoutSummary summary={data.plan.checkoutSummary} />
      ) : null}

      {!data.billingLive ? (
        <p className="muted" style={{ gridColumn: "1 / -1", margin: 0, fontSize: "0.8125rem" }}>
          Paid billing is not live yet — your account stays free. When billing is enabled platform-wide,
          you will subscribe here to keep coach portal access after your trial.
        </p>
      ) : (
        <p className="muted" style={{ gridColumn: "1 / -1", margin: 0, fontSize: "0.8125rem" }}>
          Manage your coach subscription. If payment fails, your portal and linked clients are blocked
          until you renew.
        </p>
      )}

      {data.billingLive ? <BillingHelpCopy /> : null}

      {message ? (
        <p className="login-success" style={{ gridColumn: "1 / -1", margin: 0 }}>
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="login-error" style={{ gridColumn: "1 / -1", margin: 0 }}>
          {error}
        </p>
      ) : null}

      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", gridColumn: "1 / -1" }}>
        {data.billingLive && (blocked || sub.status === "trialing" || sub.status === "past_due") ? (
          <button type="button" className="btn" disabled={busy} onClick={() => void startCheckout()}>
            {busy ? "Redirecting…" : renewLabel}
          </button>
        ) : null}
        {data.billingLive && sub.hasStripeCustomer ? (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => void openPortal()}
          >
            Manage billing
          </button>
        ) : null}
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void load()}>
          Refresh
        </button>
      </div>
    </div>
  );
}

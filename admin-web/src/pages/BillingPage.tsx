import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api";

interface BillingSettingsResponse {
  settings: {
    globalEnabled: boolean;
    checkoutEnabled: boolean;
    defaultTrialDays: number;
  };
  stripe: {
    configured: boolean;
    description: string;
    hasSecretKey: boolean;
    hasWebhookSecret: boolean;
    hasPriceId: boolean;
    webhookUrl: string;
  };
  effective: {
    globalBillingEnabled: boolean;
    checkoutEnabled: boolean;
    billingOperational: boolean;
    envKillSwitch: boolean;
  };
}

interface BillingOverview {
  coaches: { total: number; byStatus: Record<string, number> };
  stripeLinked: { customers: number; subscriptions: number };
}

export function BillingPage() {
  const [data, setData] = useState<BillingSettingsResponse | null>(null);
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [globalEnabled, setGlobalEnabled] = useState(false);
  const [checkoutEnabled, setCheckoutEnabled] = useState(false);
  const [defaultTrialDays, setDefaultTrialDays] = useState(30);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [settingsRes, overviewRes] = await Promise.all([
        apiFetch<BillingSettingsResponse>("/billing/settings"),
        apiFetch<BillingOverview>("/billing/overview"),
      ]);
      setData(settingsRes);
      setOverview(overviewRes);
      setGlobalEnabled(settingsRes.settings.globalEnabled);
      setCheckoutEnabled(settingsRes.settings.checkoutEnabled);
      setDefaultTrialDays(settingsRes.settings.defaultTrialDays);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load billing settings.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty =
    Boolean(data) &&
    (globalEnabled !== data.settings.globalEnabled ||
      checkoutEnabled !== data.settings.checkoutEnabled ||
      defaultTrialDays !== data.settings.defaultTrialDays);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiFetch("/billing/settings", {
        method: "PATCH",
        body: {
          globalEnabled,
          checkoutEnabled: globalEnabled ? checkoutEnabled : false,
          defaultTrialDays,
        },
      });
      setMessage("Billing settings saved.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <h1>Billing</h1>
      </div>

      {error ? <p className="error">{error}</p> : null}
      {message ? <p style={{ color: "var(--success)" }}>{message}</p> : null}

      {!data ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <div className="card">
            <h2>Platform billing</h2>
            <p className="muted">
              Control coach trials and Stripe checkout without redeploying. Per-coach overrides
              are on each coach&apos;s{" "}
              <Link to="/users">user detail</Link> page.
            </p>

            {data.effective.envKillSwitch ? (
              <p className="error">
                <strong>COACH_BILLING_ENABLED=false</strong> is set on the API — global billing
                is forced off regardless of these toggles.
              </p>
            ) : null}

            <form onSubmit={onSave}>
              <label className="muted" style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
                <input
                  type="checkbox"
                  checked={globalEnabled}
                  onChange={(e) => {
                    setGlobalEnabled(e.target.checked);
                    if (!e.target.checked) setCheckoutEnabled(false);
                  }}
                />
                <span>
                  <strong>Global billing enabled</strong> — new coaches start on trial; trial
                  expiry can block access (unless complimentary).
                </span>
              </label>

              <label
                className="muted"
                style={{
                  display: "flex",
                  gap: "0.5rem",
                  marginBottom: "0.75rem",
                  opacity: globalEnabled ? 1 : 0.5,
                }}
              >
                <input
                  type="checkbox"
                  checked={checkoutEnabled}
                  disabled={!globalEnabled}
                  onChange={(e) => setCheckoutEnabled(e.target.checked)}
                />
                <span>
                  <strong>Stripe checkout live</strong> — coaches can subscribe and manage payment
                  in Settings (requires Stripe env vars below).
                </span>
              </label>

              <div className="field" style={{ maxWidth: "12rem" }}>
                <label htmlFor="trial-days">Default trial length (days)</label>
                <input
                  id="trial-days"
                  type="number"
                  min={0}
                  max={365}
                  value={defaultTrialDays}
                  disabled={!globalEnabled}
                  onChange={(e) => setDefaultTrialDays(Number(e.target.value))}
                />
              </div>

              <p className="muted" style={{ fontSize: "0.8125rem" }}>
                Effective now:{" "}
                {data.effective.billingOperational
                  ? "coaches can pay via Stripe"
                  : data.effective.checkoutEnabled
                    ? "checkout on but Stripe env incomplete"
                    : data.effective.globalBillingEnabled
                      ? "trials only (checkout off)"
                      : "all coaches complimentary / no trial enforcement"}
              </p>

              <button type="submit" className="btn" disabled={busy || !dirty}>
                {busy ? "Saving…" : "Save billing settings"}
              </button>
            </form>
          </div>

          <div className="card">
            <h2>Stripe configuration</h2>
            <p className="muted">
              Secrets stay in API environment variables (DigitalOcean). This panel only shows
              whether they are present.
            </p>
            <ul style={{ margin: 0, paddingLeft: "1.25rem" }}>
              <li>
                Status: <strong>{data.stripe.description}</strong>
              </li>
              <li>STRIPE_SECRET_KEY: {data.stripe.hasSecretKey ? "set" : "missing"}</li>
              <li>STRIPE_WEBHOOK_SECRET: {data.stripe.hasWebhookSecret ? "set" : "missing"}</li>
              <li>STRIPE_PRICE_ID: {data.stripe.hasPriceId ? "set" : "missing"}</li>
            </ul>
            <p className="muted" style={{ fontSize: "0.8125rem", marginBottom: 0 }}>
              Webhook URL: <code>{data.stripe.webhookUrl}</code>
            </p>
          </div>

          {overview ? (
            <div className="card">
              <h2>Coach subscriptions</h2>
              <p>
                Coaches: <strong>{overview.coaches.total}</strong>
              </p>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(overview.coaches.byStatus).map(([status, count]) => (
                      <tr key={status}>
                        <td>{status}</td>
                        <td>{count}</td>
                      </tr>
                    ))}
                    {Object.keys(overview.coaches.byStatus).length === 0 ? (
                      <tr>
                        <td colSpan={2} className="muted">
                          No subscription rows yet.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              <p className="muted" style={{ fontSize: "0.8125rem" }}>
                Stripe linked: {overview.stripeLinked.customers} customer(s),{" "}
                {overview.stripeLinked.subscriptions} subscription(s)
              </p>
              <Link to="/users">Manage coaches in Users →</Link>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}

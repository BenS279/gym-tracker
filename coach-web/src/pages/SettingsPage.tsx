import { FormEvent, useEffect, useState } from "react";
import { CoachBillingSection } from "../components/settings/CoachBillingSection";
import { authUpdateProfile } from "../api";
import { useAuth } from "../auth";
import { isCoachBillingLocked } from "../lib/billingAccess";

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const billingLocked = isCoachBillingLocked(user);
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDisplayName(user?.displayName ?? "");
    setEmail(user?.email ?? "");
  }, [user?.displayName, user?.email]);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    setBusy(true);
    try {
      await authUpdateProfile({
        displayName: displayName.trim(),
        email: email.trim(),
      });
      await refreshUser();
      setMessage("Profile saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!billingLocked ? (
      <div className="settings-section">
        <h3>Coach profile</h3>
        <div className="panel">
          <form className="panel-body settings-grid" onSubmit={onSave}>
            <div className="field">
              <label htmlFor="display-name">Display name</label>
              <input
                id="display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="username">Username</label>
              <input id="username" value={user?.username ?? ""} readOnly />
            </div>
            <div className="field">
              <label htmlFor="coach-code">Your coach code</label>
              <input id="coach-code" value={user?.coachCode ?? ""} readOnly />
              <p className="muted" style={{ fontSize: "0.75rem", marginTop: "0.35rem" }}>
                Share this code so clients can link to you when they sign up.
              </p>
            </div>
            {message ? <p className="login-success">{message}</p> : null}
            {error ? <p className="login-error">{error}</p> : null}
            <button type="submit" className="btn btn-secondary" style={{ justifySelf: "start" }} disabled={busy}>
              {busy ? "Saving…" : "Save profile"}
            </button>
          </form>
        </div>
      </div>
      ) : (
        <div className="settings-section">
          <h3>Account email</h3>
          <div className="panel">
            <div className="panel-body">
              <p className="muted" style={{ marginTop: 0 }}>
                An email is required on your account before you can renew. Current:{" "}
                <strong>{user?.email?.trim() || "not set"}</strong>
              </p>
              <form className="settings-grid" onSubmit={onSave}>
                <div className="field">
                  <label htmlFor="email-renew">Email</label>
                  <input
                    id="email-renew"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {error ? <p className="login-error">{error}</p> : null}
                {message ? <p className="login-success">{message}</p> : null}
                <button type="submit" className="btn btn-secondary" style={{ justifySelf: "start" }} disabled={busy}>
                  {busy ? "Saving…" : "Save email"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      <div className="settings-section">
        <h3>{billingLocked ? "Renew subscription" : "Billing"}</h3>
        <div className="panel">
          <div className="panel-body">
            <CoachBillingSection />
          </div>
        </div>
      </div>

      {!billingLocked ? (
      <>
      <div className="settings-section">
        <h3>Notifications</h3>
        <div className="panel">
          <div className="panel-body settings-grid">
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input type="checkbox" defaultChecked disabled />
              New daily check-in submitted
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input type="checkbox" defaultChecked disabled />
              New weekly check-in with photos
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input type="checkbox" defaultChecked disabled />
              New client message
            </label>
            <p className="muted" style={{ fontSize: "0.8125rem", margin: 0 }}>
              In-app notification feed is live. Push notifications and email alerts are planned for a
              future update.
            </p>
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>Client app</h3>
        <div className="panel">
          <div className="panel-body">
            <p className="muted" style={{ marginTop: 0 }}>
              Customise your clients&apos; app from the Client app page — branding, modules, theme,
              and portal URL.
            </p>
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>Team & access</h3>
        <div className="panel">
          <div className="panel-body">
            <p className="muted" style={{ marginTop: 0 }}>
              Admin accounts can access this coach portal. One coach per client; coaches may have
              unlimited clients.
            </p>
          </div>
        </div>
      </div>
      </>
      ) : null}
    </>
  );
}

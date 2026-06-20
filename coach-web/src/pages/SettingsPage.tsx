import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CoachBillingSection } from "../components/settings/CoachBillingSection";
import { SelfCoachSection } from "../components/settings/SelfCoachSection";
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

      {!billingLocked ? <SelfCoachSection /> : null}

      {!billingLocked ? (
      <>
      <div className="settings-section">
        <h3>Client app & content</h3>
        <div className="panel">
          <div className="panel-body">
            <p className="muted" style={{ marginTop: 0 }}>
              Customise branding and modules on the <Link to="/app">Client app</Link> page.
              Manage <Link to="/content">challenges and resources</Link> from Client content.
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
              unlimited clients. You can also add yourself as a client under Settings to manage your
              own training here.
            </p>
          </div>
        </div>
      </div>
      </>
      ) : null}
    </>
  );
}

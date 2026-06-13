import { FormEvent, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { fetchSiteConfig } from "../api";
import { useAuth } from "../auth";
import { isCoachBillingLocked } from "../lib/billingAccess";
import { IconDumbbell } from "../components/icons";
import { LegalFooterLinks } from "../components/legal/LegalDocumentPage";
import { IosAddToHomePrompt } from "../../../shared/ios-add-to-home/IosAddToHomePrompt";

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [coachSignupEnabled, setCoachSignupEnabled] = useState(false);

  useEffect(() => {
    fetchSiteConfig()
      .then((cfg) => setCoachSignupEnabled(cfg.coachSignupEnabled))
      .catch(() => setCoachSignupEnabled(false));
  }, []);

  if (!loading && user) {
    return <Navigate to={isCoachBillingLocked(user) ? "/settings" : "/"} replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  const canSubmit = Boolean(username.trim() && password && !busy);

  return (
    <div className="login-page">
      <div className="login-inner">
        <div className="login-logo-wrap" aria-hidden>
          <IconDumbbell size={36} />
        </div>
        <h1 className="login-title">YourPT.app</h1>
        <p className="login-subtitle">Sign in to continue</p>

        <form className="login-form" onSubmit={onSubmit}>
          <label className="login-label" htmlFor="username">
            Username
          </label>
          <input
            id="username"
            className="login-input"
            autoComplete="username"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          <label className="login-label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            className="login-input"
            type="password"
            autoComplete="current-password"
            autoCapitalize="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error ? <p className="login-error">{error}</p> : null}

          <button type="submit" className="login-submit" disabled={!canSubmit}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="login-switch">
          <Link to="/forgot-password">Forgot password?</Link>
        </p>
        {coachSignupEnabled ? (
          <p className="login-switch">
            New coach? <Link to="/signup">Create account</Link>
          </p>
        ) : (
          <p className="login-switch muted" style={{ fontSize: "0.875rem" }}>
            Coach sign-up is by invitation during the pilot. Contact{" "}
            <a href="mailto:support@yourpt.app">support@yourpt.app</a>.
          </p>
        )}
        <LegalFooterLinks />
      </div>
      <IosAddToHomePrompt />
    </div>
  );
}

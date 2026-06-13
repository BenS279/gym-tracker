import { FormEvent, useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { authRegister, fetchSiteConfig } from "../api";
import { useAuth } from "../auth";
import { IconDumbbell } from "../components/icons";
import { LegalFooterLinks } from "../components/legal/LegalDocumentPage";
import { IosAddToHomePrompt } from "../../../shared/ios-add-to-home/IosAddToHomePrompt";

export function SignupPage() {
  const { user, loading, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [coachSignupEnabled, setCoachSignupEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    fetchSiteConfig()
      .then((cfg) => setCoachSignupEnabled(cfg.coachSignupEnabled))
      .catch(() => setCoachSignupEnabled(false));
  }, []);

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  if (coachSignupEnabled === false) {
    return (
      <div className="login-page">
        <div className="login-inner">
          <div className="login-logo-wrap" aria-hidden>
            <IconDumbbell size={36} />
          </div>
          <h1 className="login-title">Coach sign-up closed</h1>
          <p className="login-subtitle">
            We&apos;re onboarding pilot coaches by invitation. Email{" "}
            <a href="mailto:support@yourpt.app">support@yourpt.app</a> for access.
          </p>
          <p className="login-switch">
            <Link to="/login">Back to sign in</Link>
          </p>
          <LegalFooterLinks />
        </div>
        <IosAddToHomePrompt />
      </div>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!acceptTerms) {
      setError("Accept the Terms and Privacy Policy to continue.");
      return;
    }
    setBusy(true);
    try {
      await authRegister({
        username: username.trim(),
        email: email.trim(),
        password,
        displayName: displayName.trim() || undefined,
        acceptTerms: true,
      });
      await refreshUser();
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setBusy(false);
    }
  }

  const canSubmit =
    Boolean(username.trim() && email.trim() && password && confirmPassword && acceptTerms) &&
    !busy &&
    coachSignupEnabled !== false;

  if (coachSignupEnabled === null) {
    return (
      <div className="login-page">
        <div className="login-inner">
          <p className="login-subtitle">Loading…</p>
        </div>
        <IosAddToHomePrompt />
      </div>
    );
  }

  return (
    <div className="login-page">
      <div className="login-inner">
        <div className="login-logo-wrap" aria-hidden>
          <IconDumbbell size={36} />
        </div>
        <h1 className="login-title">Coach sign up</h1>
        <p className="login-subtitle">Free while in early access — manage clients from your portal</p>

        <form className="login-form" onSubmit={onSubmit}>
          <label className="login-label" htmlFor="display-name">
            Display name
          </label>
          <input
            id="display-name"
            className="login-input"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />

          <label className="login-label" htmlFor="username">
            Username
          </label>
          <input
            id="username"
            className="login-input"
            autoComplete="username"
            autoCapitalize="off"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          <label className="login-label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            className="login-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <label className="login-label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            className="login-input"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <label className="login-label" htmlFor="confirm-password">
            Confirm password
          </label>
          <input
            id="confirm-password"
            className="login-input"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />

          <label className="login-terms">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
            />
            <span>
              I agree to the{" "}
              <Link to="/legal/terms">Terms</Link> and{" "}
              <Link to="/legal/privacy">Privacy Policy</Link>
            </span>
          </label>

          {error ? <p className="login-error">{error}</p> : null}

          <button type="submit" className="login-submit" disabled={!canSubmit}>
            {busy ? "Creating account…" : "Create coach account"}
          </button>
        </form>

        <p className="login-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
        <LegalFooterLinks />
      </div>
      <IosAddToHomePrompt />
    </div>
  );
}

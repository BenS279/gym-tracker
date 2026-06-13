import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { authForgotPassword } from "../api";
import { IconDumbbell } from "../components/icons";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await authForgotPassword(email.trim());
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-inner">
        <div className="login-logo-wrap" aria-hidden>
          <IconDumbbell size={36} />
        </div>
        <h1 className="login-title">Forgot password</h1>
        <p className="login-subtitle">We will email a reset link if an account exists</p>

        <form className="login-form" onSubmit={onSubmit}>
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

          {message ? <p className="login-success">{message}</p> : null}
          {error ? <p className="login-error">{error}</p> : null}

          <button type="submit" className="login-submit" disabled={!email.trim() || busy}>
            {busy ? "Sending…" : "Send reset link"}
          </button>
        </form>

        <p className="login-switch">
          <Link to="/login">Back to sign in</Link>
        </p>
      </div>
    </div>
  );
}

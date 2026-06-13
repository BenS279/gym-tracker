import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { authResetPassword } from "../api";

export function RecoverPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = useMemo(() => params.get("token")?.trim() ?? "", [params]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      setError("Missing reset token. Use the link from your email.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await authResetPassword(token, newPassword);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="login-page">
        <div className="login-inner">
          <h1 className="login-title">Password updated</h1>
          <p className="login-subtitle">Sign in with your new password.</p>
          <button type="button" className="login-submit" onClick={() => navigate("/login")}>
            Sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="login-page">
      <div className="login-inner">
        <h1 className="login-title">Choose a new password</h1>
        {!token ? (
          <p className="login-subtitle">
            Invalid link.{" "}
            <Link to="/forgot-password">Request a new reset email</Link>.
          </p>
        ) : (
          <p className="login-subtitle">Enter a new password for your coach account.</p>
        )}

        <form className="login-form" onSubmit={onSubmit}>
          <label className="login-label" htmlFor="new-password">
            New password
          </label>
          <input
            id="new-password"
            className="login-input"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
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

          {error ? <p className="login-error">{error}</p> : null}

          <button
            type="submit"
            className="login-submit"
            disabled={!token || newPassword.length < 10 || busy}
          >
            {busy ? "Saving…" : "Save password"}
          </button>
        </form>
      </div>
    </div>
  );
}

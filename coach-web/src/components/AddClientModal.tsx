import { FormEvent, useState } from "react";
import { createClient } from "../api";

interface AddClientModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function AddClientModal({ open, onClose, onCreated }: AddClientModalProps) {
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [coachManagesPlans, setCoachManagesPlans] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await createClient({
        username: username.trim(),
        displayName: displayName.trim() || undefined,
        password: password || undefined,
        coachManagesPlans,
      });
      setUsername("");
      setDisplayName("");
      setPassword("");
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add client.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <form className="modal-card" onSubmit={onSubmit}>
        <h2>Add client</h2>
        <p className="muted" style={{ marginTop: 0, fontSize: "0.875rem" }}>
          Link an existing member by username, or create a new account (password required for new
          users).
        </p>

        <div className="field">
          <label htmlFor="add-username">Username</label>
          <input
            id="add-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="off"
          />
        </div>
        <div className="field">
          <label htmlFor="add-display">Display name (optional)</label>
          <input
            id="add-display"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="add-password">Password (new accounts only)</label>
          <input
            id="add-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <label style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
          <input
            type="checkbox"
            checked={coachManagesPlans}
            onChange={(e) => setCoachManagesPlans(e.target.checked)}
            style={{ marginTop: 4 }}
          />
          <span style={{ fontSize: "0.875rem" }}>Coach manages workout &amp; nutrition plans</span>
        </label>

        {error ? <p className="error">{error}</p> : null}

        <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
          <button type="submit" className="btn" disabled={busy || !username.trim()}>
            {busy ? "Saving…" : "Add client"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

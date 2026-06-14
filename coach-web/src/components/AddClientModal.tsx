import { FormEvent, useState } from "react";
import { createClient } from "../api";

interface AddClientModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function AddClientModal({ open, onClose, onCreated }: AddClientModalProps) {
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [linkExisting, setLinkExisting] = useState(false);
  const [coachManagesPlans, setCoachManagesPlans] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!open) return null;

  function resetForm() {
    setDisplayName("");
    setUsername("");
    setEmail("");
    setLinkExisting(false);
    setCoachManagesPlans(true);
    setError("");
    setSuccess("");
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const result = await createClient({
        displayName: displayName.trim() || undefined,
        username: username.trim(),
        email: linkExisting ? undefined : email.trim(),
        coachManagesPlans,
      });
      if (result.inviteSent) {
        setSuccess(`Invitation email sent to ${email.trim()}.`);
      } else if (result.pendingApproval) {
        if (result.linkRequestSent) {
          setSuccess(
            "Approval email sent to the member. They must accept before appearing on your roster."
          );
        } else {
          setSuccess("Link request could not be emailed.");
          setError(result.linkRequestError || "Could not send approval email.");
        }
      } else if (result.inviteError) {
        setSuccess(
          "Client added, but the invitation email could not be sent. They can use Forgot password on your portal."
        );
        setError(result.inviteError);
      } else if (linkExisting) {
        setSuccess("Existing member linked to your roster.");
      }
      if (result.client) {
        onCreated();
      }
      if (
        result.inviteSent ||
        result.client ||
        (result.pendingApproval && result.linkRequestSent)
      ) {
        setTimeout(() => {
          resetForm();
          onClose();
        }, 1800);
      } else {
        resetForm();
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add client.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <form className="modal-card" onSubmit={onSubmit}>
        <h2>{linkExisting ? "Link existing client" : "Invite new client"}</h2>
        <p className="muted" style={{ marginTop: 0, fontSize: "0.875rem" }}>
          {linkExisting
            ? "Connect a member who already has an account. They must approve by email before joining your roster."
            : "We will email them a link to set their password on your client portal."}
        </p>

        <div className="field">
          <label htmlFor="add-display">Display name</label>
          <input
            id="add-display"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            autoComplete="name"
            disabled={linkExisting}
          />
        </div>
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
        {!linkExisting ? (
          <div className="field">
            <label htmlFor="add-email">Email</label>
            <input
              id="add-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
        ) : null}
        <label style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
          <input
            type="checkbox"
            checked={coachManagesPlans}
            onChange={(e) => setCoachManagesPlans(e.target.checked)}
            style={{ marginTop: 4 }}
          />
          <span style={{ fontSize: "0.875rem" }}>Coach manages workout &amp; nutrition plans</span>
        </label>

        <p style={{ margin: "0.75rem 0 0", fontSize: "0.8125rem" }}>
          {linkExisting ? (
            <button
              type="button"
              className="btn-link"
              onClick={() => setLinkExisting(false)}
              style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "inherit", textDecoration: "underline" }}
            >
              Invite a new client instead
            </button>
          ) : (
            <button
              type="button"
              className="btn-link"
              onClick={() => setLinkExisting(true)}
              style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "inherit", textDecoration: "underline" }}
            >
              Link existing member instead
            </button>
          )}
        </p>

        {success ? <p className="login-success">{success}</p> : null}
        {error ? <p className="error">{error}</p> : null}

        <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
          <button
            type="submit"
            className="btn"
            disabled={
              busy ||
              !username.trim() ||
              (!linkExisting && !email.trim())
            }
          >
            {busy ? "Saving…" : linkExisting ? "Send approval request" : "Send invitation"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              resetForm();
              onClose();
            }}
            disabled={busy}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchSelfCoachClientStatus,
  linkSelfAsCoachClient,
  unlinkSelfAsCoachClient,
} from "../../api";
import { useAuth } from "../../auth";

export function SelfCoachSection() {
  const { user } = useAuth();
  const [linked, setLinked] = useState(false);
  const [coachManagesPlans, setCoachManagesPlans] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!user || user.role !== "coach") {
      setLinked(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const status = await fetchSelfCoachClientStatus();
      setLinked(status.linked);
      setCoachManagesPlans(status.coachManagesPlans);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load self-coaching status.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function enableSelfCoaching() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await linkSelfAsCoachClient({ coachManagesPlans: true });
      setLinked(true);
      setCoachManagesPlans(true);
      setMessage("You can now manage your own training from the Clients page.");
      window.dispatchEvent(new CustomEvent("coach-clients-refresh"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not enable self-coaching.");
    } finally {
      setBusy(false);
    }
  }

  async function disableSelfCoaching() {
    if (
      !confirm(
        "Stop coaching yourself? You will regain full plan editing in the mobile app."
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await unlinkSelfAsCoachClient();
      setLinked(false);
      setCoachManagesPlans(false);
      setMessage("Self-coaching disabled.");
      window.dispatchEvent(new CustomEvent("coach-clients-refresh"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disable self-coaching.");
    } finally {
      setBusy(false);
    }
  }

  if (!user || user.role !== "coach") {
    return null;
  }

  return (
    <div className="settings-section">
      <h3>Use the app as your own client</h3>
      <div className="panel">
        <div className="panel-body settings-grid">
          <p className="muted" style={{ margin: 0 }}>
            Add yourself to your client roster so you can build your workout, nutrition, and
            check-in plans in this coach portal, then follow them in the mobile app like any other
            client.
          </p>
          {loading ? (
            <p className="muted">Loading…</p>
          ) : linked ? (
            <>
              <p style={{ margin: 0 }}>
                <span className="badge success">Active</span>
                {coachManagesPlans ? (
                  <span className="badge muted" style={{ marginLeft: 6 }}>
                    plans locked in app
                  </span>
                ) : null}
              </p>
              <p className="muted" style={{ margin: 0, fontSize: "0.875rem" }}>
                Open{" "}
                <Link to={`/clients/${user.id}`}>your client profile</Link> to edit plans, daily
                log, and check-ins for yourself.
              </p>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <Link to={`/clients/${user.id}`} className="btn btn-secondary">
                  Open my client profile
                </Link>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => void disableSelfCoaching()}
                >
                  {busy ? "Saving…" : "Disable self-coaching"}
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ justifySelf: "start" }}
              disabled={busy}
              onClick={() => void enableSelfCoaching()}
            >
              {busy ? "Enabling…" : "Add myself as a client"}
            </button>
          )}
          {message ? <p className="login-success">{message}</p> : null}
          {error ? <p className="login-error">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}

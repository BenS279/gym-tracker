import { useEffect, useState } from "react";
import { apiFetch, getToken } from "../api";

interface PlanControlState {
  isCoached: boolean;
  coachManagesPlans: boolean;
}

export function PlanControlToggle({ clientId }: { clientId: string }) {
  const [state, setState] = useState<PlanControlState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!getToken()) {
      setState({ isCoached: false, coachManagesPlans: false });
      return;
    }
    apiFetch<PlanControlState & { clientId: string }>(`/clients/${clientId}/plan-control`)
      .then((data) =>
        setState({
          isCoached: data.isCoached,
          coachManagesPlans: data.coachManagesPlans,
        })
      )
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load setting."));
  }, [clientId]);

  async function toggle() {
    if (!state || !getToken()) return;
    setBusy(true);
    setError("");
    try {
      const next = !state.coachManagesPlans;
      const data = await apiFetch<PlanControlState & { clientId: string }>(
        `/clients/${clientId}/plan-control`,
        { method: "PATCH", body: { coachManagesPlans: next } }
      );
      setState({
        isCoached: data.isCoached,
        coachManagesPlans: data.coachManagesPlans,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update.");
    } finally {
      setBusy(false);
    }
  }

  if (!getToken()) {
    return (
      <p className="muted" style={{ fontSize: "0.875rem" }}>
        Sign in with a coach or admin account (API login) to change this setting.
      </p>
    );
  }

  if (!state) {
    return <p className="muted">Loading plan control…</p>;
  }

  return (
    <div className="settings-grid">
      <label style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={state.coachManagesPlans}
          disabled={busy}
          onChange={() => void toggle()}
          style={{ marginTop: 4 }}
        />
        <span>
          <strong>Coach manages workout &amp; nutrition plans</strong>
          <span className="muted" style={{ display: "block", fontSize: "0.8125rem", marginTop: 4 }}>
            When enabled, the client can view plans and log workouts, but cannot edit meal plans,
            workout programs, or the coaching roadmap in their app.
          </span>
        </span>
      </label>
      {error ? <p className="error">{error}</p> : null}
      {!state.isCoached && !state.coachManagesPlans ? (
        <p className="muted" style={{ fontSize: "0.8125rem", margin: 0 }}>
          Turn on to lock plan editing in the mobile app and manage plans from this coach portal
          {clientId ? "" : " for this client"}.
        </p>
      ) : null}
    </div>
  );
}

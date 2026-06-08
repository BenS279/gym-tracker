import { useCallback, useEffect, useState } from "react";
import { fetchClientCardioTargets, getToken, saveClientCardioTargets } from "../../api";
import type { CardioTargets } from "../../lib/cardioTargets";

interface ClientCardioTargetsEditorProps {
  clientId: string;
}

export function ClientCardioTargetsEditor({ clientId }: ClientCardioTargetsEditorProps) {
  const [stepsTarget, setStepsTarget] = useState("10000");
  const [cardioCalories, setCardioCalories] = useState("200");
  const [cardioSessions, setCardioSessions] = useState("4");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fill = useCallback((targets: CardioTargets) => {
    setStepsTarget(String(targets.stepsTarget));
    setCardioCalories(String(targets.cardioCalories));
    setCardioSessions(String(targets.cardioSessions));
  }, []);

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    fetchClientCardioTargets(clientId)
      .then((res) => fill(res.targets))
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load targets."))
      .finally(() => setLoading(false));
  }, [clientId, fill]);

  async function save() {
    if (!getToken()) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        stepsTarget: Number(stepsTarget),
        cardioCalories: Number(cardioCalories),
        cardioSessions: Number(cardioSessions),
      };
      const res = await saveClientCardioTargets(clientId, payload);
      fill(res.targets);
      setMessage("Targets saved. The client will see these on Cardio & Steps.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save targets.");
    } finally {
      setSaving(false);
    }
  }

  if (!getToken()) {
    return (
      <p className="muted" style={{ fontSize: "0.875rem" }}>
        Sign in to edit cardio and steps targets.
      </p>
    );
  }

  if (loading) {
    return <p className="muted">Loading targets…</p>;
  }

  return (
    <div className="settings-grid">
      <p className="muted" style={{ fontSize: "0.8125rem", margin: 0 }}>
        Weekly targets shown at the top of the client&apos;s Cardio &amp; Steps page. Changes sync to
        their coaching roadmap.
      </p>
      <div className="field">
        <label htmlFor={`steps-${clientId}`}>Steps target</label>
        <input
          id={`steps-${clientId}`}
          type="number"
          min={0}
          value={stepsTarget}
          onChange={(e) => setStepsTarget(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={`cal-${clientId}`}>Cardio calories (per session)</label>
        <input
          id={`cal-${clientId}`}
          type="number"
          min={0}
          value={cardioCalories}
          onChange={(e) => setCardioCalories(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={`sess-${clientId}`}>Sessions per week</label>
        <input
          id={`sess-${clientId}`}
          type="number"
          min={0}
          value={cardioSessions}
          onChange={(e) => setCardioSessions(e.target.value)}
        />
      </div>
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
        <button type="button" className="btn" disabled={saving} onClick={() => void save()}>
          {saving ? "Saving…" : "Save targets"}
        </button>
        {message ? (
          <span className="muted" style={{ fontSize: "0.8125rem" }}>
            {message}
          </span>
        ) : null}
      </div>
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}

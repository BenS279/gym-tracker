import { useCallback, useEffect, useState } from "react";
import { fetchClientCheckInReminders, saveClientCheckInReminders, getToken } from "../../api";

const WEEKDAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface ClientCheckInRemindersEditorProps {
  clientId: string;
}

export function ClientCheckInRemindersEditor({ clientId }: ClientCheckInRemindersEditorProps) {
  const [dailyEnabled, setDailyEnabled] = useState(false);
  const [dailyTime, setDailyTime] = useState("09:00");
  const [weeklyEnabled, setWeeklyEnabled] = useState(false);
  const [weeklyTime, setWeeklyTime] = useState("10:00");
  const [weeklyDay, setWeeklyDay] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fill = useCallback(
    (settings: {
      dailyReminderEnabled: boolean;
      dailyReminderTime: string;
      weeklyReminderEnabled: boolean;
      weeklyReminderTime: string;
      weeklyCheckInDay: number;
    }) => {
      setDailyEnabled(settings.dailyReminderEnabled);
      setDailyTime(settings.dailyReminderTime);
      setWeeklyEnabled(settings.weeklyReminderEnabled);
      setWeeklyTime(settings.weeklyReminderTime);
      setWeeklyDay(settings.weeklyCheckInDay);
    },
    []
  );

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    fetchClientCheckInReminders(clientId)
      .then((res) => fill(res.settings))
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load reminders."))
      .finally(() => setLoading(false));
  }, [clientId, fill]);

  async function save() {
    if (!getToken()) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await saveClientCheckInReminders(clientId, {
        dailyReminderEnabled: dailyEnabled,
        dailyReminderTime: dailyTime,
        weeklyReminderEnabled: weeklyEnabled,
        weeklyReminderTime: weeklyTime,
        weeklyCheckInDay: weeklyDay,
      });
      fill(res.settings);
      setMessage("Reminder settings saved. Clients receive in-app notifications at the scheduled times.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save reminders.");
    } finally {
      setSaving(false);
    }
  }

  if (!getToken()) {
    return (
      <p className="muted" style={{ fontSize: "0.875rem" }}>
        Sign in to configure check-in reminders.
      </p>
    );
  }

  if (loading) {
    return <p className="muted">Loading reminder settings…</p>;
  }

  return (
    <div className="settings-grid">
      <p className="muted" style={{ fontSize: "0.8125rem", margin: 0 }}>
        Send in-app notifications to remind this client to complete their daily and weekly check-ins.
        Times use UK local time (Europe/London).
      </p>

      <div className="field">
        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <input
            type="checkbox"
            checked={dailyEnabled}
            onChange={(e) => setDailyEnabled(e.target.checked)}
          />
          Daily check-in reminder
        </label>
        {dailyEnabled ? (
          <input
            type="time"
            value={dailyTime}
            onChange={(e) => setDailyTime(e.target.value)}
            style={{ marginTop: "0.35rem", maxWidth: 160 }}
          />
        ) : null}
      </div>

      <div className="field">
        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <input
            type="checkbox"
            checked={weeklyEnabled}
            onChange={(e) => setWeeklyEnabled(e.target.checked)}
          />
          Weekly check-in reminder
        </label>
        {weeklyEnabled ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.35rem" }}>
            <select
              value={weeklyDay}
              onChange={(e) => setWeeklyDay(Number(e.target.value))}
              style={{ minWidth: 140 }}
            >
              {WEEKDAY_LABELS.map((label, idx) => (
                <option key={label} value={idx}>
                  {label}
                </option>
              ))}
            </select>
            <input
              type="time"
              value={weeklyTime}
              onChange={(e) => setWeeklyTime(e.target.value)}
              style={{ maxWidth: 160 }}
            />
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
        <button type="button" className="btn btn-sm" disabled={saving} onClick={() => void save()}>
          {saving ? "Saving…" : "Save reminders"}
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

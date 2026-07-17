import { useCallback, useEffect, useState } from "react";
import { fetchClientCheckInReminders, saveClientCheckInReminders, getToken } from "../../api";
import { WEEKDAY_LABELS } from "../../lib/checkInForm";

interface ClientCheckInRemindersEditorProps {
  clientId: string;
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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
      setMessage("Reminder settings saved. The client will see in-app notifications at the scheduled times.");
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
    <div className="check-in-reminders-editor">
      <div className="check-in-reminders-intro">
        <strong>In-app reminders</strong>
        <p>
          Nudge this client to complete check-ins with notifications in their app feed. Times use UK
          local time (Europe/London). Reminders are skipped if they have already checked in.
        </p>
      </div>

      <div className="check-in-reminders-grid">
        <section
          className={`check-in-reminder-card${dailyEnabled ? " active" : ""}`}
          aria-labelledby={`daily-reminder-${clientId}`}
        >
          <div className="check-in-reminder-card-head">
            <div>
              <h4 id={`daily-reminder-${clientId}`}>Daily check-in</h4>
              <p className="muted">Morning nudge to log weight, steps, and habits.</p>
            </div>
            <label className="check-in-reminder-switch">
              <input
                type="checkbox"
                checked={dailyEnabled}
                onChange={(e) => setDailyEnabled(e.target.checked)}
              />
              <span>{dailyEnabled ? "On" : "Off"}</span>
            </label>
          </div>
          {dailyEnabled ? (
            <div className="check-in-reminder-card-body">
              <label className="field" style={{ margin: 0 }}>
                <span>Send at</span>
                <input
                  type="time"
                  value={dailyTime}
                  onChange={(e) => setDailyTime(e.target.value)}
                />
              </label>
            </div>
          ) : null}
        </section>

        <section
          className={`check-in-reminder-card${weeklyEnabled ? " active" : ""}`}
          aria-labelledby={`weekly-reminder-${clientId}`}
        >
          <div className="check-in-reminder-card-head">
            <div>
              <h4 id={`weekly-reminder-${clientId}`}>Weekly check-in</h4>
              <p className="muted">Reminder on their weekly check-in day with progress photos.</p>
            </div>
            <label className="check-in-reminder-switch">
              <input
                type="checkbox"
                checked={weeklyEnabled}
                onChange={(e) => setWeeklyEnabled(e.target.checked)}
              />
              <span>{weeklyEnabled ? "On" : "Off"}</span>
            </label>
          </div>
          {weeklyEnabled ? (
            <div className="check-in-reminder-card-body">
              <div className="field" style={{ margin: 0 }}>
                <span>Check-in day</span>
                <div className="check-in-reminder-day-row" role="group" aria-label="Weekly check-in day">
                  {WEEKDAY_SHORT.map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      className={`check-in-reminder-day${weeklyDay === idx ? " active" : ""}`}
                      aria-pressed={weeklyDay === idx}
                      title={WEEKDAY_LABELS[idx]}
                      onClick={() => setWeeklyDay(idx)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="field" style={{ margin: 0 }}>
                <span>Send at</span>
                <input
                  type="time"
                  value={weeklyTime}
                  onChange={(e) => setWeeklyTime(e.target.value)}
                />
              </label>
            </div>
          ) : null}
        </section>
      </div>

      <div className="check-in-reminders-actions">
        <button type="button" className="btn btn-sm" disabled={saving} onClick={() => void save()}>
          {saving ? "Saving…" : "Save reminders"}
        </button>
        {message ? <p className="check-in-reminders-success">{message}</p> : null}
      </div>
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}

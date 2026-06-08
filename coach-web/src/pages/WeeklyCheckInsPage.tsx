import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import {
  fetchWeeklyCheckIns,
  saveWeeklyCheckInDay,
} from "../api";
import { avatarHueFromId } from "../lib/avatarHue";
import { WEEKDAY_LABELS } from "../lib/checkInForm";
import { formatDateUk, formatRelativeSubmitted } from "../lib/checkIns";

interface WeeklySubmission {
  weekStart: string;
  values: Record<string, unknown>;
  photos: Record<string, string | null>;
  submittedAt: string | null;
  clientId: string;
  displayName: string;
  username: string;
}

export function WeeklyCheckInsPage() {
  const [submissions, setSubmissions] = useState<WeeklySubmission[]>([]);
  const [checkInDay, setCheckInDay] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingDay, setSavingDay] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selectedKey, setSelectedKey] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchWeeklyCheckIns({ weeks: 12, limit: 80 });
      setSubmissions(res.submissions as WeeklySubmission[]);
      setCheckInDay(res.weeklyCheckInDay ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load weekly check-ins.");
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = useMemo(
    () => submissions.find((s) => `${s.clientId}:${s.weekStart}` === selectedKey) ?? null,
    [submissions, selectedKey]
  );

  async function onSaveDay() {
    setSavingDay(true);
    setMessage("");
    setError("");
    try {
      await saveWeeklyCheckInDay(checkInDay);
      setMessage(`Weekly check-in day set to ${WEEKDAY_LABELS[checkInDay]}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save check-in day.");
    } finally {
      setSavingDay(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Weekly check-ins</h1>
          <p>Review weekly submissions from your roster</p>
        </div>
        <Link to="/forms" className="btn btn-secondary">
          Edit weekly form
        </Link>
      </div>

      <div className="panel" style={{ marginBottom: "1.25rem" }}>
        <div className="panel-body" style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "flex-end" }}>
          <div className="field" style={{ minWidth: 220, margin: 0 }}>
            <label htmlFor="weekly-check-in-day">Weekly check-in day</label>
            <select
              id="weekly-check-in-day"
              value={checkInDay}
              onChange={(e) => setCheckInDay(Number(e.target.value))}
            >
              {WEEKDAY_LABELS.map((label, idx) => (
                <option key={label} value={idx}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="btn btn-sm" disabled={savingDay} onClick={() => void onSaveDay()}>
            {savingDay ? "Saving…" : "Save day"}
          </button>
          {message ? (
            <span className="muted" style={{ fontSize: "0.8125rem" }}>
              {message}
            </span>
          ) : null}
        </div>
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="dashboard-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <section className="panel">
          <div className="panel-header">
            <h2>Submissions</h2>
          </div>
          <div className="panel-body">
            {loading ? (
              <p className="muted">Loading…</p>
            ) : submissions.length === 0 ? (
              <p className="muted">No weekly check-ins submitted yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Week</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.map((s) => {
                      const key = `${s.clientId}:${s.weekStart}`;
                      return (
                        <tr
                          key={key}
                          className={selectedKey === key ? "row-active" : ""}
                          onClick={() => setSelectedKey(key)}
                          style={{ cursor: "pointer" }}
                        >
                          <td>
                            <div className="client-cell">
                              <Avatar
                                name={s.displayName}
                                hue={avatarHueFromId(s.clientId)}
                                size="sm"
                              />
                              <div>
                                <strong>{s.displayName}</strong>
                                <div className="muted" style={{ fontSize: "0.8125rem" }}>
                                  @{s.username}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>{formatDateUk(s.weekStart)}</td>
                          <td>{formatRelativeSubmitted(s.submittedAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>Detail</h2>
          </div>
          <div className="panel-body">
            {!selected ? (
              <p className="muted">Select a submission to review.</p>
            ) : (
              <>
                <p style={{ marginTop: 0 }}>
                  <strong>{selected.displayName}</strong>
                  <span className="muted"> · week of {formatDateUk(selected.weekStart)}</span>
                </p>
                <Link
                  to={`/clients/${selected.clientId}?tab=checkins`}
                  className="text-link"
                  style={{ display: "inline-block", marginBottom: "1rem" }}
                >
                  Open client profile →
                </Link>
                <dl className="detail-dl">
                  {Object.entries(selected.values).map(([key, value]) => {
                    if (value == null || value === "") return null;
                    if (typeof value === "string" && value.startsWith("data:image")) {
                      return (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>
                            <img
                              src={value}
                              alt={key}
                              style={{ maxWidth: "100%", borderRadius: 8, marginTop: 4 }}
                            />
                          </dd>
                        </div>
                      );
                    }
                    return (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{String(value)}</dd>
                      </div>
                    );
                  })}
                </dl>
              </>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

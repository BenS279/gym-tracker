import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchClientWeeklyCheckIns, saveClientWeeklyCheckInDay } from "../../api";
import { WEEKDAY_LABELS } from "../../lib/checkInForm";
import { formatDateUk, formatRelativeSubmitted } from "../../lib/checkIns";

interface WeeklySubmission {
  weekStart: string;
  values: Record<string, unknown>;
  photos: Record<string, string | null>;
  submittedAt: string | null;
}

interface ClientWeeklyCheckInsPanelProps {
  clientId: string;
  clientName: string;
  initialWeek?: string;
}

export function ClientWeeklyCheckInsPanel({
  clientId,
  clientName,
  initialWeek = "",
}: ClientWeeklyCheckInsPanelProps) {
  const [submissions, setSubmissions] = useState<WeeklySubmission[]>([]);
  const [checkInDay, setCheckInDay] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingDay, setSavingDay] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selectedWeek, setSelectedWeek] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchClientWeeklyCheckIns(clientId);
      const items = (res.submissions ?? []) as WeeklySubmission[];
      const submitted = items.filter((s) => s.submittedAt);
      setSubmissions(submitted);
      setCheckInDay(res.weeklyCheckInDay ?? 0);
      setSelectedWeek((prev) => {
        const preferred = prev || initialWeek;
        if (preferred && submitted.some((s) => s.weekStart === preferred)) return preferred;
        return submitted[0]?.weekStart ?? "";
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load weekly check-ins.");
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  }, [clientId, initialWeek]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = useMemo(
    () => submissions.find((s) => s.weekStart === selectedWeek) ?? null,
    [submissions, selectedWeek]
  );

  async function onSaveDay() {
    setSavingDay(true);
    setMessage("");
    setError("");
    try {
      await saveClientWeeklyCheckInDay(clientId, checkInDay);
      setMessage(`Weekly check-in day set to ${WEEKDAY_LABELS[checkInDay]} for ${clientName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save check-in day.");
    } finally {
      setSavingDay(false);
    }
  }

  if (loading) {
    return <div className="empty-state">Loading weekly check-ins…</div>;
  }

  return (
    <>
      <div className="panel" style={{ marginBottom: "1.25rem" }}>
        <div
          className="panel-body"
          style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "flex-end" }}
        >
          <div className="field" style={{ minWidth: 220, margin: 0 }}>
            <label htmlFor={`weekly-day-${clientId}`}>Weekly check-in day</label>
            <select
              id={`weekly-day-${clientId}`}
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
          <button
            type="button"
            className="btn btn-sm"
            disabled={savingDay}
            onClick={() => void onSaveDay()}
          >
            {savingDay ? "Saving…" : "Save day"}
          </button>
          <Link to="/forms" className="btn btn-secondary btn-sm">
            Edit weekly form
          </Link>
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
            <h2>{clientName}&apos;s weekly submissions</h2>
          </div>
          <div className="panel-body">
            {submissions.length === 0 ? (
              <p className="muted">No weekly check-ins submitted yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Week starting</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.map((s) => (
                      <tr
                        key={s.weekStart}
                        className={selectedWeek === s.weekStart ? "row-active" : ""}
                        onClick={() => setSelectedWeek(s.weekStart)}
                        style={{ cursor: "pointer" }}
                      >
                        <td>{formatDateUk(s.weekStart)}</td>
                        <td>{formatRelativeSubmitted(s.submittedAt)}</td>
                      </tr>
                    ))}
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
              <p className="muted">Select a week to review.</p>
            ) : (
              <>
                <p style={{ marginTop: 0 }}>
                  <strong>Week of {formatDateUk(selected.weekStart)}</strong>
                </p>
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

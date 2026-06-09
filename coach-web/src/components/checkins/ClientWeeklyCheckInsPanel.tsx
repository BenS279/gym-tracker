import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchClientWeeklyCheckIns,
  markWeeklyCheckInReviewed,
  saveClientWeeklyCheckInDay,
} from "../../api";
import { DEFAULT_WEEKLY_CHECK_IN_DAY, WEEKDAY_LABELS } from "../../lib/checkInForm";
import { formatDateUk, formatRelativeSubmitted } from "../../lib/checkIns";
import { WeeklyCheckInDetail, type WeeklyCheckInSubmission } from "./WeeklyCheckInDetail";

interface ClientWeeklyCheckInsPanelProps {
  clientId: string;
  clientName: string;
  initialWeek?: string;
}

function dispatchDashboardRefresh() {
  window.dispatchEvent(new CustomEvent("coach-dashboard-refresh"));
}

export function ClientWeeklyCheckInsPanel({
  clientId,
  clientName,
  initialWeek = "",
}: ClientWeeklyCheckInsPanelProps) {
  const [submissions, setSubmissions] = useState<WeeklyCheckInSubmission[]>([]);
  const [checkInDay, setCheckInDay] = useState(DEFAULT_WEEKLY_CHECK_IN_DAY);
  const [loading, setLoading] = useState(true);
  const [savingDay, setSavingDay] = useState(false);
  const [markingReview, setMarkingReview] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selectedWeek, setSelectedWeek] = useState("");
  const [view, setView] = useState<"list" | "detail">("list");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchClientWeeklyCheckIns(clientId);
      const items = (res.submissions ?? []) as WeeklyCheckInSubmission[];
      const submitted = items.filter((s) => s.submittedAt);
      setSubmissions(submitted);
      setCheckInDay(res.weeklyCheckInDay ?? DEFAULT_WEEKLY_CHECK_IN_DAY);
      setSelectedWeek((prev) => {
        const preferred = prev || initialWeek;
        if (preferred && submitted.some((s) => s.weekStart === preferred)) return preferred;
        return submitted[0]?.weekStart ?? "";
      });
      if (initialWeek && submitted.some((s) => s.weekStart === initialWeek)) {
        setView("detail");
      }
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

  function openDetail(weekStart: string) {
    setSelectedWeek(weekStart);
    setView("detail");
  }

  function closeDetail() {
    setView("list");
  }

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

  async function onMarkReviewed() {
    if (!selected) return;
    setMarkingReview(true);
    setError("");
    try {
      const res = await markWeeklyCheckInReviewed(clientId, selected.weekStart);
      const entry = res.entry as WeeklyCheckInSubmission;
      setSubmissions((prev) =>
        prev.map((s) => (s.weekStart === entry.weekStart ? { ...s, ...entry } : s))
      );
      dispatchDashboardRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark check-in complete.");
    } finally {
      setMarkingReview(false);
    }
  }

  if (loading) {
    return <div className="empty-state">Loading weekly check-ins…</div>;
  }

  if (view === "detail" && selected) {
    return (
      <>
        {error ? <p className="error">{error}</p> : null}
        <WeeklyCheckInDetail
          clientName={clientName}
          submission={selected}
          priorSubmissions={submissions}
          markingReview={markingReview}
          onMarkReviewed={() => void onMarkReviewed()}
          onBack={closeDetail}
        />
      </>
    );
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
          <Link to="/forms?form=weekly" className="btn btn-secondary btn-sm">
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
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((s) => (
                    <tr
                      key={s.weekStart}
                      onClick={() => openDetail(s.weekStart)}
                      style={{ cursor: "pointer" }}
                    >
                      <td>{formatDateUk(s.weekStart)}</td>
                      <td>{formatRelativeSubmitted(s.submittedAt)}</td>
                      <td>
                        {s.coachReviewedAt ? (
                          <span className="badge muted">Complete</span>
                        ) : (
                          <span className="badge accent">Needs review</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

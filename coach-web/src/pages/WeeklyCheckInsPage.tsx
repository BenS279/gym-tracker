import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { fetchWeeklyCheckIns } from "../api";
import { avatarHueFromId } from "../lib/avatarHue";
import { formatDateUk, formatRelativeSubmitted } from "../lib/checkIns";

interface WeeklySubmission {
  weekStart: string;
  submittedAt: string | null;
  coachReviewedAt?: string | null;
  clientId: string;
  displayName: string;
  username: string;
}

export function WeeklyCheckInsPage() {
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState<WeeklySubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchWeeklyCheckIns({ weeks: 12, limit: 80 });
      setSubmissions(res.submissions as WeeklySubmission[]);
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

  function openOnClient(s: WeeklySubmission) {
    const params = new URLSearchParams({
      tab: "weekly-checkins",
      week: s.weekStart,
    });
    navigate(`/clients/${s.clientId}?${params.toString()}`);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Weekly check-ins</h1>
          <p>Review weekly submissions from your roster</p>
        </div>
        <Link to="/app?section=forms&form=weekly" className="btn btn-secondary">
          Edit weekly form
        </Link>
      </div>

      {error ? <p className="error">{error}</p> : null}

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
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((s) => {
                    const key = `${s.clientId}:${s.weekStart}`;
                    return (
                      <tr
                        key={key}
                        onClick={() => openOnClient(s)}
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
                        <td>
                          {s.coachReviewedAt ? (
                            <span className="badge muted">Complete</span>
                          ) : (
                            <span className="badge accent">Needs review</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

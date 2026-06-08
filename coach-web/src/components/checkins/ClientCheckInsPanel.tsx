import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchClientDailyLog } from "../../api";
import {
  formatDateUk,
  formatRelativeSubmitted,
  isSubmitted,
  parseDailyLogEntry,
  sortEntriesByDateDesc,
  submissionKey,
} from "../../lib/checkIns";
import type { DailyLogEntry } from "../../types/dailyLog";
import { CheckInDetail } from "./CheckInDetail";

type Filter = "recent" | "all";

interface ClientCheckInsPanelProps {
  clientId: string;
  clientName: string;
}

export function ClientCheckInsPanel({ clientId, clientName }: ClientCheckInsPanelProps) {
  const [searchParams] = useSearchParams();
  const [entries, setEntries] = useState<DailyLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("recent");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchClientDailyLog(clientId);
      const parsed = (res.entries ?? []).map((e) =>
        parseDailyLogEntry(e as Record<string, unknown>)
      );
      setEntries(sortEntriesByDateDesc(parsed));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load check-ins.");
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (filter === "all") return entries;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    const cutoffIso = cutoff.toISOString().slice(0, 10);
    return entries.filter((e) => e.date >= cutoffIso && isSubmitted(e));
  }, [entries, filter]);

  useEffect(() => {
    const dateParam = searchParams.get("date");
    if (dateParam && entries.some((e) => e.date === dateParam)) {
      setSelectedDate(dateParam);
      return;
    }
    if (filtered.length && !selectedDate) {
      setSelectedDate(filtered[0]!.date);
    } else if (selectedDate && !filtered.some((e) => e.date === selectedDate)) {
      setSelectedDate(filtered[0]?.date ?? null);
    }
  }, [filtered, entries, searchParams, selectedDate]);

  const selected = filtered.find((e) => e.date === selectedDate) ?? null;

  if (loading) {
    return <div className="empty-state">Loading check-ins…</div>;
  }

  if (error) {
    return <p className="error">{error}</p>;
  }

  return (
    <>
      <div className="tabs">
        <button
          type="button"
          className={`tab${filter === "recent" ? " active" : ""}`}
          onClick={() => setFilter("recent")}
        >
          Last 30 days
        </button>
        <button
          type="button"
          className={`tab${filter === "all" ? " active" : ""}`}
          onClick={() => setFilter("all")}
        >
          All history
        </button>
      </div>

      <div className="two-col">
        <div className="panel">
          <div className="panel-header">
            <h2>Submissions</h2>
            <span className="muted" style={{ fontSize: "0.8125rem" }}>
              {filtered.length} day{filtered.length === 1 ? "" : "s"}
            </span>
          </div>
          {filtered.length === 0 ? (
            <div className="empty-state">No check-ins in this view.</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Weight</th>
                    <th>Steps</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((e) => {
                    const active = e.date === selectedDate;
                    const submitted = isSubmitted(e);
                    return (
                      <tr
                        key={submissionKey(clientId, e.date)}
                        className={active ? "row-active" : undefined}
                        style={{ cursor: "pointer" }}
                        onClick={() => setSelectedDate(e.date)}
                      >
                        <td>{formatDateUk(e.date)}</td>
                        <td>{e.weightKg != null ? `${e.weightKg} kg` : "—"}</td>
                        <td>{e.steps != null ? e.steps.toLocaleString() : "—"}</td>
                        <td>
                          <span className={`badge ${submitted ? "muted" : "warning"}`}>
                            {submitted ? formatRelativeSubmitted(e.submittedAt) : "Draft"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel">
          {selected ? (
            <CheckInDetail clientId={clientId} clientName={clientName} entry={selected} />
          ) : (
            <div className="empty-state">Select a check-in to review.</div>
          )}
        </div>
      </div>
    </>
  );
}

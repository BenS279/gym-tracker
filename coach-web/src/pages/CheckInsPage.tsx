import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { CheckInDetail } from "../components/checkins/CheckInDetail";
import { fetchCoachCheckIns } from "../api";
import { avatarHueFromId } from "../lib/avatarHue";
import {
  formatDateUk,
  formatRelativeSubmitted,
  submissionKey,
  toCheckInListItems,
  type CheckInListItem,
} from "../lib/checkIns";

type Filter = "recent" | "all";

export function CheckInsPage() {
  const [searchParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>("recent");
  const [items, setItems] = useState<CheckInListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedKey, setSelectedKey] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const days = filter === "recent" ? 7 : 90;
      const res = await fetchCoachCheckIns({ days, limit: 80 });
      setItems(toCheckInListItems(res.submissions));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load check-ins.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = useMemo(
    () => items.find((p) => p.key === selectedKey) ?? items[0] ?? null,
    [items, selectedKey]
  );

  useEffect(() => {
    const clientParam = searchParams.get("client");
    const dateParam = searchParams.get("date");
    if (clientParam && dateParam) {
      const key = submissionKey(clientParam, dateParam);
      if (items.some((i) => i.key === key)) {
        setSelectedKey(key);
        return;
      }
    }
    if (items.length && !selectedKey) {
      setSelectedKey(items[0]!.key);
    } else if (selectedKey && !items.some((i) => i.key === selectedKey)) {
      setSelectedKey(items[0]?.key ?? "");
    }
  }, [items, searchParams, selectedKey]);

  const recentCount = filter === "recent" ? items.length : null;

  return (
    <>
      {error ? <p className="error">{error}</p> : null}

      <div className="tabs">
        <button
          type="button"
          className={`tab${filter === "recent" ? " active" : ""}`}
          onClick={() => {
            setFilter("recent");
            setSelectedKey("");
          }}
        >
          Recent{recentCount != null && !loading ? ` (${recentCount})` : ""}
        </button>
        <button
          type="button"
          className={`tab${filter === "all" ? " active" : ""}`}
          onClick={() => {
            setFilter("all");
            setSelectedKey("");
          }}
        >
          Last 90 days
        </button>
      </div>

      <div className="two-col">
        <div className="panel">
          <div className="panel-header">
            <h2>Submissions</h2>
          </div>
          {loading ? (
            <div className="empty-state">Loading check-ins…</div>
          ) : items.length === 0 ? (
            <div className="empty-state">No submitted check-ins in this period.</div>
          ) : (
            items.map((p) => (
              <button
                key={p.key}
                type="button"
                className={`message-list-item${selected?.key === p.key ? " active" : ""}`}
                style={{ width: "100%", textAlign: "left", border: "none", background: "none" }}
                onClick={() => setSelectedKey(p.key)}
              >
                <Avatar name={p.displayName} hue={avatarHueFromId(p.clientId)} size="sm" />
                <div className="message-preview">
                  <strong>
                    {p.displayName} · {formatDateUk(p.date)}
                  </strong>
                  <p>Submitted {formatRelativeSubmitted(p.submittedAt)}</p>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="panel">
          {selected ? (
            <CheckInDetail
              clientId={selected.clientId}
              clientName={selected.displayName}
              entry={selected}
            />
          ) : (
            <div className="empty-state">No check-ins in this view.</div>
          )}
        </div>
      </div>
    </>
  );
}

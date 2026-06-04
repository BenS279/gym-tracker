import { useState } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { PlaceholderBanner } from "../components/PlaceholderBanner";
import { PENDING_CHECKINS, clientById } from "../mock/data";

type Filter = "all" | "daily" | "weekly" | "pending";

export function CheckInsPage() {
  const [filter, setFilter] = useState<Filter>("pending");
  const [selectedId, setSelectedId] = useState(PENDING_CHECKINS[0]?.id ?? "");

  const filtered = PENDING_CHECKINS.filter((p) => {
    if (filter === "all") return true;
    if (filter === "pending") return true;
    return p.type === filter;
  });

  const selected = filtered.find((p) => p.id === selectedId) ?? filtered[0];

  return (
    <>
      <PlaceholderBanner />

      <div className="tabs">
        {(
          [
            ["pending", "Awaiting review (8)"],
            ["daily", "Daily"],
            ["weekly", "Weekly"],
            ["all", "All"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`tab${filter === key ? " active" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="two-col">
        <div className="panel">
          <div className="panel-header">
            <h2>Submissions</h2>
          </div>
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`message-list-item${selected?.id === p.id ? " active" : ""}`}
              style={{ width: "100%", textAlign: "left", border: "none", background: "none" }}
              onClick={() => setSelectedId(p.id)}
            >
              <Avatar name={p.name} hue={p.avatarHue} size="sm" />
              <div className="message-preview">
                <strong>
                  {p.name} · {p.type === "weekly" ? "Weekly" : "Daily"}
                </strong>
                <p>Submitted {p.submittedAgo}</p>
              </div>
              <span className="badge danger">New</span>
            </button>
          ))}
        </div>

        <div className="panel">
          {selected ? (
            <>
              <div className="panel-header">
                <h2>{selected.name}</h2>
                <span className="badge muted">{selected.type} check-in</span>
              </div>
              <div className="panel-body">
                <div className="metrics-mini-grid" style={{ marginBottom: "1rem" }}>
                  <div className="metric-mini">
                    <div className="label">Weight</div>
                    <div className="value">82.4 kg</div>
                  </div>
                  <div className="metric-mini">
                    <div className="label">Steps</div>
                    <div className="value">8,420</div>
                  </div>
                  <div className="metric-mini">
                    <div className="label">Energy</div>
                    <div className="value">7 / 10</div>
                  </div>
                  <div className="metric-mini">
                    <div className="label">Trained</div>
                    <div className="value">Yes</div>
                  </div>
                </div>

                {selected.type === "weekly" ? (
                  <>
                    <h3 style={{ margin: "0 0 0.75rem", fontSize: "0.9rem" }}>Progress photos</h3>
                    <div className="photo-grid">
                      {["Front", "Side", "Back"].map((label) => (
                        <div key={label} className="photo-placeholder">
                          {label}
                        </div>
                      ))}
                    </div>
                    <p className="muted" style={{ marginTop: "0.75rem", fontSize: "0.8125rem" }}>
                      Weekly forms support coach-designed fields and client photo uploads.
                    </p>
                  </>
                ) : (
                  <p className="muted">Notes: Felt good today. Slight knee discomfort on squats.</p>
                )}

                <div className="field" style={{ marginTop: "1rem" }}>
                  <label htmlFor="coach-notes">Coach review notes</label>
                  <textarea id="coach-notes" placeholder="Add feedback for your client…" />
                </div>

                <div className="review-actions">
                  <button type="button" className="btn">
                    Mark reviewed
                  </button>
                  <button type="button" className="btn btn-secondary">
                    Request changes
                  </button>
                  <Link
                    to={`/clients/${clientById("c1")?.id ?? "c1"}`}
                    className="btn btn-ghost"
                  >
                    Open profile
                  </Link>
                </div>
              </div>
            </>
          ) : (
            <div className="empty-state">No check-ins in this view.</div>
          )}
        </div>
      </div>
    </>
  );
}

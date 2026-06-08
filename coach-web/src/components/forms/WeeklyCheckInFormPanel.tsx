import { CheckInFormPreview } from "./CheckInFormPreview";
import type { FormField } from "../../lib/checkInForm";

const PLANNED_WEEKLY_FIELDS: FormField[] = [
  { key: "avgWeight", type: "number", label: "Average weight (kg)", enabled: true, order: 0 },
  { key: "weeklyEnergy", type: "scale", label: "Weekly energy (1–10)", enabled: true, order: 1 },
  { key: "wins", type: "textarea", label: "Wins this week", placeholder: "What went well?", enabled: true, order: 2 },
  { key: "challenges", type: "textarea", label: "Challenges", placeholder: "What was hard?", enabled: true, order: 3 },
  { key: "waist", type: "number", label: "Measurements — waist (cm)", enabled: true, order: 4 },
];

export function WeeklyCheckInFormPanel() {
  return (
    <div className="dashboard-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
      <section className="panel">
        <div className="panel-header">
          <h2>Weekly check-in form</h2>
        </div>
        <div className="panel-body">
          <p className="muted" style={{ marginTop: 0, fontSize: "0.875rem" }}>
            Weekly review with progress photos is planned for a later phase. The member app&apos;s{" "}
            <strong>Weekly Habits</strong> grid already uses the same field config as the daily
            check-in form (weight, steps, energy, etc.).
          </p>
          <div className="insight-banner" style={{ marginTop: "1rem" }}>
            <span>Photo uploads (front / side / back) and a dedicated weekly submission flow are not editable yet.</span>
          </div>
          <ul className="muted" style={{ fontSize: "0.8125rem", paddingLeft: "1.25rem" }}>
            {PLANNED_WEEKLY_FIELDS.map((f) => (
              <li key={f.key}>
                {f.label} <span className="badge muted">{f.type}</span>
              </li>
            ))}
            <li>
              Progress photos <span className="badge warning">photos</span>
            </li>
          </ul>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Preview (planned)</h2>
        </div>
        <div className="panel-body">
          <CheckInFormPreview
            fields={PLANNED_WEEKLY_FIELDS}
            title="Weekly review"
            subtitle="Planned layout — not yet saved to the database."
          />
          <div className="photo-grid" style={{ marginTop: "1rem" }}>
            {["Front", "Side", "Back"].map((l) => (
              <div key={l} className="photo-placeholder">
                Upload {l}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

import { useState } from "react";
import { PlaceholderBanner } from "../components/PlaceholderBanner";
import { FORM_TEMPLATES } from "../mock/data";

const WEEKLY_FIELDS = [
  { label: "Average weight (kg)", type: "number" },
  { label: "Weekly energy (1–10)", type: "scale" },
  { label: "Progress photos (front / side / back)", type: "photos" },
  { label: "Wins this week", type: "textarea" },
  { label: "Challenges", type: "textarea" },
  { label: "Measurements — waist (cm)", type: "number" },
];

const DAILY_FIELDS = [
  { label: "Bodyweight", type: "number" },
  { label: "Steps", type: "number" },
  { label: "Trained today?", type: "toggle" },
  { label: "Daily energy", type: "scale" },
  { label: "Notes", type: "textarea" },
];

export function FormsPage() {
  const [editorType, setEditorType] = useState<"daily" | "weekly">("weekly");

  return (
    <>
      <PlaceholderBanner>
        <span>
          Coaches design daily and weekly forms here. Weekly forms include photo upload fields for
          clients.
        </span>
      </PlaceholderBanner>

      <div className="page-header">
        <div>
          <h1>Check-in forms</h1>
          <p>Templates assigned to clients — separate from legacy daily field config</p>
        </div>
        <button type="button" className="btn">
          New form template
        </button>
      </div>

      <div className="panel" style={{ marginBottom: "1.25rem" }}>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Template</th>
                <th>Type</th>
                <th>Fields</th>
                <th>Clients</th>
                <th>Updated</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {FORM_TEMPLATES.map((f) => (
                <tr key={f.id}>
                  <td>
                    <strong>{f.name}</strong>
                  </td>
                  <td>
                    <span className={`badge ${f.type === "weekly" ? "warning" : "muted"}`}>
                      {f.type}
                    </span>
                  </td>
                  <td>{f.fields}</td>
                  <td>{f.clientsAssigned}</td>
                  <td className="muted">{f.updatedAt}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm">
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dashboard-grid" style={{ gridTemplateColumns: "320px 1fr" }}>
        <section className="panel">
          <div className="panel-header">
            <h2>Form builder</h2>
          </div>
          <div className="panel-body">
            <div className="tabs" style={{ marginBottom: "1rem" }}>
              <button
                type="button"
                className={`tab${editorType === "daily" ? " active" : ""}`}
                onClick={() => setEditorType("daily")}
              >
                Daily
              </button>
              <button
                type="button"
                className={`tab${editorType === "weekly" ? " active" : ""}`}
                onClick={() => setEditorType("weekly")}
              >
                Weekly
              </button>
            </div>
            {(editorType === "weekly" ? WEEKLY_FIELDS : DAILY_FIELDS).map((field) => (
              <div key={field.label} className="form-field-row">
                <span style={{ flex: 1 }}>{field.label}</span>
                <span className="badge muted">{field.type}</span>
                <button type="button" className="btn btn-ghost btn-sm">
                  Edit
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: "0.75rem" }}>
              Add field
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>Preview — {editorType === "weekly" ? "Weekly" : "Daily"} form</h2>
          </div>
          <div className="panel-body">
            <div className="form-builder-preview">
              {editorType === "weekly" ? (
                <>
                  <p className="muted" style={{ marginTop: 0 }}>
                    Clients complete this once per week and can attach progress photos.
                  </p>
                  <div className="photo-grid" style={{ marginTop: "1rem" }}>
                    {["Front", "Side", "Back"].map((l) => (
                      <div key={l} className="photo-placeholder">
                        Upload {l}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="muted">Daily check-in fields render in the member app check-in screen.</p>
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

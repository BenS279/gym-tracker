import { Link } from "react-router-dom";
import type { DailyLogEntry } from "../../types/dailyLog";
import { formatDateUk } from "../../lib/checkIns";

interface CheckInDetailProps {
  clientId: string;
  clientName: string;
  entry: DailyLogEntry;
}

function displayWeight(kg: number | null): string {
  if (kg == null || Number.isNaN(kg)) return "—";
  return `${kg} kg`;
}

function displaySteps(steps: number | null): string {
  if (steps == null || Number.isNaN(steps)) return "—";
  return steps.toLocaleString();
}

function displayEnergy(energy: number | null): string {
  if (energy == null || Number.isNaN(energy)) return "—";
  return `${energy} / 10`;
}

function displayTrained(trained: boolean | null): string {
  if (trained === true) return "Yes";
  if (trained === false) return "No";
  return "—";
}

export function CheckInDetail({ clientId, clientName, entry }: CheckInDetailProps) {
  const submitted = Boolean(entry.submittedAt?.trim());

  return (
    <>
      <div className="panel-header">
        <h2>{clientName}</h2>
        <span className={`badge ${submitted ? "muted" : "warning"}`}>
          {submitted ? formatDateUk(entry.date) : "Draft"}
        </span>
      </div>
      <div className="panel-body">
        {!submitted ? (
          <p className="muted" style={{ marginBottom: "1rem" }}>
            This day has log data but the client has not submitted their check-in yet.
          </p>
        ) : null}

        <div className="metrics-mini-grid" style={{ marginBottom: "1rem" }}>
          <div className="metric-mini">
            <div className="label">Weight</div>
            <div className="value">{displayWeight(entry.weightKg)}</div>
          </div>
          <div className="metric-mini">
            <div className="label">Steps</div>
            <div className="value">{displaySteps(entry.steps)}</div>
          </div>
          <div className="metric-mini">
            <div className="label">Cardio (kcal)</div>
            <div className="value">
              {entry.cardioCalories != null ? entry.cardioCalories.toLocaleString() : "—"}
            </div>
          </div>
          <div className="metric-mini">
            <div className="label">Energy</div>
            <div className="value">{displayEnergy(entry.dailyEnergy)}</div>
          </div>
          <div className="metric-mini">
            <div className="label">Trained</div>
            <div className="value">{displayTrained(entry.trainedToday)}</div>
          </div>
        </div>

        {entry.offplanMeal ? (
          <p className="muted" style={{ marginBottom: "0.75rem" }}>
            <strong>Off-plan meal:</strong> {entry.offplanMeal}
          </p>
        ) : null}

        {entry.notes?.trim() ? (
          <p className="muted">
            <strong>Notes:</strong> {entry.notes}
          </p>
        ) : (
          <p className="muted">No notes for this day.</p>
        )}

        <div className="review-actions" style={{ marginTop: "1.25rem" }}>
          <Link to={`/clients/${clientId}?tab=checkins`} className="btn btn-secondary">
            Open client check-ins
          </Link>
        </div>
      </div>
    </>
  );
}

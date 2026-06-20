import { DaySummaryHeader } from "./DaySummaryHeader";
import { WorkoutDayEditor } from "./WorkoutDayEditor";
import {
  moveEditorDay,
  newEditorDay,
  repRangeTextFromSets,
  type EditorDay,
} from "../../lib/workoutProgramEditor";

type Props = {
  clientId: string;
  programId: number;
  name: string;
  isActive: boolean;
  days: EditorDay[];
  saving: boolean;
  hint: string;
  editingDayKey: string | null;
  onNameChange: (name: string) => void;
  onIsActiveChange: (active: boolean) => void;
  onDaysChange: (days: EditorDay[]) => void;
  onEditingDayKeyChange: (key: string | null) => void;
  onSave: () => void;
  onCancel: () => void;
};

function DayPreviewList({ day }: { day: EditorDay }) {
  if (day.dayType === "rest") {
    return <p className="muted builder-day-preview">Rest day — no exercises.</p>;
  }
  if (day.exercises.length === 0) {
    return (
      <p className="muted builder-day-preview">
        No exercises yet. Click <strong>Edit day</strong> to add movements.
      </p>
    );
  }
  return (
    <ul className="program-day-preview-list">
      {day.exercises.map((ex, i) => (
        <li key={`${day.clientKey}-ex-${i}`}>
          <span className="we-preview-ex-order">{i + 1}</span>
          <div className="we-preview-ex-main">
            <span className="we-preview-ex-name">{ex.exerciseName}</span>
            <span className="we-muted">
              {ex.sets.length}×{ex.repRangeText || repRangeTextFromSets(ex.sets)} · {ex.restSeconds}s
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function WorkoutPlanBuilder({
  clientId,
  programId,
  name,
  isActive,
  days,
  saving,
  hint,
  editingDayKey,
  onNameChange,
  onIsActiveChange,
  onDaysChange,
  onEditingDayKeyChange,
  onSave,
  onCancel,
}: Props) {
  const isNew = programId <= 0;
  const title = isNew ? "Create workout plan" : `Edit: ${name.trim() || "Untitled plan"}`;

  const updateDay = (clientKey: string, next: EditorDay) => {
    onDaysChange(days.map((d) => (d.clientKey === clientKey ? next : d)));
  };

  const removeDay = (clientKey: string) => {
    onDaysChange(days.filter((d) => d.clientKey !== clientKey));
    if (editingDayKey === clientKey) onEditingDayKeyChange(null);
  };

  const moveDay = (clientKey: string, direction: -1 | 1) => {
    onDaysChange(moveEditorDay(days, clientKey, direction));
  };

  return (
    <section className="programs-section programs-builder-section panel">
      <div className="builder-header">
        <div>
          <h2 className="programs-section-title">{title}</h2>
          <p className="programs-section-lead">
            {isNew
              ? "Step 1 — Name the plan. Step 2 — Add days and exercises. Save when you are done."
              : "Update details and training days, then save. Changes sync to the client app."}
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <div className="builder-steps panel-body">
        <div className="builder-step">
          <div className="builder-step-label">
            <span className="builder-step-num">1</span>
            <span>Plan details</span>
          </div>
          <div className="builder-step-content">
            <div className="field" style={{ maxWidth: 400 }}>
              <label htmlFor="builder-prog-name">Plan name</label>
              <input
                id="builder-prog-name"
                value={name}
                onChange={(e) => onNameChange(e.target.value)}
                placeholder="e.g. Push / Pull / Legs"
              />
            </div>
            <label className="workout-default-toggle">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => onIsActiveChange(e.target.checked)}
              />
              <span>
                <strong>Use as default plan</strong>
                <span className="muted"> — client opens this from Workouts on home</span>
              </span>
            </label>
          </div>
        </div>

        <div className="builder-step">
          <div className="builder-step-label">
            <span className="builder-step-num">2</span>
            <span>Training days</span>
          </div>
          <div className="builder-step-content">
            <p className="muted" style={{ margin: "0 0 1rem" }}>
              Add days in order, then use the arrows to reorder. Open each day to add exercises,
              sets, and rest.
            </p>

            {days.length === 0 ? (
              <p className="muted">Add your first workout or rest day below.</p>
            ) : (
              <div className="program-editor-days workout-editor-app">
                {days.map((day, di) => {
                  const isEditing = editingDayKey === day.clientKey;
                  const isRest = day.dayType === "rest";
                  return (
                    <div
                      key={day.clientKey}
                      className={`we-day-card builder-day-card${isEditing ? " is-editing-day" : ""}`}
                    >
                      <DaySummaryHeader
                        day={day}
                        dayIndex={di}
                        isEditing={isEditing}
                        canMoveUp={days.length > 1 && di > 0}
                        canMoveDown={days.length > 1 && di < days.length - 1}
                        onMoveUp={
                          days.length > 1 ? () => moveDay(day.clientKey, -1) : undefined
                        }
                        onMoveDown={
                          days.length > 1 ? () => moveDay(day.clientKey, 1) : undefined
                        }
                        onEdit={
                          isEditing
                            ? undefined
                            : () => onEditingDayKeyChange(day.clientKey)
                        }
                      />

                      {!isEditing ? <DayPreviewList day={day} /> : null}

                      {isEditing ? (
                        <>
                          <WorkoutDayEditor
                            clientId={clientId}
                            day={day}
                            dayIndex={di}
                            onChange={(next) => updateDay(day.clientKey, next)}
                            onRemove={() => removeDay(day.clientKey)}
                            onDone={() => onEditingDayKeyChange(null)}
                          />
                          <div className="we-day-save-footer">
                            <button
                              type="button"
                              className="btn we-btn-primary"
                              disabled={saving}
                              onClick={onSave}
                            >
                              {saving ? "Saving…" : isNew ? "Create plan" : "Save changes"}
                            </button>
                          </div>
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="builder-add-days">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  onEditingDayKeyChange(null);
                  onDaysChange([...days, newEditorDay(days.length)]);
                }}
              >
                + Workout day
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  onEditingDayKeyChange(null);
                  onDaysChange([...days, newEditorDay(days.length, "rest")]);
                }}
              >
                + Rest day
              </button>
            </div>
          </div>
        </div>

        {editingDayKey == null ? (
          <div className="builder-footer">
            <button type="button" className="btn" disabled={saving} onClick={onSave}>
              {saving ? "Saving…" : isNew ? "Create plan" : "Save plan"}
            </button>
            <button type="button" className="btn btn-ghost" disabled={saving} onClick={onCancel}>
              Cancel
            </button>
            {hint ? <p className="error">{hint}</p> : null}
          </div>
        ) : hint ? (
          <p className="error builder-footer-hint">{hint}</p>
        ) : null}
      </div>
    </section>
  );
}

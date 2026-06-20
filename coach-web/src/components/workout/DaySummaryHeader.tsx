import type { EditorDay } from "../../lib/workoutProgramEditor";

type Props = {
  day: EditorDay;
  dayIndex: number;
  isEditing: boolean;
  onEdit?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
};

export function DaySummaryHeader({
  day,
  dayIndex,
  isEditing,
  onEdit,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
}: Props) {
  const isRest = day.dayType === "rest";
  const title = day.name.trim() || (isRest ? "Rest day" : `Day ${dayIndex + 1}`);
  const showReorder = Boolean(onMoveUp || onMoveDown);

  return (
    <div className="we-day-summary">
      <div className="we-day-summary-main">
        <span className="we-day-index-label">Day {dayIndex + 1}</span>
        <h3 className="we-day-title">{title}</h3>
        <div className="we-day-meta">
          <span className={`we-type-pill${isRest ? " is-rest" : ""}`}>
            {isRest ? "Rest" : "Workout"}
          </span>
          {!isRest ? (
            <span className="we-day-meta-text">
              {day.exercises.length} exercise{day.exercises.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
      </div>
      <div className="we-day-summary-actions">
        {showReorder ? (
          <div className="we-day-reorder">
            <button
              type="button"
              className="we-day-reorder-btn"
              disabled={!canMoveUp}
              aria-label={`Move ${title} up`}
              title="Move up"
              onClick={onMoveUp}
            >
              ↑
            </button>
            <button
              type="button"
              className="we-day-reorder-btn"
              disabled={!canMoveDown}
              aria-label={`Move ${title} down`}
              title="Move down"
              onClick={onMoveDown}
            >
              ↓
            </button>
          </div>
        ) : null}
        {!isEditing && onEdit ? (
          <button type="button" className="we-edit-day-btn" onClick={onEdit}>
            Edit day
          </button>
        ) : null}
      </div>
    </div>
  );
}

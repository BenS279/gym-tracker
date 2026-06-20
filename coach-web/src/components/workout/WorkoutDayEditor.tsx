import { useEffect, useState } from "react";
import { InlineExerciseField } from "./InlineExerciseField";
import {
  displayRepRangeText,
  exerciseRowFromPick,
  moveEditorExercise,
  parseRepRangeText,
  type EditorDay,
  type EditorExercise,
} from "../../lib/workoutProgramEditor";
import type { ExerciseSearchResult } from "../../types/workout";

type Props = {
  clientId: string;
  day: EditorDay;
  dayIndex: number;
  onChange: (day: EditorDay) => void;
  onRemove: () => void;
  onDone: () => void;
};

function ExerciseEditorBlock({
  clientId,
  exercise,
  index,
  onChange,
  onRemove,
  isReplacing,
  onStartReplace,
  onSelectReplace,
  onCancelReplace,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
}: {
  clientId: string;
  exercise: EditorExercise;
  index: number;
  onChange: (ex: EditorExercise) => void;
  onRemove: () => void;
  isReplacing: boolean;
  onStartReplace: () => void;
  onSelectReplace: (picked: ExerciseSearchResult) => void;
  onCancelReplace: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  const [setsText, setSetsText] = useState(() => String(exercise.sets.length));
  const [repsText, setRepsText] = useState(() => displayRepRangeText(exercise));
  const [restText, setRestText] = useState(() => String(exercise.restSeconds));

  useEffect(() => {
    setSetsText(String(exercise.sets.length));
    setRepsText(displayRepRangeText(exercise));
    setRestText(String(exercise.restSeconds));
  }, [exercise.exerciseId, index]);

  const applySetsCount = (count: number) => {
    const n = Math.max(1, Math.min(12, count));
    const repRanges = parseRepRangeText(repsText, n);
    const sets = Array.from({ length: n }, (_, i) => ({
      setNumber: i + 1,
      repMin: repRanges[i]?.repMin ?? 8,
      repMax: repRanges[i]?.repMax ?? 12,
    }));
    onChange({ ...exercise, sets });
    setSetsText(String(n));
  };

  const applyRepRange = (raw: string) => {
    const text = raw.trim() || "8-12";
    const parsed = parseRepRangeText(text, exercise.sets.length);
    const sets = exercise.sets.map((s, i) => ({
      ...s,
      setNumber: i + 1,
      repMin: parsed[i]?.repMin ?? 8,
      repMax: parsed[i]?.repMax ?? 12,
    }));
    onChange({ ...exercise, repRangeText: text, sets });
    setRepsText(text);
  };

  return (
    <div className="we-exercise-card">
      <div className="we-exercise-card-top">
        <span className="we-exercise-order">{index + 1}</span>
        <div className="we-exercise-name-field">
          <InlineExerciseField
            clientId={clientId}
            exerciseName={exercise.exerciseName}
            active={isReplacing}
            onActivate={onStartReplace}
            onSelect={onSelectReplace}
            onClose={onCancelReplace}
          />
        </div>
        {onMoveUp || onMoveDown ? (
          <div className="we-day-reorder we-exercise-reorder">
            <button
              type="button"
              className="we-day-reorder-btn"
              disabled={!canMoveUp}
              aria-label={`Move ${exercise.exerciseName} up`}
              title="Move up"
              onClick={onMoveUp}
            >
              ↑
            </button>
            <button
              type="button"
              className="we-day-reorder-btn"
              disabled={!canMoveDown}
              aria-label={`Move ${exercise.exerciseName} down`}
              title="Move down"
              onClick={onMoveDown}
            >
              ↓
            </button>
          </div>
        ) : null}
      </div>

      <label className="we-field-label">Notes (optional)</label>
      <input
        className="we-input"
        value={exercise.notesTemplate}
        onChange={(e) => onChange({ ...exercise, notesTemplate: e.target.value })}
        placeholder=""
      />

      <div className="we-stats-row">
        <div className="we-stat-cell">
          <span className="we-stat-label">Sets</span>
          <input
            className="we-input we-stat-input"
            value={setsText}
            inputMode="numeric"
            onChange={(e) => {
              const raw = e.target.value;
              if (raw !== "" && !/^\d+$/.test(raw)) return;
              setSetsText(raw);
              if (raw === "") return;
              const n = Math.trunc(Number(raw));
              if (n >= 1 && n <= 12) applySetsCount(n);
            }}
            onBlur={() => {
              if (setsText.trim() === "") applySetsCount(1);
              else {
                const n = Math.trunc(Number(setsText));
                applySetsCount(Number.isFinite(n) && n >= 1 ? n : exercise.sets.length || 1);
              }
            }}
          />
        </div>
        <div className="we-stat-cell">
          <span className="we-stat-label">Reps</span>
          <input
            className="we-input we-stat-input"
            value={repsText}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw !== "" && !/^[\d\s\-–/]*$/.test(raw)) return;
              setRepsText(raw);
            }}
            onBlur={() => applyRepRange(repsText)}
          />
        </div>
        <div className="we-stat-cell">
          <span className="we-stat-label">Rest (s)</span>
          <input
            className="we-input we-stat-input"
            value={restText}
            inputMode="numeric"
            onChange={(e) => {
              const raw = e.target.value;
              if (raw !== "" && !/^\d+$/.test(raw)) return;
              setRestText(raw);
              if (raw === "") return;
              onChange({ ...exercise, restSeconds: Math.max(0, Math.trunc(Number(raw))) });
            }}
            onBlur={() => {
              if (restText.trim() === "") {
                setRestText("90");
                onChange({ ...exercise, restSeconds: 90 });
                return;
              }
              const n = Math.trunc(Number(restText));
              const seconds = Number.isFinite(n) ? Math.max(0, n) : exercise.restSeconds;
              onChange({ ...exercise, restSeconds: seconds });
              setRestText(String(seconds));
            }}
          />
        </div>
      </div>

      <button type="button" className="we-remove-link" onClick={onRemove}>
        Remove exercise
      </button>
    </div>
  );
}

export function WorkoutDayEditor({ clientId, day, dayIndex, onChange, onRemove, onDone }: Props) {
  const [addingExercise, setAddingExercise] = useState(false);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);

  const updateExercise = (index: number, next: EditorExercise) => {
    const exercises = [...day.exercises];
    exercises[index] = next;
    onChange({ ...day, exercises });
  };

  const appendExercise = (exercise: ExerciseSearchResult) => {
    onChange({
      ...day,
      exercises: [...day.exercises, exerciseRowFromPick(exercise)],
    });
    setAddingExercise(false);
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    const exercises = moveEditorExercise(day.exercises, index, direction);
    if (exercises === day.exercises) return;
    onChange({ ...day, exercises });
    setReplacingIndex((current) => {
      if (current == null) return current;
      if (current === index) return index + direction;
      if (current === index + direction) return index;
      return current;
    });
  };

  const isRest = day.dayType === "rest";

  return (
    <div className="workout-editor-app we-day-editor">
      <div className="we-edit-banner">
        <p className="we-edit-banner-text">
          Editing day {dayIndex + 1}. Save changes below when you are done.
        </p>
        <button type="button" className="we-done-btn" onClick={onDone}>
          Done
        </button>
      </div>

      <label className="we-field-label" htmlFor={`we-day-name-${day.clientKey}`}>
        Day name
      </label>
      <input
        id={`we-day-name-${day.clientKey}`}
        className="we-input"
        value={day.name}
        onChange={(e) => onChange({ ...day, name: e.target.value })}
        placeholder="e.g. Push, Pull, Legs"
      />

      <div className="we-rest-row">
        <div className="we-rest-copy">
          <strong>Rest day</strong>
          <p className="we-muted">No exercises — recovery only</p>
        </div>
        <label className="we-switch">
          <input
            type="checkbox"
            checked={isRest}
            onChange={(e) =>
              onChange({
                ...day,
                dayType: e.target.checked ? "rest" : "workout",
                exercises: e.target.checked ? [] : day.exercises,
              })
            }
          />
          <span className="we-switch-track" />
        </label>
      </div>

      {!isRest ? (
        <>
          <h4 className="we-section-heading">Exercises</h4>
          <p className="we-muted we-section-hint">
            Search the database or type a name and tap Add exercise. Use the arrows to reorder
            movements.
          </p>

          {day.exercises.length === 0 && !addingExercise ? (
            <div className="we-empty-exercises">
              <p className="we-muted">No exercises yet. Add your first movement below.</p>
            </div>
          ) : null}

          {day.exercises.map((ex, ei) => (
            <ExerciseEditorBlock
              key={`${day.clientKey}-ex-${ei}`}
              clientId={clientId}
              exercise={ex}
              index={ei}
              onChange={(next) => updateExercise(ei, next)}
              onRemove={() => onChange({ ...day, exercises: day.exercises.filter((_, i) => i !== ei) })}
              isReplacing={replacingIndex === ei}
              onStartReplace={() => {
                setAddingExercise(false);
                setReplacingIndex(ei);
              }}
              onSelectReplace={(picked) => {
                updateExercise(ei, {
                  ...ex,
                  exerciseId: picked.id,
                  exerciseName: picked.name,
                });
                setReplacingIndex(null);
              }}
              onCancelReplace={() => setReplacingIndex(null)}
              canMoveUp={day.exercises.length > 1 && ei > 0}
              canMoveDown={day.exercises.length > 1 && ei < day.exercises.length - 1}
              onMoveUp={
                day.exercises.length > 1 ? () => moveExercise(ei, -1) : undefined
              }
              onMoveDown={
                day.exercises.length > 1 ? () => moveExercise(ei, 1) : undefined
              }
            />
          ))}

          {addingExercise ? (
            <div className="we-add-exercise-panel">
              <p className="we-add-exercise-label">Add exercise</p>
              <InlineExerciseField
                clientId={clientId}
                exerciseName=""
                active
                onActivate={() => {}}
                onSelect={appendExercise}
                onClose={() => setAddingExercise(false)}
              />
              <button type="button" className="we-text-btn" onClick={() => setAddingExercise(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="we-btn-primary"
              onClick={() => {
                setReplacingIndex(null);
                setAddingExercise(true);
              }}
            >
              + Add exercise
            </button>
          )}
        </>
      ) : (
        <div className="we-rest-box">
          <strong>Rest day</strong>
          <p className="we-muted">No exercises scheduled. Toggle off to add a workout.</p>
        </div>
      )}

      <button type="button" className="we-delete-day" onClick={onRemove}>
        Delete this day
      </button>
    </div>
  );
}

import { useEffect, useState } from "react";
import { InlineExerciseField } from "./InlineExerciseField";
import {
  displayRepRangeText,
  exerciseRowFromPick,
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
    <div className="program-exercise-row">
      <div className="program-exercise-top">
        <span className="program-exercise-order">{index + 1}</span>
        <InlineExerciseField
          clientId={clientId}
          exerciseName={exercise.exerciseName}
          active={isReplacing}
          onActivate={onStartReplace}
          onSelect={onSelectReplace}
          onClose={onCancelReplace}
        />
      </div>
      <div className="field">
        <label>Notes (optional)</label>
        <input
          value={exercise.notesTemplate}
          onChange={(e) => onChange({ ...exercise, notesTemplate: e.target.value })}
        />
      </div>
      <div className="program-exercise-fields">
        <div className="field">
          <label>Sets</label>
          <input
            value={setsText}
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
        <div className="field">
          <label>Reps</label>
          <input
            value={repsText}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw !== "" && !/^[\d\s\-–/]*$/.test(raw)) return;
              setRepsText(raw);
            }}
            onBlur={() => applyRepRange(repsText)}
          />
        </div>
        <div className="field">
          <label>Rest (s)</label>
          <input
            value={restText}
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
      <button type="button" className="btn btn-ghost btn-sm" style={{ color: "var(--danger)" }} onClick={onRemove}>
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

  return (
    <div className="workout-day-editor">
      <div className="workout-day-editor-banner">
        <p className="muted" style={{ margin: 0, flex: 1 }}>
          Editing day {dayIndex + 1}. Changes apply when you save the program.
        </p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onDone}>
          Done
        </button>
      </div>

      <div className="field">
        <label>Day name</label>
        <input
          value={day.name}
          onChange={(e) => onChange({ ...day, name: e.target.value })}
          placeholder="e.g. Push, Pull, Legs"
        />
      </div>

      <label className="workout-day-rest-toggle">
        <input
          type="checkbox"
          checked={day.dayType === "rest"}
          onChange={(e) =>
            onChange({
              ...day,
              dayType: e.target.checked ? "rest" : "workout",
              exercises: e.target.checked ? [] : day.exercises,
            })
          }
        />
        <span>
          <strong>Rest day</strong>
          <span className="muted"> — no exercises, recovery only</span>
        </span>
      </label>

      {day.dayType === "workout" ? (
        <>
          <h4 className="workout-day-section-title">Exercises</h4>
          <p className="muted">Search the exercise database to add movements.</p>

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
            />
          ))}

          {addingExercise ? (
            <div className="program-exercise-search">
              <p className="muted" style={{ fontWeight: 600 }}>
                Add exercise
              </p>
              <InlineExerciseField
                clientId={clientId}
                exerciseName=""
                active
                onActivate={() => {}}
                onSelect={appendExercise}
                onClose={() => setAddingExercise(false)}
              />
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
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
        <p className="muted">Rest day — toggle off to add a workout.</p>
      )}

      <button type="button" className="btn btn-ghost btn-sm" style={{ color: "var(--danger)" }} onClick={onRemove}>
        Delete this day
      </button>
    </div>
  );
}

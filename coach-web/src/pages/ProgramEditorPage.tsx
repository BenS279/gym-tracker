import { Link, useNavigate, useParams } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import {
  fetchClient,
  loadClientProgramForEditor,
  saveClientWorkoutProgram,
  searchClientExercises,
} from "../api";
import {
  editorDayFromDetail,
  editorDayToSavePayload,
  newEditorDay,
  parseRepRangeText,
  type EditorDay,
  type EditorExercise,
} from "../lib/workoutProgramEditor";
import type { ExerciseSearchResult } from "../types/workout";

export function ProgramEditorPage() {
  const { id: clientId, programId: programIdParam } = useParams();
  const navigate = useNavigate();
  const programId = programIdParam === "new" ? 0 : Math.trunc(Number(programIdParam) || 0);

  const [clientName, setClientName] = useState("");
  const [name, setName] = useState("");
  const [isActive, setIsActive] = useState(false);
  const [days, setDays] = useState<EditorDay[]>([newEditorDay(0)]);
  const [expandedDay, setExpandedDay] = useState(0);
  const [loading, setLoading] = useState(programId > 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!clientId || programId <= 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await loadClientProgramForEditor(clientId, programId);
      setName(data.program.name);
      setIsActive(data.program.isActive);
      setDays(
        data.days.length
          ? data.days.map((d, i) => editorDayFromDetail(d, i))
          : [newEditorDay(0)]
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load program.");
    } finally {
      setLoading(false);
    }
  }, [clientId, programId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!clientId) return;
    void fetchClient(clientId).then((r) => setClientName(r.client.displayName));
  }, [clientId]);

  function updateDay(index: number, patch: Partial<EditorDay>) {
    setDays((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  }

  function moveDay(index: number, dir: -1 | 1) {
    const next = index + dir;
    if (next < 0 || next >= days.length) return;
    setDays((prev) => {
      const copy = [...prev];
      [copy[index], copy[next]] = [copy[next]!, copy[index]!];
      return copy;
    });
    setExpandedDay(next);
  }

  function removeDay(index: number) {
    if (days.length <= 1) return;
    setDays((prev) => prev.filter((_, i) => i !== index));
    setExpandedDay((e) => Math.max(0, Math.min(e, days.length - 2)));
  }

  async function handleSave() {
    if (!clientId) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Program name is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        name: trimmed,
        isActive,
        days: days.map((d, i) => editorDayToSavePayload(d, i)),
      };
      if (programId > 0) payload.id = programId;
      await saveClientWorkoutProgram(clientId, payload);
      navigate(`/clients/${clientId}?tab=programs`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save program.");
    } finally {
      setSaving(false);
    }
  }

  if (!clientId) {
    return <div className="empty-state">Missing client.</div>;
  }

  if (loading) {
    return <div className="empty-state">Loading program…</div>;
  }

  return (
    <>
      <div className="page-header">
        <div>
          <p className="muted" style={{ margin: "0 0 0.25rem" }}>
            <Link to={`/clients/${clientId}`}>← {clientName || "Client"}</Link>
          </p>
          <h1>{programId > 0 ? "Edit program" : "New program"}</h1>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <Link to={`/clients/${clientId}`} className="btn btn-secondary">
            Cancel
          </Link>
          <button type="button" className="btn" disabled={saving} onClick={() => void handleSave()}>
            {saving ? "Saving…" : "Save program"}
          </button>
        </div>
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="panel" style={{ marginBottom: "1rem" }}>
        <div className="panel-body">
          <div className="field" style={{ maxWidth: 420 }}>
            <label htmlFor="prog-name">Program name</label>
            <input
              id="prog-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Push / Pull / Legs"
            />
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.75rem" }}>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Set as client&apos;s active program
          </label>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header" style={{ display: "flex", justifyContent: "space-between" }}>
          <h2>Days ({days.length})</h2>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setDays((prev) => [...prev, newEditorDay(prev.length)]);
                setExpandedDay(days.length);
              }}
            >
              + Workout day
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setDays((prev) => [...prev, newEditorDay(prev.length, "rest")]);
                setExpandedDay(days.length);
              }}
            >
              + Rest day
            </button>
          </div>
        </div>
        <div className="panel-body program-editor-days">
          {days.map((day, dayIndex) => (
            <DayEditorCard
              key={day.clientKey}
              clientId={clientId}
              day={day}
              dayIndex={dayIndex}
              expanded={expandedDay === dayIndex}
              onToggle={() => setExpandedDay(expandedDay === dayIndex ? -1 : dayIndex)}
              onChange={(patch) => updateDay(dayIndex, patch)}
              onMoveUp={() => moveDay(dayIndex, -1)}
              onMoveDown={() => moveDay(dayIndex, 1)}
              onRemove={() => removeDay(dayIndex)}
              canRemove={days.length > 1}
            />
          ))}
        </div>
      </div>

      <div style={{ marginTop: "1rem" }}>
        <button type="button" className="btn" disabled={saving} onClick={() => void handleSave()}>
          {saving ? "Saving…" : "Save program"}
        </button>
      </div>
    </>
  );
}

function DayEditorCard({
  clientId,
  day,
  dayIndex,
  expanded,
  onToggle,
  onChange,
  onMoveUp,
  onMoveDown,
  onRemove,
  canRemove,
}: {
  clientId: string;
  day: EditorDay;
  dayIndex: number;
  expanded: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<EditorDay>) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const isRest = day.dayType === "rest";

  return (
    <div className="program-day-card">
      <div className="program-day-header">
        <button type="button" className="program-day-toggle" onClick={onToggle}>
          <strong>Day {dayIndex + 1}</strong>
          <span className="muted">
            {day.name || (isRest ? "Rest" : "Workout")} · {isRest ? "rest" : `${day.exercises.length} exercises`}
          </span>
        </button>
        <div className="program-day-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onMoveUp} title="Move up">
            ↑
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onMoveDown} title="Move down">
            ↓
          </button>
          {canRemove ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRemove}>
              Remove
            </button>
          ) : null}
        </div>
      </div>

      {expanded ? (
        <div className="program-day-body">
          <div className="field">
            <label>Day name</label>
            <input value={day.name} onChange={(e) => onChange({ name: e.target.value })} />
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
            <input
              type="checkbox"
              checked={isRest}
              onChange={(e) =>
                onChange({
                  dayType: e.target.checked ? "rest" : "workout",
                  exercises: e.target.checked ? [] : day.exercises,
                  name: e.target.checked ? "Rest day" : day.name,
                })
              }
            />
            Rest day
          </label>

          {!isRest ? (
            <>
              {day.exercises.map((ex, ei) => (
                <ExerciseRow
                  key={`${day.clientKey}-ex-${ei}`}
                  exercise={ex}
                  onChange={(patch) => {
                    const exercises = day.exercises.map((row, i) =>
                      i === ei ? { ...row, ...patch } : row
                    );
                    onChange({ exercises });
                  }}
                  onRemove={() =>
                    onChange({ exercises: day.exercises.filter((_, i) => i !== ei) })
                  }
                />
              ))}
              <ExerciseSearchAdd
                clientId={clientId}
                onAdd={(picked) =>
                  onChange({
                    exercises: [
                      ...day.exercises,
                      {
                        exerciseId: picked.id,
                        exerciseName: picked.name,
                        restSeconds: 90,
                        notesTemplate: "",
                        repRangeText: "8-12",
                        sets: [
                          { setNumber: 1, repMin: 8, repMax: 12 },
                          { setNumber: 2, repMin: 8, repMax: 12 },
                        ],
                      },
                    ],
                  })
                }
              />
            </>
          ) : (
            <p className="muted">No exercises on rest days.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function ExerciseRow({
  exercise,
  onChange,
  onRemove,
}: {
  exercise: EditorExercise;
  onChange: (patch: Partial<EditorExercise>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="program-exercise-row">
      <div>
        <strong>{exercise.exerciseName}</strong>
      </div>
      <div className="program-exercise-fields">
        <div className="field">
          <label>Sets</label>
          <input
            type="number"
            min={1}
            max={12}
            value={exercise.sets.length}
            onChange={(e) => {
              const count = Math.max(1, Math.min(12, Math.trunc(Number(e.target.value) || 1)));
              const parsed = parseRepRangeText(exercise.repRangeText, count);
              onChange({
                sets: parsed.map((r, i) => ({
                  setNumber: i + 1,
                  repMin: r.repMin,
                  repMax: r.repMax,
                })),
              });
            }}
          />
        </div>
        <div className="field">
          <label>Rep range</label>
          <input
            value={exercise.repRangeText}
            onChange={(e) => onChange({ repRangeText: e.target.value })}
            placeholder="8-12"
          />
        </div>
        <div className="field">
          <label>Rest (sec)</label>
          <input
            type="number"
            min={0}
            value={exercise.restSeconds}
            onChange={(e) =>
              onChange({ restSeconds: Math.max(0, Math.trunc(Number(e.target.value) || 0)) })
            }
          />
        </div>
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onRemove}>
        Remove
      </button>
    </div>
  );
}

function ExerciseSearchAdd({
  clientId,
  onAdd,
}: {
  clientId: string;
  onAdd: (ex: ExerciseSearchResult) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<ExerciseSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = window.setTimeout(() => {
      setSearching(true);
      void searchClientExercises(clientId, q.trim())
        .then((r) => setResults(r.results))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 280);
    return () => window.clearTimeout(t);
  }, [clientId, q]);

  return (
    <div className="program-exercise-search">
      <div className="field">
        <label>Add exercise</label>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search catalog (min 2 characters)"
        />
      </div>
      {searching ? <p className="muted">Searching…</p> : null}
      {results.length > 0 ? (
        <ul className="program-search-results">
          {results.map((r) => (
            <li key={r.id}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onAdd(r)}>
                + {r.name}
                <span className="muted"> · {r.muscleGroup}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

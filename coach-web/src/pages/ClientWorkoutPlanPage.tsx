import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { ClientWorkoutProgramsPanel } from "../components/workout/ClientWorkoutProgramsPanel";
import { WorkoutDayEditor } from "../components/workout/WorkoutDayEditor";
import {
  fetchClient,
  loadClientProgramForEditor,
  saveClientWorkoutProgram,
} from "../api";
import {
  editorDayFromDetail,
  editorDayToSavePayload,
  newEditorDay,
  repRangeTextFromSets,
  type EditorDay,
} from "../lib/workoutProgramEditor";
import type { ProgramDayDetail } from "../types/workout";

type Props = {
  /** Render inside client detail Programs tab (no extra page chrome). */
  embedded?: boolean;
  clientId?: string;
};

function DaySummaryCard({
  day,
  dayIndex,
  isEditing,
  onEdit,
}: {
  day: EditorDay;
  dayIndex: number;
  isEditing: boolean;
  onEdit: () => void;
}) {
  const isRest = day.dayType === "rest";
  return (
    <div className="program-day-summary">
      <div>
        <div className="muted" style={{ fontSize: "0.7rem", fontWeight: 600, textTransform: "uppercase" }}>
          Day {dayIndex + 1}
        </div>
        <strong>{day.name.trim() || (isRest ? "Rest day" : `Day ${dayIndex + 1}`)}</strong>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginTop: "0.35rem" }}>
          <span className={`badge${isRest ? "" : " badge-success"}`}>{isRest ? "Rest" : "Workout"}</span>
          {!isRest ? (
            <span className="muted" style={{ fontSize: "0.8125rem" }}>
              {day.exercises.length} exercise{day.exercises.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
      </div>
      {!isEditing ? (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onEdit}>
          Edit day
        </button>
      ) : null}
    </div>
  );
}

function DayPreviewList({ day }: { day: EditorDay }) {
  if (day.dayType === "rest") {
    return <p className="muted">Recovery day — no exercises.</p>;
  }
  if (day.exercises.length === 0) {
    return <p className="muted">No exercises yet. Tap Edit day to add movements.</p>;
  }
  return (
    <ul className="program-day-preview-list">
      {day.exercises.slice(0, 5).map((ex, i) => (
        <li key={`${day.clientKey}-preview-${i}`}>
          <span>{ex.exerciseName || "Unnamed exercise"}</span>
          <span className="muted">
            {ex.sets.length}×{ex.repRangeText || repRangeTextFromSets(ex.sets)} · {ex.restSeconds}s
          </span>
        </li>
      ))}
      {day.exercises.length > 5 ? <li className="muted">+{day.exercises.length - 5} more</li> : null}
    </ul>
  );
}

export function ClientWorkoutPlanPage({ embedded, clientId: clientIdProp }: Props) {
  const { id: routeClientId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const clientId = clientIdProp ?? routeClientId ?? "";
  const programId = Math.trunc(Number(searchParams.get("programId") || 0));

  const [clientName, setClientName] = useState("");
  const [name, setName] = useState("");
  const [days, setDays] = useState<EditorDay[]>([newEditorDay(0)]);
  const [isActive, setIsActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState("");
  const [editingDayKey, setEditingDayKey] = useState<string | null>(null);
  const [panelKey, setPanelKey] = useState(0);
  const [loadingProgram, setLoadingProgram] = useState(programId > 0);

  const resetForNewProgram = useCallback(() => {
    setName("");
    setDays([newEditorDay(0)]);
    setIsActive(false);
    setEditingDayKey(null);
    setHint("");
  }, []);

  const load = useCallback(async () => {
    if (!clientId) return;
    try {
      if (programId > 0) {
        setLoadingProgram(true);
        const data = await loadClientProgramForEditor(clientId, programId);
        setName(data.program.name);
        setIsActive(data.program.isActive);
        const loadedDays: EditorDay[] = data.days.map((d, i) => editorDayFromDetail(d as ProgramDayDetail, i));
        if (loadedDays.length) setDays(loadedDays);
      } else {
        resetForNewProgram();
      }
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load.");
    } finally {
      setLoadingProgram(false);
    }
  }, [clientId, programId, resetForNewProgram]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!clientId) return;
    void fetchClient(clientId).then((r) => setClientName(r.client.displayName));
  }, [clientId]);

  const updateDay = (clientKey: string, next: EditorDay) => {
    setDays((prev) => prev.map((d) => (d.clientKey === clientKey ? next : d)));
  };

  const removeDay = (clientKey: string) => {
    setDays((prev) => prev.filter((d) => d.clientKey !== clientKey));
    setEditingDayKey((key) => (key === clientKey ? null : key));
  };

  const save = async () => {
    if (!clientId) return;
    if (!name.trim()) {
      setHint("Enter a program name.");
      return;
    }
    setSaving(true);
    setHint("");
    try {
      const saved = await saveClientWorkoutProgram(clientId, {
        id: programId > 0 ? programId : undefined,
        name: name.trim(),
        isActive,
        days: days.map((d, i) => editorDayToSavePayload(d, i)),
      });
      setPanelKey((k) => k + 1);
      if (embedded) {
        setSearchParams({ programId: String(saved.program.id) });
      } else {
        navigate(`/clients/${clientId}?tab=programs`, { replace: true });
      }
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save program.");
    } finally {
      setSaving(false);
    }
  };

  const isCreating = programId === 0;
  const saveLabel = isCreating ? "Create program" : "Save changes";

  if (!clientId) {
    return <div className="empty-state">Missing client.</div>;
  }

  if (loadingProgram && programId > 0) {
    return <p className="muted">Loading program…</p>;
  }

  return (
    <>
      {!embedded ? (
        <div className="page-header">
          <div>
            <p className="muted" style={{ margin: "0 0 0.25rem" }}>
              <Link to={`/clients/${clientId}?tab=programs`}>← {clientName || "Client"}</Link>
            </p>
            <h1>{isCreating ? "New workout plan" : "Edit workout plan"}</h1>
          </div>
        </div>
      ) : null}

      <ClientWorkoutProgramsPanel
        key={panelKey}
        clientId={clientId}
        embedded={embedded}
        showIntro
        activeProgramId={programId > 0 ? programId : undefined}
        onProgramsChanged={() => setPanelKey((k) => k + 1)}
        onActiveProgramDeleted={() => {
          resetForNewProgram();
          setSearchParams(embedded ? { tab: "programs" } : {});
        }}
      />

      <div className="panel">
        <div className="panel-body">
          <h3 style={{ margin: "0 0 0.35rem", fontSize: "1rem" }}>
            {isCreating ? "Build workout plan" : "Workout plan"}
          </h3>
          <p className="muted" style={{ margin: "0 0 1rem", lineHeight: 1.5 }}>
            {isCreating
              ? "Give the plan a name, add training days, then tap Edit day on each one to add exercises."
              : "Update the plan name, default setting, or training days. Tap Edit day to change exercises."}
          </p>

          <div className="field" style={{ maxWidth: 420 }}>
            <label htmlFor="prog-name">Program name</label>
            <input
              id="prog-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Push Pull Legs"
            />
          </div>

          <label className="workout-default-toggle">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>
              <strong>Default plan</strong>
              <span className="muted"> — opens when they tap Workouts on the home screen</span>
            </span>
          </label>

          <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "1.25rem 0" }} />

          <h4 style={{ margin: "0 0 0.35rem" }}>Training days</h4>
          <p className="muted" style={{ margin: "0 0 1rem" }}>
            Add workout and rest days in order — for example Push, Pull, Legs, then Rest.
          </p>

          <div className="program-editor-days">
            {days.map((day, di) => {
              const isEditing = editingDayKey === day.clientKey;
              return (
                <div
                  key={day.clientKey}
                  className={`program-day-card${isEditing ? " is-editing-day" : ""}`}
                >
                  <DaySummaryCard
                    day={day}
                    dayIndex={di}
                    isEditing={isEditing}
                    onEdit={() => setEditingDayKey(day.clientKey)}
                  />
                  {!isEditing ? <DayPreviewList day={day} /> : null}
                  {isEditing ? (
                    <WorkoutDayEditor
                      clientId={clientId}
                      day={day}
                      dayIndex={di}
                      onChange={(next) => updateDay(day.clientKey, next)}
                      onRemove={() => removeDay(day.clientKey)}
                      onDone={() => setEditingDayKey(null)}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "1rem" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setEditingDayKey(null);
                setDays((prev) => [...prev, newEditorDay(prev.length)]);
              }}
            >
              + Workout day
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setEditingDayKey(null);
                setDays((prev) => [...prev, newEditorDay(prev.length, "rest")]);
              }}
            >
              + Rest day
            </button>
          </div>

          <button type="button" className="btn" disabled={saving} style={{ marginTop: "1.25rem" }} onClick={() => void save()}>
            {saving ? "Saving…" : saveLabel}
          </button>

          {hint ? <p className="error">{hint}</p> : null}
        </div>
      </div>
    </>
  );
}

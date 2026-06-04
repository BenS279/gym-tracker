import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { ClientDefaultWorkoutSection } from "../components/workout/ClientDefaultWorkoutSection";
import { ClientProgramsLibrary } from "../components/workout/ClientProgramsLibrary";
import { WorkoutPlanBuilder } from "../components/workout/WorkoutPlanBuilder";
import {
  fetchClient,
  loadClientProgramForEditor,
  saveClientWorkoutProgram,
} from "../api";
import {
  editorDayFromDetail,
  editorDayToSavePayload,
  newEditorDay,
  type EditorDay,
} from "../lib/workoutProgramEditor";
import type { ProgramDayDetail } from "../types/workout";

type Props = {
  embedded?: boolean;
  clientId?: string;
};

function parseBuilderMode(searchParams: URLSearchParams): {
  open: boolean;
  programId: number;
  isNew: boolean;
} {
  const edit = searchParams.get("edit");
  const rawId = searchParams.get("programId");
  if (edit === "new") {
    return { open: true, programId: 0, isNew: true };
  }
  const programId = Math.trunc(Number(rawId || 0));
  if (programId > 0) {
    return { open: true, programId, isNew: false };
  }
  return { open: false, programId: 0, isNew: false };
}

export function ClientWorkoutPlanPage({ embedded, clientId: clientIdProp }: Props) {
  const { id: routeClientId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const clientId = clientIdProp ?? routeClientId ?? "";
  const builder = parseBuilderMode(searchParams);

  const [clientName, setClientName] = useState("");
  const [name, setName] = useState("");
  const [days, setDays] = useState<EditorDay[]>([newEditorDay(0)]);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState("");
  const [editingDayKey, setEditingDayKey] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadingProgram, setLoadingProgram] = useState(false);

  const closeBuilder = useCallback(() => {
    if (embedded) {
      setSearchParams({ tab: "programs" });
    } else {
      navigate(`/clients/${clientId}?tab=programs`);
    }
  }, [clientId, embedded, navigate, setSearchParams]);

  const openBuilder = useCallback(
    (opts: { programId?: number; isNew?: boolean }) => {
      if (embedded) {
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", "programs");
          next.delete("programId");
          next.delete("edit");
          if (opts.isNew) {
            next.set("edit", "new");
          } else if (opts.programId && opts.programId > 0) {
            next.set("programId", String(opts.programId));
          }
          return next;
        });
      } else {
        const base = `/clients/${clientId}/workout-plan`;
        if (opts.isNew) {
          navigate(`${base}?edit=new`);
        } else if (opts.programId) {
          navigate(`${base}?programId=${opts.programId}`);
        } else {
          navigate(base);
        }
      }
    },
    [clientId, embedded, navigate, setSearchParams]
  );

  const resetForNewProgram = useCallback(() => {
    setName("");
    setDays([newEditorDay(0)]);
    setIsActive(true);
    setEditingDayKey(null);
    setHint("");
  }, []);

  const loadProgram = useCallback(async () => {
    if (!clientId || !builder.open) return;
    if (builder.isNew) {
      resetForNewProgram();
      return;
    }
    setLoadingProgram(true);
    try {
      const data = await loadClientProgramForEditor(clientId, builder.programId);
      setName(data.program.name);
      setIsActive(data.program.isActive);
      const loaded = data.days.map((d, i) => editorDayFromDetail(d as ProgramDayDetail, i));
      if (loaded.length) setDays(loaded);
      setHint("");
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not load program.");
    } finally {
      setLoadingProgram(false);
    }
  }, [builder.isNew, builder.open, builder.programId, clientId, resetForNewProgram]);

  useEffect(() => {
    void loadProgram();
  }, [loadProgram]);

  useEffect(() => {
    if (!clientId) return;
    void fetchClient(clientId).then((r) => setClientName(r.client.displayName));
  }, [clientId]);

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  const save = async () => {
    if (!clientId) return;
    if (!name.trim()) {
      setHint("Enter a plan name.");
      return;
    }
    setSaving(true);
    setHint("");
    try {
      const saved = await saveClientWorkoutProgram(clientId, {
        id: builder.isNew ? undefined : builder.programId,
        name: name.trim(),
        isActive,
        days: days.map((d, i) => editorDayToSavePayload(d, i)),
      });
      bumpRefresh();
      closeBuilder();
    } catch (err) {
      setHint(err instanceof Error ? err.message : "Could not save plan.");
    } finally {
      setSaving(false);
    }
  };

  if (!clientId) {
    return <div className="empty-state">Missing client.</div>;
  }

  return (
    <div className="programs-page">
      {!embedded ? (
        <div className="page-header">
          <div>
            <p className="muted" style={{ margin: "0 0 0.25rem" }}>
              <Link to={`/clients/${clientId}?tab=programs`}>← {clientName || "Client"}</Link>
            </p>
            <h1>Workout plans</h1>
          </div>
        </div>
      ) : null}

      <ClientDefaultWorkoutSection
        clientId={clientId}
        clientName={clientName || "this client"}
        refreshKey={refreshKey}
        onEditDefault={(id) => openBuilder({ programId: id })}
        onCreateFirst={() => openBuilder({ isNew: true })}
      />

      <ClientProgramsLibrary
        clientId={clientId}
        refreshKey={refreshKey}
        editingProgramId={builder.open && !builder.isNew ? builder.programId : null}
        onEdit={(id) => openBuilder({ programId: id })}
        onCreate={() => openBuilder({ isNew: true })}
        onProgramsChanged={() => {
          bumpRefresh();
          if (builder.isNew) resetForNewProgram();
        }}
      />

      {builder.open ? (
        loadingProgram && !builder.isNew ? (
          <p className="muted" style={{ marginTop: "1rem" }}>
            Loading plan…
          </p>
        ) : (
          <WorkoutPlanBuilder
            clientId={clientId}
            programId={builder.programId}
            name={name}
            isActive={isActive}
            days={days}
            saving={saving}
            hint={hint}
            editingDayKey={editingDayKey}
            onNameChange={setName}
            onIsActiveChange={setIsActive}
            onDaysChange={setDays}
            onEditingDayKeyChange={setEditingDayKey}
            onSave={() => void save()}
            onCancel={closeBuilder}
          />
        )
      ) : null}
    </div>
  );
}

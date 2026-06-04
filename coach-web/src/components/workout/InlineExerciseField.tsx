import { useCallback, useEffect, useRef, useState } from "react";
import { searchClientExercises, submitClientExercise } from "../../api";
import type { ExerciseSearchResult } from "../../types/workout";

type Props = {
  clientId: string;
  exerciseName: string;
  active: boolean;
  onActivate: () => void;
  onSelect: (exercise: ExerciseSearchResult) => void;
  onClose: () => void;
};

function PencilIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 20h4l10.5-10.5a2.12 2.12 0 0 0-3-3L5 17v3z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M13.5 6.5l3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function InlineExerciseField({
  clientId,
  exerciseName,
  active,
  onActivate,
  onSelect,
  onClose,
}: Props) {
  const [query, setQuery] = useState(exerciseName);
  const [results, setResults] = useState<ExerciseSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [hint, setHint] = useState("");
  const [error, setError] = useState("");
  const requestId = useRef(0);

  useEffect(() => {
    if (active) setQuery(exerciseName);
  }, [active, exerciseName]);

  useEffect(() => {
    if (!active) {
      setResults([]);
      setLoading(false);
      setHint("");
      setError("");
      return;
    }
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      setHint("");
      return;
    }
    const id = ++requestId.current;
    setLoading(true);
    const timer = window.setTimeout(() => {
      void searchClientExercises(clientId, q)
        .then((data) => {
          if (id !== requestId.current) return;
          setResults(data.results);
          setHint(data.results.length === 0 ? "Not in database — add it with the button below." : "");
        })
        .catch(() => {
          if (id === requestId.current) {
            setResults([]);
            setHint("Search failed.");
          }
        })
        .finally(() => {
          if (id === requestId.current) setLoading(false);
        });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [active, clientId, query]);

  const pick = useCallback(
    (hit: ExerciseSearchResult) => {
      onSelect(hit);
      onClose();
    },
    [onClose, onSelect]
  );

  const addByName = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setError("Enter an exercise name.");
      return;
    }
    setAdding(true);
    setError("");
    try {
      const data = await submitClientExercise(clientId, {
        name: trimmed,
        muscleGroup: "other",
      });
      const exercise = data.exercise;
      if (exercise) {
        pick({
          id: exercise.id,
          name: exercise.name,
          muscleGroup: exercise.muscleGroup,
          equipment: exercise.equipment,
        });
      } else {
        setHint(data.message ?? "Exercise added.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add exercise.");
    } finally {
      setAdding(false);
    }
  }, [clientId, pick, query]);

  if (!active) {
    return (
      <button type="button" className="we-exercise-name-btn" onClick={onActivate}>
        <span className="we-exercise-name-text">{exerciseName || "Tap to search exercises"}</span>
        <span className="we-exercise-name-edit">
          <PencilIcon />
        </span>
      </button>
    );
  }

  const q = query.trim();
  const canSearch = q.length >= 2;
  const canAddByName = q.length >= 1;

  return (
    <div className="we-exercise-search-wrap">
      <input
        className="we-input we-exercise-search-input"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setError("");
        }}
        placeholder="Exercise name — search or add new"
        autoFocus
      />
      {loading ? <p className="we-muted">Searching…</p> : null}
      {hint && !loading ? <p className="we-muted">{hint}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {canSearch && !loading && results.length > 0 ? (
        <ul className="we-search-results">
          {results.slice(0, 8).map((hit) => (
            <li key={hit.id}>
              <button
                type="button"
                className="we-search-result-btn"
                onClick={() => pick(hit)}
              >
                <span className="we-search-result-name">{hit.name}</span>
                <span className="we-muted">{hit.muscleGroup}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {canAddByName ? (
        <div className="we-add-exercise-actions">
          <button
            type="button"
            className="btn we-btn-primary"
            disabled={adding}
            onClick={() => void addByName()}
          >
            {adding ? "Adding…" : "Add exercise"}
          </button>
        </div>
      ) : null}

      <button type="button" className="we-text-btn" onClick={onClose}>
        Cancel
      </button>
    </div>
  );
}

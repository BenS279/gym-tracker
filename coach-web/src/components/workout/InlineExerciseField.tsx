import { useEffect, useRef, useState } from "react";
import { searchClientExercises } from "../../api";
import type { ExerciseSearchResult } from "../../types/workout";

type Props = {
  clientId: string;
  exerciseName: string;
  active: boolean;
  onActivate: () => void;
  onSelect: (exercise: ExerciseSearchResult) => void;
  onClose: () => void;
};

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
  const requestId = useRef(0);

  useEffect(() => {
    if (active) setQuery(exerciseName);
  }, [active, exerciseName]);

  useEffect(() => {
    if (!active) {
      setResults([]);
      setLoading(false);
      return;
    }
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    const id = ++requestId.current;
    setLoading(true);
    const timer = window.setTimeout(() => {
      void searchClientExercises(clientId, q)
        .then((data) => {
          if (id !== requestId.current) return;
          setResults(data.results);
        })
        .catch(() => {
          if (id === requestId.current) setResults([]);
        })
        .finally(() => {
          if (id === requestId.current) setLoading(false);
        });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [active, clientId, query]);

  if (!active) {
    return (
      <button type="button" className="inline-exercise-name" onClick={onActivate}>
        <span>{exerciseName || "Tap to search exercises"}</span>
        <span className="inline-exercise-edit">Edit</span>
      </button>
    );
  }

  return (
    <div className="inline-exercise-editor">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search exercise database…"
        autoFocus
      />
      {loading ? <p className="muted">Searching…</p> : null}
      {results.length > 0 ? (
        <ul className="program-search-results">
          {results.slice(0, 8).map((hit) => (
            <li key={hit.id}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  onSelect(hit);
                  onClose();
                }}
              >
                {hit.name}
                <span className="muted"> · {hit.muscleGroup}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
        Cancel
      </button>
    </div>
  );
}

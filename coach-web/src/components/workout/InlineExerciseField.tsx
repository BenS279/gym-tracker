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
      <button type="button" className="we-exercise-name-btn" onClick={onActivate}>
        <span className="we-exercise-name-text">{exerciseName || "Tap to search exercises"}</span>
        <span className="we-exercise-name-edit">
          <PencilIcon />
        </span>
      </button>
    );
  }

  return (
    <div className="we-exercise-search-wrap">
      <input
        className="we-input we-exercise-search-input"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search exercise database…"
        autoFocus
      />
      {loading ? <p className="we-muted">Searching…</p> : null}
      {results.length > 0 ? (
        <ul className="we-search-results">
          {results.slice(0, 8).map((hit) => (
            <li key={hit.id}>
              <button
                type="button"
                className="we-search-result-btn"
                onClick={() => {
                  onSelect(hit);
                  onClose();
                }}
              >
                <span className="we-search-result-name">{hit.name}</span>
                <span className="we-muted">{hit.muscleGroup}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className="we-text-btn" onClick={onClose}>
        Cancel
      </button>
    </div>
  );
}

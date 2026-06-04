import { useCallback, useEffect, useRef, useState } from "react";
import { searchClientIngredients } from "../../api";
import { hitToCatalogItem, type FoodSearchHit } from "../../lib/nutrition/foodSearch";
import type { IngredientCatalogItem } from "../../lib/nutrition/mealMacros";

type Props = {
  clientId: string;
  onSelect: (item: IngredientCatalogItem) => void;
  onClose?: () => void;
  placeholder?: string;
};

export function IngredientSearchField({
  clientId,
  onSelect,
  onClose,
  placeholder = "Search foods (2+ letters)…",
}: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoodSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (trimmed.length < 2) {
        setResults([]);
        setError("");
        return;
      }
      setLoading(true);
      setError("");
      try {
        const data = await searchClientIngredients(clientId, trimmed);
        setResults(Array.isArray(data.results) ? data.results : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Search failed.");
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [clientId]
  );

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void runSearch(query);
    }, 280);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query, runSearch]);

  return (
    <div className="nu-search-panel">
      <input
        className="we-input"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        autoFocus
      />
      {onClose ? (
        <button type="button" className="we-text-btn" onClick={onClose}>
          Cancel
        </button>
      ) : null}
      {loading ? <p className="we-muted">Searching…</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {results.length > 0 ? (
        <div className="we-search-results">
          {results.map((hit) => (
            <button
              key={`${hit.id}-${hit.name}`}
              type="button"
              className="we-search-result-btn"
              onClick={() => onSelect(hitToCatalogItem(hit))}
            >
              <span className="we-search-result-name">{hit.name}</span>
            </button>
          ))}
        </div>
      ) : null}
      {!loading && query.trim().length >= 2 && results.length === 0 && !error ? (
        <p className="we-muted">No matches.</p>
      ) : null}
    </div>
  );
}

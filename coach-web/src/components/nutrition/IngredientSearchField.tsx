import { useCallback, useEffect, useRef, useState } from "react";
import { searchClientIngredients } from "../../api";
import { searchLocalCatalog } from "../../lib/nutrition/catalogSearch";
import { enrichCatalogItem } from "../../lib/nutrition/foodSearch";
import type { IngredientCatalogItem } from "../../lib/nutrition/mealMacros";

type Props = {
  clientId: string;
  catalog: IngredientCatalogItem[];
  onSelect: (item: IngredientCatalogItem) => void;
  onClose?: () => void;
  placeholder?: string;
};

export function IngredientSearchField({
  clientId,
  catalog,
  onSelect,
  onClose,
  placeholder = "Search foods (2+ letters)…",
}: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IngredientCatalogItem[]>([]);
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
        const fromApi = (Array.isArray(data.results) ? data.results : [])
          .map((hit) => enrichCatalogItem({
            id: Number(hit.id),
            name: hit.name,
            kcalPer100g: hit.kcalPer100g,
            proteinPer100g: hit.proteinPer100g,
            carbsPer100g: hit.carbsPer100g,
            fatPer100g: hit.fatPer100g,
            trackMode: hit.trackMode,
            gramsPerItem: hit.gramsPerItem,
            itemLabel: hit.itemLabel,
            kcalPerItem: hit.kcalPerItem,
            proteinPerItem: hit.proteinPerItem,
            carbsPerItem: hit.carbsPerItem,
            fatPerItem: hit.fatPerItem,
          }))
          .filter((row) => Number(row.id) > 0 && row.name);

        if (fromApi.length > 0) {
          setResults(fromApi);
          return;
        }

        const local = searchLocalCatalog(catalog, trimmed);
        setResults(local);
        if (local.length === 0 && catalog.length === 0) {
          setError("Ingredient catalog not loaded yet.");
        }
      } catch {
        const local = searchLocalCatalog(catalog, trimmed);
        setResults(local);
        if (local.length === 0) {
          setError(
            catalog.length > 0
              ? "No matches in catalog."
              : "Could not search — reload the page and try again."
          );
        } else {
          setError("");
        }
      } finally {
        setLoading(false);
      }
    },
    [catalog, clientId]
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
          {results.map((item) => (
            <button
              key={`${item.id}-${item.name}`}
              type="button"
              className="we-search-result-btn"
              onClick={() => onSelect(item)}
            >
              <span className="we-search-result-name">{item.name}</span>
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

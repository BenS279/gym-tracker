import { useCallback, useEffect, useRef, useState } from "react";
import { searchClientIngredients } from "../../api";
import { searchLocalCatalog } from "../../lib/nutrition/catalogSearch";
import { enrichCatalogItem } from "../../lib/nutrition/foodSearch";
import type { IngredientCatalogItem } from "../../lib/nutrition/mealMacros";
import { ManualFoodSubmitForm } from "./ManualFoodSubmitForm";

type Props = {
  clientId: string;
  catalog: IngredientCatalogItem[];
  active: boolean;
  onActivate: () => void;
  onSelect: (item: IngredientCatalogItem) => void;
  onClose: () => void;
  activateLabel?: string;
};

async function runIngredientSearch(
  clientId: string,
  catalog: IngredientCatalogItem[],
  q: string
): Promise<{ results: IngredientCatalogItem[]; hint: string }> {
  const trimmed = q.trim();
  if (trimmed.length < 2) {
    return { results: [], hint: "" };
  }

  try {
    const data = await searchClientIngredients(clientId, trimmed);
    const fromApi = (Array.isArray(data.results) ? data.results : [])
      .map((hit) =>
        enrichCatalogItem({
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
        })
      )
      .filter((row) => Number(row.id) > 0 && row.name);

    if (fromApi.length > 0) {
      return { results: fromApi, hint: "" };
    }
  } catch {
    /* fall through to local */
  }

  const local = searchLocalCatalog(catalog, trimmed);
  if (local.length > 0) {
    return { results: local, hint: "" };
  }
  if (catalog.length === 0) {
    return { results: [], hint: "Ingredient catalog not loaded yet." };
  }
  return { results: [], hint: "Not in database yet." };
}

/** Inline food search — mirrors member app InlineIngredientField when adding/replacing rows. */
export function InlineIngredientSearch({
  clientId,
  catalog,
  active,
  onActivate,
  onSelect,
  onClose,
  activateLabel = "Add ingredient",
}: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IngredientCatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hint, setHint] = useState("");
  const [showManual, setShowManual] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    if (!active) {
      setQuery("");
      setResults([]);
      setLoading(false);
      setHint("");
      setShowManual(false);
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
      void runIngredientSearch(clientId, catalog, q)
        .then(({ results: next, hint: nextHint }) => {
          if (id !== requestId.current) return;
          setResults(next);
          setHint(nextHint);
        })
        .catch(() => {
          if (id !== requestId.current) return;
          const local = searchLocalCatalog(catalog, q);
          setResults(local);
          setHint(local.length === 0 ? "Search failed." : "");
        })
        .finally(() => {
          if (id === requestId.current) setLoading(false);
        });
    }, 200);

    return () => window.clearTimeout(timer);
  }, [active, catalog, clientId, query]);

  const pick = useCallback(
    (item: IngredientCatalogItem) => {
      onSelect(item);
      onClose();
    },
    [onClose, onSelect]
  );

  if (!active) {
    return (
      <button type="button" className="btn btn-secondary nu-add-ingredient-btn" onClick={onActivate}>
        {activateLabel}
      </button>
    );
  }

  const q = query.trim();
  const canSearch = q.length >= 2;

  return (
    <div className="nu-search-panel nu-search-panel-active">
      <input
        className="we-input"
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setShowManual(false);
        }}
        placeholder="Search food database…"
        autoFocus
      />
      {loading ? <p className="we-muted">Searching…</p> : null}
      {hint && !loading && !showManual ? <p className="we-muted">{hint}</p> : null}
      {results.length > 0 ? (
        <ul className="we-search-results">
          {results.slice(0, 12).map((item) => (
            <li key={`${item.id}-${item.name}`}>
              <button
                type="button"
                className="we-search-result-btn"
                onClick={() => pick(item)}
              >
                <span className="we-search-result-name">{item.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {canSearch && !loading && results.length === 0 && !showManual ? (
        <button type="button" className="we-text-btn nu-manual-link" onClick={() => setShowManual(true)}>
          Add &ldquo;{q}&rdquo; manually
        </button>
      ) : null}

      {showManual ? (
        <ManualFoodSubmitForm
          clientId={clientId}
          initialName={q}
          compact
          onCancel={() => setShowManual(false)}
          onSubmitted={(msg, ingredient) => {
            setHint(msg);
            setShowManual(false);
            if (ingredient) {
              pick(ingredient);
            }
          }}
        />
      ) : null}

      <button type="button" className="we-text-btn" onClick={onClose}>
        Cancel
      </button>
    </div>
  );
}

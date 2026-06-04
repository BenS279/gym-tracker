import { useMemo, useState } from "react";
import { submitClientIngredient } from "../../api";
import { apiIngredientToCatalogItem } from "../../lib/nutrition/foodSearch";
import { formatMacrosPerItemLine } from "../../lib/nutrition/ingredientServings";
import type { IngredientCatalogItem } from "../../lib/nutrition/mealMacros";

type Props = {
  clientId: string;
  initialName?: string;
  compact?: boolean;
  onSubmitted: (message: string, ingredient?: IngredientCatalogItem) => void;
  onCancel?: () => void;
};

export function ManualFoodSubmitForm({
  clientId,
  initialName = "",
  compact = false,
  onSubmitted,
  onCancel,
}: Props) {
  const [name, setName] = useState(initialName);
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [trackAsItem, setTrackAsItem] = useState(false);
  const [gramsPerItem, setGramsPerItem] = useState("");
  const [itemLabel, setItemLabel] = useState("item");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const perItemPreview = useMemo(() => {
    if (!trackAsItem || !name.trim()) return null;
    const g = Number(gramsPerItem);
    if (!Number.isFinite(g) || g <= 0) return null;
    const k = Number(kcal);
    const p = Number(protein);
    const c = Number(carbs);
    const f = Number(fat);
    if (![k, p, c, f].every((n) => Number.isFinite(n) && n >= 0)) return null;
    return formatMacrosPerItemLine({
      name,
      trackMode: "items",
      gramsPerItem: g,
      itemLabel: itemLabel.trim() || "item",
      kcalPer100g: k,
      proteinPer100g: p,
      carbsPer100g: c,
      fatPer100g: f,
    });
  }, [name, trackAsItem, gramsPerItem, itemLabel, kcal, protein, carbs, fat]);

  async function onSubmit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a food name.");
      return;
    }
    if (trackAsItem) {
      const g = Number(gramsPerItem);
      if (!Number.isFinite(g) || g <= 0) {
        setError("Enter grams per item when tracking by individual items.");
        return;
      }
    }
    setSaving(true);
    setError("");
    try {
      const body: Record<string, unknown> = {
        name: trimmed,
        kcalPer100g: Number(kcal) || 0,
        proteinPer100g: Number(protein) || 0,
        carbsPer100g: Number(carbs) || 0,
        fatPer100g: Number(fat) || 0,
        trackMode: trackAsItem ? "items" : "grams",
      };
      if (trackAsItem) {
        body.gramsPerItem = Number(gramsPerItem);
        body.itemLabel = itemLabel.trim() || "item";
      }
      const data = await submitClientIngredient(clientId, body);
      const ingredient = apiIngredientToCatalogItem(data.ingredient);
      onSubmitted(
        data.message ??
          "Food saved for your meals. It will appear for everyone after admin approval.",
        ingredient ?? undefined
      );
      setName("");
      setKcal("");
      setProtein("");
      setCarbs("");
      setFat("");
      setTrackAsItem(false);
      setGramsPerItem("");
      setItemLabel("item");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit food.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={`nu-manual-food${compact ? " nu-manual-food-compact" : ""}`}>
      <h4 className="nu-manual-food-title">Can&apos;t find it? Add it yourself</h4>
      <p className="we-muted">
        Enter the details below. You can add it to the meal plan straight away. Everyone else
        will see it after admin approval.
      </p>

      <label className="we-field-label">
        Food name
        <input
          className="we-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Skimmed milk"
        />
      </label>

      <p className="we-muted" style={{ margin: "0.5rem 0 0.25rem" }}>
        Macros per 100g (used for meal calculations)
      </p>
      <div className="nu-macro-input-row">
        <label className="we-field-label">
          Cal
          <input
            className="we-input"
            inputMode="decimal"
            value={kcal}
            onChange={(e) => setKcal(e.target.value)}
          />
        </label>
        <label className="we-field-label">
          Protein
          <input
            className="we-input"
            inputMode="decimal"
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
          />
        </label>
        <label className="we-field-label">
          Carbs
          <input
            className="we-input"
            inputMode="decimal"
            value={carbs}
            onChange={(e) => setCarbs(e.target.value)}
          />
        </label>
        <label className="we-field-label">
          Fat
          <input
            className="we-input"
            inputMode="decimal"
            value={fat}
            onChange={(e) => setFat(e.target.value)}
          />
        </label>
      </div>

      <label className="nu-switch-row">
        <span>
          <strong>Track as individual items</strong>
          <span className="we-muted" style={{ display: "block", marginTop: "0.2rem" }}>
            Turn on for foods you count as pieces (e.g. 1 bar, 1 cake) instead of weighing
            grams.
          </span>
        </span>
        <input
          type="checkbox"
          checked={trackAsItem}
          onChange={(e) => setTrackAsItem(e.target.checked)}
        />
      </label>

      {trackAsItem ? (
        <div className="nu-item-fields">
          <label className="we-field-label">
            Grams per item
            <input
              className="we-input"
              inputMode="decimal"
              value={gramsPerItem}
              onChange={(e) => setGramsPerItem(e.target.value)}
              placeholder="e.g. 36"
            />
          </label>
          <label className="we-field-label">
            Item label
            <input
              className="we-input"
              value={itemLabel}
              onChange={(e) => setItemLabel(e.target.value)}
              placeholder="bar, pot, slice…"
            />
          </label>
          {perItemPreview ? (
            <p className="we-muted">{perItemPreview}</p>
          ) : (
            <p className="we-muted">
              Enter macros per 100g and grams per item to preview calories per item.
            </p>
          )}
        </div>
      ) : (
        <p className="we-muted">This food will be added to meals by grams (per 100g).</p>
      )}

      {error ? <p className="error">{error}</p> : null}

      <div className="nu-manual-food-actions">
        <button type="button" className="btn" disabled={saving} onClick={() => void onSubmit()}>
          {saving ? "Submitting…" : "Submit for approval"}
        </button>
        {onCancel ? (
          <button type="button" className="we-text-btn" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
    </div>
  );
}

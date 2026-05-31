import {
  guessItemLabel,
  isPackagedUnitFoodName,
  resolveAutoGramsPerItem,
} from "./item-serving.js";

export interface CatalogIngredientShape {
  id: number;
  name: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel: string | null;
  kcalPerItem?: number;
  proteinPerItem?: number;
  carbsPerItem?: number;
  fatPerItem?: number;
}

export interface CatalogRowLike {
  id: number;
  name: string;
  kcal_per_100g?: string | number;
  kcalPer100g?: string | number;
  protein_per_100g?: string | number;
  proteinPer100g?: string | number;
  carbs_per_100g?: string | number;
  carbsPer100g?: string | number;
  fat_per_100g?: string | number;
  fatPer100g?: string | number;
  track_mode?: string;
  trackMode?: string;
  grams_per_item?: string | number | null;
  gramsPerItem?: string | number | null;
  item_label?: string | null;
  itemLabel?: string | null;
}

function num(v: string | number | null | undefined): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function perItemMacros(
  kcalPer100g: number,
  proteinPer100g: number,
  carbsPer100g: number,
  fatPer100g: number,
  gramsPerItem: number
) {
  const factor = gramsPerItem / 100;
  return {
    kcalPerItem: Math.round(kcalPer100g * factor * 10) / 10,
    proteinPerItem: Math.round(proteinPer100g * factor * 10) / 10,
    carbsPerItem: Math.round(carbsPer100g * factor * 10) / 10,
    fatPerItem: Math.round(fatPer100g * factor * 10) / 10,
  };
}

/**
 * Trust what is stored in the catalog. Only infer grams when track_mode=items but
 * grams_per_item is missing (legacy rows). Never downgrade items → grams on read.
 */
export function ingredientFromCatalogRow(row: CatalogRowLike): CatalogIngredientShape {
  const base = {
    id: row.id,
    name: String(row.name ?? "").trim(),
    kcalPer100g: num(row.kcal_per_100g ?? row.kcalPer100g),
    proteinPer100g: num(row.protein_per_100g ?? row.proteinPer100g),
    carbsPer100g: num(row.carbs_per_100g ?? row.carbsPer100g),
    fatPer100g: num(row.fat_per_100g ?? row.fatPer100g),
  };

  const storedMode = (row.track_mode ?? row.trackMode) === "items" ? "items" : "grams";
  if (storedMode !== "items") {
    if (isPackagedUnitFoodName(base.name)) {
      const itemLabel = guessItemLabel(base.name);
      const gramsPerItem = resolveAutoGramsPerItem(base.name, null, itemLabel);
      return {
        ...base,
        trackMode: "items",
        gramsPerItem,
        itemLabel,
        ...perItemMacros(
          base.kcalPer100g,
          base.proteinPer100g,
          base.carbsPer100g,
          base.fatPer100g,
          gramsPerItem
        ),
      };
    }
    return { ...base, trackMode: "grams", gramsPerItem: null, itemLabel: null };
  }

  const storedGramsRaw = row.grams_per_item ?? row.gramsPerItem;
  const storedGrams =
    storedGramsRaw != null && Number(storedGramsRaw) > 0 ? Number(storedGramsRaw) : null;
  const itemLabel =
    String(row.item_label ?? row.itemLabel ?? "")
      .trim()
      .slice(0, 40) || guessItemLabel(base.name);

  const gramsPerItem =
    storedGrams ?? resolveAutoGramsPerItem(base.name, null, itemLabel);

  return {
    ...base,
    trackMode: "items",
    gramsPerItem,
    itemLabel,
    ...perItemMacros(
      base.kcalPer100g,
      base.proteinPer100g,
      base.carbsPer100g,
      base.fatPer100g,
      gramsPerItem
    ),
  };
}

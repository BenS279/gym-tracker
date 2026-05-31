/**
 * Client mirror of server/src/lib/item-serving.ts — keep classification rules in sync.
 */

import {
  guessItemLabel as guessPackagedItemLabel,
  isPackagedUnitFoodName as matchesPackagedUnitPattern,
  typicalPackagedPortionGrams as typicalPackagedPortion,
} from "./packagedUnitPatterns";

export function parseGramsFromText(text: string): number | null {
  const match = String(text).match(/(\d+(?:[.,]\d+)?)\s*g\b/i);
  if (!match) return null;
  const n = Number(match[1].replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null;
}

export function isCerealProduct(productName: string): boolean {
  const name = productName.toLowerCase();
  if (/\b(bar|squares?)\b/.test(name)) return false;
  return (
    /\bcereal\b/.test(name) ||
    /\bcharms\b/.test(name) ||
    /\bcornflake/.test(name) ||
    /\bshreddies\b/.test(name) ||
    /\bfrosties\b/.test(name) ||
    /\bweetabix\b/.test(name) ||
    /\bmuesli\b/.test(name) ||
    /\bgranola\b/.test(name) ||
    /\bporridge\b/.test(name) ||
    /\b(rice\s*krispies|coco\s*pop|cheerio)/.test(name) ||
    /\b\w+\s*flakes?\b/.test(name) ||
    /\b\w+\s*loops?\b/.test(name)
  );
}

export function isFreshProduce(productName: string): boolean {
  const name = productName.toLowerCase();
  if (matchesPackagedUnitPattern(productName)) return false;
  if (/\b(bakewells?|black\s*forest|cherry\s*(pie|tart|cake|bake|gateau|bakewell)|apple\s*pie|fruit\s*pie)\b/.test(name)) {
    return false;
  }
  if (/\bcherry\b/.test(name) && /\bbakewells?\b/.test(name)) return false;
  return (
    /\bbanana/.test(name) ||
    /\bapple/.test(name) ||
    /\borange/.test(name) ||
    /\bpear\b/.test(name) ||
    /\bgrape/.test(name) ||
    /\bstrawberr/.test(name) ||
    /\bpotato/.test(name)
  );
}

export function isWeighableIngredient(productName: string): boolean {
  const name = productName.toLowerCase();
  if (/\bprotein\s+bar\b/.test(name)) return false;
  const patterns = [
    /\bmince\b/,
    /\bchicken\b/,
    /\brice\b(?!\s*krispies)/,
    /\bpasta\b/,
    /\bmilk\b/,
    /\bwhey\b/,
    /\bprotein\s+powder\b/,
    /\b(loaf|bloomer|sliced\s*bread|bread\s*slices?)\b/,
  ];
  return patterns.some((pattern) => pattern.test(name));
}

export function shouldTrackPer100g(productName: string): boolean {
  if (isCerealProduct(productName)) return true;
  if (matchesPackagedUnitPattern(productName)) return false;
  if (isFreshProduce(productName)) return true;
  return isWeighableIngredient(productName);
}

export function isPackagedUnitFoodName(productName: string): boolean {
  if (isCerealProduct(productName)) return false;
  if (matchesPackagedUnitPattern(productName)) return true;
  if (isFreshProduce(productName)) return false;
  return false;
}

export function isBulkIngredientName(productName: string): boolean {
  return shouldTrackPer100g(productName);
}

export function prefersItemCountName(productName: string): boolean {
  return isPackagedUnitFoodName(productName);
}

function isReferenceServingGrams(grams: number): boolean {
  return grams >= 95 && grams <= 105;
}

export function typicalPackagedPortionGrams(productName: string): number | null {
  return typicalPackagedPortion(productName);
}

export function defaultGramsForItemLabel(label: string): number {
  const l = label.toLowerCase();
  if (l === "bag") return 25;
  if (l === "bar") return 45;
  if (l === "biscuit" || l === "cookie") return 15;
  if (l === "cake" || l === "pastry") return 40;
  if (l === "sandwich" || l === "pizza") return 180;
  if (l === "piece") return 30;
  if (l === "can") return 330;
  if (l === "bottle") return 250;
  if (l === "egg") return 50;
  if (l === "pot") return 150;
  if (l === "lolly") return 90;
  return 40;
}

function isReasonableUnitPortionGrams(grams: number, productName: string): boolean {
  if (grams < 8) return false;
  const name = productName.toLowerCase();
  const packaged = matchesPackagedUnitPattern(productName);
  if (isReferenceServingGrams(grams) && !packaged) return false;
  if (grams > 120 && !packaged) return false;
  if (/\b(bag|crisp|hoop|bar|protein|mars|chocolate)\b/.test(name)) {
    return grams >= 12 && grams <= 80;
  }
  if (/\b(sandwich|wrap|burger|panini|toastie|burrito|taco)\b/.test(name)) {
    return grams >= 80 && grams <= 350;
  }
  if (/\b(pizza)\b/.test(name)) {
    return grams >= 150 && grams <= 500;
  }
  if (/\b(pot\s*noodle|cup\s*noodle|cup\s*soup|sausage\s*roll|pork\s*pie|pasty)\b/.test(name)) {
    return grams >= 50 && grams <= 200;
  }
  if (/\b(can|bottle|pot)\b/.test(name)) {
    return grams >= 100 && grams <= 500;
  }
  if (/\b(medallion|rashers?|bacon|pitta|pita|naan|bagel)\b/.test(name)) {
    return grams >= 15 && grams <= 120;
  }
  return grams >= 8 && grams <= 120;
}

export function guessItemLabel(productName: string): string {
  return guessPackagedItemLabel(productName);
}

/** Grams for one unit — never requires user input when item mode is chosen. */
export function resolveAutoGramsPerItem(
  name: string,
  storedGrams: number | null,
  itemLabel?: string | null
): number {
  if (storedGrams != null && storedGrams > 0 && storedGrams <= 500) {
    return Math.round(storedGrams * 10) / 10;
  }
  const fromName = parseGramsFromText(name);
  if (fromName != null) return fromName;
  const typical = typicalPackagedPortionGrams(name);
  if (typical != null) return typical;
  const label = String(itemLabel || "").trim() || guessItemLabel(name);
  return defaultGramsForItemLabel(label);
}

export function inferTrackModeFromName(name: string): {
  trackMode: "grams" | "items";
  itemLabel: string;
} {
  const trimmed = name.trim();
  if (!trimmed) return { trackMode: "grams", itemLabel: "item" };
  if (shouldTrackPer100g(trimmed)) return { trackMode: "grams", itemLabel: "item" };
  if (isPackagedUnitFoodName(trimmed)) {
    return { trackMode: "items", itemLabel: guessItemLabel(trimmed) };
  }
  return { trackMode: "grams", itemLabel: "item" };
}

export function reconcileStoredServing(input: {
  name: string;
  trackMode: "grams" | "items";
  gramsPerItem?: number | null;
  itemLabel?: string | null;
}): {
  trackMode: "grams" | "items";
  gramsPerItem: number;
  itemLabel: string;
} {
  const name = String(input.name || "").trim();

  if (input.trackMode === "items") {
    const label =
      String(input.itemLabel || "")
        .trim()
        .slice(0, 40) || guessItemLabel(name);
    const grams = resolveAutoGramsPerItem(name, input.gramsPerItem ?? null, label);
    return { trackMode: "items", gramsPerItem: grams, itemLabel: label };
  }

  if (shouldTrackPer100g(name)) {
    return { trackMode: "grams", gramsPerItem: 0, itemLabel: "" };
  }

  if (isPackagedUnitFoodName(name)) {
    const label = guessItemLabel(name);
    const grams = resolveAutoGramsPerItem(name, input.gramsPerItem ?? null, label);
    return { trackMode: "items", gramsPerItem: grams, itemLabel: label };
  }

  const storedGrams = input.gramsPerItem != null ? Number(input.gramsPerItem) : null;
  if (
    storedGrams != null &&
    storedGrams > 0 &&
    isReasonableUnitPortionGrams(storedGrams, name)
  ) {
    return {
      trackMode: "items",
      gramsPerItem: Math.round(storedGrams * 10) / 10,
      itemLabel: String(input.itemLabel || "").trim().slice(0, 40) || guessItemLabel(name),
    };
  }

  return { trackMode: "grams", gramsPerItem: 0, itemLabel: "" };
}

export function resolveItemServingForSave(input: {
  name: string;
  trackMode: "grams" | "items";
  gramsPerItem?: number | null;
  itemLabel?: string | null;
}):
  | { trackMode: "grams"; gramsPerItem: null; itemLabel: null }
  | { trackMode: "items"; gramsPerItem: number; itemLabel: string } {
  if (input.trackMode !== "items") {
    return { trackMode: "grams", gramsPerItem: null, itemLabel: null };
  }
  const serving = reconcileStoredServing({
    name: input.name,
    trackMode: "items",
    gramsPerItem: input.gramsPerItem,
    itemLabel: input.itemLabel,
  });
  return {
    trackMode: "items",
    gramsPerItem: serving.gramsPerItem,
    itemLabel: serving.itemLabel || "item",
  };
}

export function formatAutoServingHint(input: {
  name: string;
  trackMode: "grams" | "items";
  gramsPerItem?: number | null;
  itemLabel?: string | null;
}): string | null {
  if (input.trackMode !== "items" || !input.name.trim()) return null;
  const serving = reconcileStoredServing({
    name: input.name,
    trackMode: "items",
    gramsPerItem: input.gramsPerItem,
    itemLabel: input.itemLabel,
  });
  if (serving.trackMode !== "items") return null;
  return `1 ${serving.itemLabel} ≈ ${serving.gramsPerItem}g (detected automatically)`;
}

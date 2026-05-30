/**
 * Client mirror of server/src/lib/item-serving.ts — keep classification rules in sync.
 */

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
    /\b(rice\s*krispies|coco\s*pop|cheerio)/.test(name) ||
    /\b\w+\s*flakes?\b/.test(name) ||
    /\b\w+\s*loops?\b/.test(name)
  );
}

export function isFreshProduce(productName: string): boolean {
  const name = productName.toLowerCase();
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
  ];
  return patterns.some((pattern) => pattern.test(name));
}

function isPackagedUnitCore(productName: string): boolean {
  const name = productName.toLowerCase();
  if (/\b(bar|squares?|protein\s+bar)\b/.test(name)) return true;
  if (/\b(mars|snickers|twix|bounty|yorkie|galaxy|kinder)\b/.test(name)) return true;
  if (/\b(hula\s*hoops?|walkers|pringles?|crisps?|crisp\b)/.test(name)) return true;
  if (/\b(grenade|fulfil|nakd|trek|clif)\b/.test(name)) return true;
  return /\b(biscuit|cookie|chocolate|can|bottle|sachet|pot|yoghurt|yogurt)\b/.test(name);
}

export function shouldTrackPer100g(productName: string): boolean {
  if (isCerealProduct(productName) || isFreshProduce(productName)) return true;
  if (isPackagedUnitCore(productName)) return false;
  return isWeighableIngredient(productName);
}

export function isPackagedUnitFoodName(productName: string): boolean {
  if (isCerealProduct(productName) || isFreshProduce(productName)) return false;
  return isPackagedUnitCore(productName);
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
  const name = productName.toLowerCase();
  if (/\b(crisps?|crisp\b|hoop)\b/.test(name)) return 25;
  if (/\bprotein\s+bar\b/.test(name)) return 60;
  if (/\b(mars|snickers|twix|chocolate)\b/.test(name)) return 51;
  if (/\b(biscuit|cookie)\b/.test(name)) return 15;
  if (/\b(yoghurt|yogurt)\b/.test(name) && /\b(pot|tub)\b/.test(name)) return 150;
  if (/\bbar\b/.test(name)) return 45;
  if (/\bcan\b/.test(name)) return 330;
  if (/\bbottle\b/.test(name)) return 250;
  return null;
}

export function defaultGramsForItemLabel(label: string): number {
  const l = label.toLowerCase();
  if (l === "bag") return 25;
  if (l === "bar") return 45;
  if (l === "biscuit" || l === "cookie") return 15;
  if (l === "can") return 330;
  if (l === "bottle") return 250;
  if (l === "egg") return 50;
  if (l === "pot") return 150;
  return 40;
}

function isReasonableUnitPortionGrams(grams: number, productName: string): boolean {
  if (grams < 8 || grams > 500) return false;
  if (isReferenceServingGrams(grams)) return false;
  const name = productName.toLowerCase();
  if (/\b(bag|crisp|hoop|bar|protein|mars|chocolate)\b/.test(name)) {
    return grams >= 12 && grams <= 80;
  }
  if (/\b(can|bottle|pot)\b/.test(name)) {
    return grams >= 100 && grams <= 500;
  }
  return grams >= 8 && grams <= 120;
}

export function guessItemLabel(productName: string): string {
  const name = productName.toLowerCase();
  if (/\b(hoops?|crisps?|crisp\b)\b/.test(name)) return "bag";
  if (/\b(bar|squares?|protein\s+bar|mars|snickers)\b/.test(name)) return "bar";
  if (/\bbiscuit/.test(name)) return "biscuit";
  if (/\bcookie/.test(name)) return "cookie";
  if (/\bcan\b/.test(name)) return "can";
  if (/\bbottle\b/.test(name)) return "bottle";
  if (/\b(pot|tub)\b/.test(name)) return "pot";
  if (/\b(yoghurt|yogurt)\b/.test(name)) return "pot";
  return "item";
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
    const grams = resolveAutoGramsPerItem(
      name,
      input.gramsPerItem != null && Number(input.gramsPerItem) > 0
        ? Number(input.gramsPerItem)
        : null,
      label
    );
    return {
      trackMode: "items",
      gramsPerItem: grams,
      itemLabel: label,
    };
  }

  if (shouldTrackPer100g(name)) {
    return { trackMode: "grams", gramsPerItem: 0, itemLabel: "" };
  }

  const storedGrams =
    input.gramsPerItem != null && Number(input.gramsPerItem) > 0
      ? Number(input.gramsPerItem)
      : null;
  const grams = storedGrams ?? typicalPackagedPortionGrams(name);

  if (
    grams != null &&
    isPackagedUnitFoodName(name) &&
    isReasonableUnitPortionGrams(grams, name)
  ) {
    return {
      trackMode: "items",
      gramsPerItem: Math.round(grams * 10) / 10,
      itemLabel: String(input.itemLabel || "").trim().slice(0, 40) || guessItemLabel(name),
    };
  }

  if (
    storedGrams != null &&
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

/**
 * Client mirror of server/src/lib/item-serving.ts — keep classification rules in sync.
 */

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
  return /\b(biscuit|cookie|chocolate|can|bottle)\b/.test(name);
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

function typicalPackagedPortionGrams(productName: string): number | null {
  const name = productName.toLowerCase();
  if (/\b(crisps?|crisp\b|hoop)\b/.test(name)) return 25;
  if (/\bprotein\s+bar\b/.test(name)) return 60;
  if (/\b(mars|snickers|twix|chocolate)\b/.test(name)) return 51;
  if (/\bbar\b/.test(name)) return 45;
  return null;
}

function isReasonableUnitPortionGrams(grams: number, productName: string): boolean {
  if (grams < 8 || grams > 120) return false;
  if (isReferenceServingGrams(grams)) return false;
  const name = productName.toLowerCase();
  if (/\b(bag|crisp|hoop|bar|protein|mars|chocolate)\b/.test(name)) {
    return grams >= 12 && grams <= 80;
  }
  return grams >= 8 && grams <= 90;
}

function guessItemLabel(productName: string): string {
  const name = productName.toLowerCase();
  if (/\b(hoops?|crisps?|crisp\b)\b/.test(name)) return "bag";
  if (/\b(bar|squares?|protein\s+bar|mars|snickers)\b/.test(name)) return "bar";
  if (/\bbiscuit/.test(name)) return "biscuit";
  return "item";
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
  const grams = Number(input.gramsPerItem) || 0;
  if (shouldTrackPer100g(input.name)) {
    return { trackMode: "grams", gramsPerItem: 0, itemLabel: "" };
  }

  const effective =
    grams > 0 ? grams : typicalPackagedPortionGrams(input.name) ?? 0;

  if (isPackagedUnitFoodName(input.name) && isReasonableUnitPortionGrams(effective, input.name)) {
    return {
      trackMode: "items",
      gramsPerItem: effective,
      itemLabel: String(input.itemLabel || "").trim().slice(0, 40) || guessItemLabel(input.name),
    };
  }

  if (input.trackMode === "items" && grams > 0 && isReasonableUnitPortionGrams(grams, input.name)) {
    return {
      trackMode: "items",
      gramsPerItem: grams,
      itemLabel: String(input.itemLabel || "").trim().slice(0, 40) || guessItemLabel(input.name),
    };
  }

  return { trackMode: "grams", gramsPerItem: 0, itemLabel: "" };
}

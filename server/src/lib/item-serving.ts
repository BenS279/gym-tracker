export interface ItemServingInfo {
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel: string;
  packCount: number;
  cleanName: string;
}

export interface MacroPer100g {
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
}

export interface MacroPerItem extends MacroPer100g {
  kcalPerItem: number;
  proteinPerItem: number;
  carbsPerItem: number;
  fatPerItem: number;
}

function num(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function parseGramsFromText(text: string): number | null {
  const match = String(text).match(/(\d+(?:[.,]\d+)?)\s*g\b/i);
  if (!match) return null;
  const n = Number(match[1].replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** e.g. "1 x 51 g", "51g", "6 x 24 g" → per-unit grams when possible */
export function parseGramsFromQuantityField(quantity: string): number | null {
  const text = String(quantity || "").trim();
  if (!text) return null;

  const multi = text.match(/(\d+)\s*x\s*(\d+(?:[.,]\d+)?)\s*g\b/i);
  if (multi) {
    const count = Number(multi[1]);
    const per = Number(multi[2].replace(",", "."));
    if (count > 1 && count <= 24 && per >= 8 && per <= 120) return per;
  }

  return parseGramsFromText(text);
}

export function detectPackCount(
  productName: string,
  extras?: { product_quantity?: unknown; quantity?: unknown }
): number {
  const name = productName.toLowerCase();
  const patterns = [
    /pack\s+of\s+(\d+)/i,
    /\(\s*pack\s+of\s+(\d+)[^)]*\)/i,
    /\bx\s*(\d+)\b/i,
    /(\d+)\s*x\s*\d+\s*g/i,
  ];

  for (const pattern of patterns) {
    const match = name.match(pattern);
    if (match) {
      const count = Number(match[1]);
      if (Number.isFinite(count) && count > 1 && count <= 24) return count;
    }
  }

  const productQty = num(extras?.product_quantity);
  if (productQty != null && productQty > 1 && productQty <= 24) return Math.round(productQty);

  const quantity = String(extras?.quantity || "");
  const qtyMatch = quantity.match(/^(\d+)\s*x/i);
  if (qtyMatch) {
    const count = Number(qtyMatch[1]);
    if (Number.isFinite(count) && count > 1 && count <= 24) return count;
  }

  return 1;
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
    /\bbran\s*flakes?\b/.test(name) ||
    /\b(rice\s*krispies|coco\s*pop|cheerio|krave|shreded\s*wheat)/.test(name) ||
    /\b\w+\s*flakes?\b/.test(name) ||
    /\b\w+\s*loops?\b/.test(name) ||
    /\b\w+\s*puffs?\b/.test(name)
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
    /\bberr(y|ies)\b/.test(name) ||
    /\bstrawberr/.test(name) ||
    /\bblueberr/.test(name) ||
    /\braspberr/.test(name) ||
    /\bmelon\b/.test(name) ||
    /\bavocado/.test(name) ||
    /\bmango\b/.test(name) ||
    /\bpeach\b/.test(name) ||
    /\bplum\b/.test(name) ||
    /\bcherry|cherries/.test(name) ||
    /\bkiwi/.test(name) ||
    /\bcarrot/.test(name) ||
    /\bbroccoli/.test(name) ||
    /\bspinach/.test(name) ||
    /\bonion/.test(name) ||
    /\btomato/.test(name) ||
    /\bmushroom/.test(name) ||
    /\bpotato/.test(name) ||
    /\bsweet\s*potato/.test(name)
  );
}

export function isWeighableIngredient(productName: string): boolean {
  const name = productName.toLowerCase();
  if (/\bprotein\s+bar\b/.test(name)) return false;
  const patterns = [
    /\bmince\b/,
    /\bground\b/,
    /\bbeef\b/,
    /\bsteak\b(?!\s*bake)/,
    /\blamb\b/,
    /\bpork\b/,
    /\bturkey\b/,
    /\bchicken\b/,
    /\bfillet\b/,
    /\bfish\b/,
    /\bsalmon\b/,
    /\btuna\b/,
    /\brice\b(?!\s*krispies)/,
    /\bpasta\b/,
    /\bnoodle/,
    /\boat\b/,
    /\bflour\b/,
    /\bsugar\b/,
    /\bbutter\b/,
    /\bcream\b/,
    /\bcheese\b/,
    /\bmilk\b/,
    /\bhoney\b/,
    /\bwhey\b/,
    /\bprotein\s+powder\b/,
    /\bpowder\b/,
    /\bbread\b/,
    /\bloaf\b/,
  ];
  return patterns.some((pattern) => pattern.test(name));
}

function isPackagedUnitCore(productName: string): boolean {
  const name = productName.toLowerCase();

  if (/\b(bar|squares?)\b/.test(name)) return true;
  if (/\bprotein\s+bar\b/.test(name)) return true;

  if (
    /\b(mars|snickers|twix|bounty|milky\s*way|galaxy|yorkie|kinder|maltesers|reese|hershey|kit\s*kat|aero|wispa|boost|lion\s*bar|picnic|flake|timeout|double\s*decker)\b/.test(
      name
    )
  ) {
    return true;
  }

  if (
    /\b(hula\s*hoops?|walkers|pringles?|quavers?|skips?|wotsits?|monster\s*munch|doritos|cheetos|popchips)\b/.test(
      name
    )
  ) {
    return true;
  }

  if (/\bcrisps?\b/.test(name) || (/\bcrisp\b/.test(name) && !/crispbread/.test(name))) {
    return true;
  }

  if (/\b(grab\s+bag|snack\s+bag|sharing\s+bag)\b/.test(name)) {
    return true;
  }

  if (/\b(bag|packet|pouch)\b/.test(name) && /\b(crisp|chip|snack|hoop)/.test(name)) {
    return true;
  }

  if (/\b(grenade|fulfil|nakd|trek|clif|kind|rxbar|fulfil|barebells|phd\s*smart|grenade)\b/.test(name)) {
    return true;
  }

  return (
    /\bbiscuit/.test(name) ||
    /\bcookie/.test(name) ||
    /\bcracker/.test(name) ||
    /\bnugget/.test(name) ||
    /\bsachet/.test(name) ||
    /\begg\b/.test(name) ||
    /\bwrap\b/.test(name) ||
    /\bfinger\b/.test(name) ||
    /\bsweet\b/.test(name) ||
    /\bcandy\b/.test(name) ||
    /\bchocolate\b/.test(name) ||
    /\bconfection/.test(name) ||
    /\bmuffin/.test(name) ||
    /\bcupcake/.test(name) ||
    /\bcan\b/.test(name) ||
    /\bbottle\b/.test(name) ||
    /\btube\b/.test(name) ||
    /\bpot\b/.test(name) ||
    /\bdonut|doughnut/.test(name) ||
    /\bpastry\b/.test(name) ||
    /\bpie\b/.test(name) ||
    /\bsandwich\b/.test(name)
  );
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

export function isReferenceServingGrams(grams: number): boolean {
  return grams >= 95 && grams <= 105;
}

/** Last resort when OFF omits serving size but product is clearly a single pack */
function typicalPackagedPortionGrams(productName: string): number | null {
  const name = productName.toLowerCase();
  if (/\b(crisps?|crisp\b|hoop|chip|grab\s+bag)\b/.test(name)) return 25;
  if (/\bprotein\s+bar\b/.test(name)) return 60;
  if (/\b(mars|snickers|twix|bounty|yorkie|chocolate|confection)\b/.test(name)) return 51;
  if (/\b(bar|squares?)\b/.test(name)) return 45;
  if (/\bbiscuit/.test(name)) return 35;
  if (/\b(can|bottle)\b/.test(name)) return 330;
  return null;
}

function isReasonableUnitPortionGrams(grams: number, productName: string): boolean {
  if (grams < 8 || grams > 120) return false;
  if (isReferenceServingGrams(grams)) return false;
  const name = productName.toLowerCase();
  if (/\b(bag|crisp|hoop|chip|snack)\b/.test(name)) {
    return grams >= 12 && grams <= 65;
  }
  if (/\b(bar|squares?|biscuit|cookie|finger|protein)\b/.test(name)) {
    return grams >= 12 && grams <= 80;
  }
  if (/\b(mars|snickers|chocolate|confection)\b/.test(name)) {
    return grams >= 20 && grams <= 80;
  }
  return grams >= 8 && grams <= 90;
}

function hasSingleServeNutrition(
  grams: number,
  kcalServing: number | null,
  macrosPer100g: MacroPer100g
): boolean {
  if (kcalServing == null || macrosPer100g.kcalPer100g <= 0) return false;
  const implied = (kcalServing / macrosPer100g.kcalPer100g) * 100;
  return Math.abs(implied - grams) <= Math.max(8, grams * 0.25);
}

function resolveGramsPerItem(input: {
  productName: string;
  servingSize?: string | null;
  servingQuantity?: unknown;
  productQuantity?: unknown;
  quantity?: unknown;
  nutriments?: Record<string, number | string>;
  macrosPer100g: MacroPer100g;
  packCount: number;
}): number | null {
  const nut = input.nutriments || {};
  let grams =
    num(input.servingQuantity) ??
    parseGramsFromText(String(input.servingSize || "")) ??
    parseGramsFromQuantityField(String(input.quantity || ""));

  const kcalServing = num(nut["energy-kcal_serving"]);

  if (!grams && kcalServing != null && input.macrosPer100g.kcalPer100g > 0) {
    grams = (kcalServing / input.macrosPer100g.kcalPer100g) * 100;
  }

  if (grams != null && input.packCount > 1) {
    const rawName = input.productName;
    const nameImpliesPack = /pack\s+of|\(pack|multipack|\bx\s*\d+/i.test(rawName);

    if (nameImpliesPack && grams > 80) {
      grams = grams / input.packCount;
    } else if (
      num(input.productQuantity) != null &&
      num(input.productQuantity)! > 1 &&
      grams > 60
    ) {
      const perUnit = grams / input.packCount;
      if (perUnit >= 10 && perUnit <= 120) grams = perUnit;
    }
  }

  if (kcalServing != null && input.packCount > 1 && /pack\s+of|\(pack/i.test(input.productName)) {
    const impliedGrams =
      input.macrosPer100g.kcalPer100g > 0
        ? (kcalServing / input.packCount / input.macrosPer100g.kcalPer100g) * 100
        : null;
    if (impliedGrams != null && impliedGrams >= 10 && impliedGrams <= 120) {
      grams = impliedGrams;
    }
  }

  if (grams != null && isReasonableUnitPortionGrams(grams, input.productName)) {
    return Math.round(grams * 10) / 10;
  }

  if (isPackagedUnitFoodName(input.productName)) {
    const typical = typicalPackagedPortionGrams(input.productName);
    if (typical != null && kcalServing != null) return typical;
    if (typical != null && !grams) return typical;
  }

  return null;
}

function shouldUseItemMode(
  productName: string,
  gramsPerItem: number | null,
  macrosPer100g: MacroPer100g,
  kcalServing: number | null
): boolean {
  if (shouldTrackPer100g(productName)) return false;

  let grams = gramsPerItem;
  if (grams == null) {
    grams = typicalPackagedPortionGrams(productName);
  }
  if (grams == null || !isReasonableUnitPortionGrams(grams, productName)) {
    return false;
  }

  if (isPackagedUnitFoodName(productName)) return true;

  if (
    !isReferenceServingGrams(grams) &&
    grams <= 90 &&
    (kcalServing != null || hasSingleServeNutrition(grams, kcalServing, macrosPer100g))
  ) {
    return true;
  }

  return false;
}

export function guessItemLabel(productName: string): string {
  const name = productName.toLowerCase();
  if (/\b(hoops?|crisps?|crisp\b|chip|snack\s+bag|grab\s+bag)\b/.test(name)) return "bag";
  if (/\bprotein\s+bar\b/.test(name)) return "bar";
  if (/\bbar\b/.test(name)) return "bar";
  if (/\bsquares?\b/.test(name)) return "bar";
  if (/\bbiscuit/.test(name)) return "biscuit";
  if (/\bcookie/.test(name)) return "cookie";
  if (/\bcan\b/.test(name)) return "can";
  if (/\bbottle\b/.test(name)) return "bottle";
  if (/\begg\b/.test(name)) return "egg";
  return "item";
}

function defaultGramsForItemLabel(label: string): number {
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

export function reconcileStoredServing(input: {
  name: string;
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel?: string | null;
  kcalPer100g?: number;
}): {
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel: string | null;
} {
  const name = String(input.name || "").trim();

  if (input.trackMode === "items") {
    const label =
      String(input.itemLabel || "")
        .trim()
        .slice(0, 40) || guessItemLabel(name);
    const grams = resolveAutoGramsPerItem(name, input.gramsPerItem, label);
    return {
      trackMode: "items",
      gramsPerItem: grams,
      itemLabel: label,
    };
  }

  if (shouldTrackPer100g(name)) {
    return { trackMode: "grams", gramsPerItem: null, itemLabel: null };
  }

  const storedGrams =
    input.gramsPerItem != null && input.gramsPerItem > 0 ? input.gramsPerItem : null;
  const typical = typicalPackagedPortionGrams(name);
  const grams = storedGrams ?? typical;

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

  if (storedGrams != null && isReasonableUnitPortionGrams(storedGrams, name)) {
    return {
      trackMode: "items",
      gramsPerItem: Math.round(storedGrams * 10) / 10,
      itemLabel: String(input.itemLabel || "").trim().slice(0, 40) || guessItemLabel(name),
    };
  }

  return { trackMode: "grams", gramsPerItem: null, itemLabel: null };
}

export function cleanPackagingFromName(name: string): string {
  return name
    .replace(/,?\s*\(pack\s+of\s+\d+[^)]*\)/gi, "")
    .replace(/,?\s*pack\s+of\s+\d+[^,]*/gi, "")
    .replace(/\s*-\s*pack\s+of\s+\d+.*/gi, "")
    .replace(/\s*\(pack\)\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function macrosForGrams(macros: MacroPer100g, grams: number): MacroPerItem {
  const factor = grams / 100;
  return {
    ...macros,
    kcalPerItem: Math.round(macros.kcalPer100g * factor * 10) / 10,
    proteinPerItem: Math.round(macros.proteinPer100g * factor * 10) / 10,
    carbsPerItem: Math.round(macros.carbsPer100g * factor * 10) / 10,
    fatPerItem: Math.round(macros.fatPer100g * factor * 10) / 10,
  };
}

export function parseItemServing(input: {
  productName: string;
  servingSize?: string | null;
  servingQuantity?: unknown;
  productQuantity?: unknown;
  quantity?: unknown;
  nutriments?: Record<string, number | string>;
  macrosPer100g: MacroPer100g;
}): ItemServingInfo {
  const rawName = String(input.productName || "").trim();
  const cleanName = cleanPackagingFromName(rawName) || rawName;
  const packCount = detectPackCount(rawName, {
    product_quantity: input.productQuantity,
    quantity: input.quantity,
  });
  const itemLabel = guessItemLabel(rawName);
  const nut = input.nutriments || {};
  const kcalServing = num(nut["energy-kcal_serving"]);

  if (shouldTrackPer100g(rawName)) {
    return {
      trackMode: "grams",
      gramsPerItem: null,
      itemLabel,
      packCount,
      cleanName,
    };
  }

  const gramsPerItem = resolveGramsPerItem({
    productName: rawName,
    servingSize: input.servingSize,
    servingQuantity: input.servingQuantity,
    productQuantity: input.productQuantity,
    quantity: input.quantity,
    nutriments: input.nutriments,
    macrosPer100g: input.macrosPer100g,
    packCount,
  });

  if (shouldUseItemMode(rawName, gramsPerItem, input.macrosPer100g, kcalServing) && gramsPerItem != null) {
    return {
      trackMode: "items",
      gramsPerItem,
      itemLabel,
      packCount,
      cleanName,
    };
  }

  return {
    trackMode: "grams",
    gramsPerItem: null,
    itemLabel,
    packCount,
    cleanName,
  };
}

/** Prefer parsed OFF serving when writing to catalog */
export function servingFromParsedOffProduct(input: {
  name: string;
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel: string;
}): {
  trackMode: "grams" | "items";
  gramsPerItem: number | null;
  itemLabel: string | null;
} {
  if (input.trackMode === "items" && input.gramsPerItem != null && input.gramsPerItem > 0) {
    const reconciled = reconcileStoredServing({
      name: input.name,
      trackMode: "items",
      gramsPerItem: input.gramsPerItem,
      itemLabel: input.itemLabel,
    });
    if (reconciled.trackMode === "items") {
      return {
        trackMode: "items",
        gramsPerItem: reconciled.gramsPerItem,
        itemLabel: reconciled.itemLabel,
      };
    }
  }

  const inferred = reconcileStoredServing({
    name: input.name,
    trackMode: "grams",
    gramsPerItem: null,
    itemLabel: null,
  });
  return {
    trackMode: inferred.trackMode,
    gramsPerItem: inferred.gramsPerItem,
    itemLabel: inferred.itemLabel,
  };
}

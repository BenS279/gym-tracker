/**
 * Foods sold as discrete units (1 bar, 1 cake, 1 bag) — not bulk/weigh-yourself ingredients.
 * Keep in sync with server/src/lib/packaged-unit-patterns.ts
 */

function n(name: string): string {
  return name.toLowerCase();
}

function any(name: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(name));
}

/** Names that look packaged but are bulk ingredients or recipe components */
const BULK_EXCLUSIONS: RegExp[] = [
  /\b(cake\s*mix|bread\s*mix|muffin\s*mix|brownie\s*mix|pancake\s*mix|cookie\s*mix)\b/,
  /\b(pizza\s*(base|dough|crust)|bread\s*dough)\b/,
  /\b(sliced\s*loaf|whole\s*loaf|granary\s*loaf|white\s*loaf|bloomer)\b/,
  /\b(frozen\s*peas|frozen\s*veg|frozen\s*berry|bag\s*of\s*frozen)\b/,
  /\b(fish\s+and\s+chips)\b/,
  /\b(cooking\s*chocolate|baking\s*chocolate)\b/,
];

const BARS_CHOCOLATE: RegExp[] = [
  /\b(bar|squares?)\b/,
  /\bprotein\s+bar\b/,
  /\b(mars|snickers|twix|bounty|milky\s*way|galaxy|yorkie|kinder|maltesers|reese|hershey|kit\s*kat|aero|wispa|boost|lion\s*bar|picnic|flake|timeout|double\s*decker|cadbury|lindt|toblerone|ferrero|heroes|celebrations|quality\s*street|roses|terry'?s|milka|bournville)\b/,
];

const CRISPS_SNACKS: RegExp[] = [
  /\b(hula\s*hoops?|walkers|pringles?|quavers?|skips?|wotsits?|monster\s*munch|doritos|cheetos|popchips|kettle|tyrrells?|mccoy|pom\s*bear|squares\s*crisp|sunbites?|pom\s*bear)\b/,
  /\bcrisps?\b/,
  /\bcrisp\b(?!bread)/,
  /\b(popcorn|pretzel|nachos?|tortilla\s*chip|pitta\s*chip)\b/,
  /\b(grab\s+bag|snack\s+bag|funsize|fun\s*size|multipack)\b/,
  /\b(bag|packet|pouch)\b.*\b(crisp|chip|snack|hoop)/,
  /\b(crisp|chip|snack|hoop).*\b(bag|packet|pouch)\b/,
];

const PROTEIN_SNACK_BRANDS: RegExp[] = [
  /\b(grenade|fulfil|nakd|trek|clif|kind|rxbar|barebells|phd\s*smart|graze|eat\s*natural|battle\s*bites|maximuscle\s*bar)\b/,
];

const BAKERY_PASTRY: RegExp[] = [
  /\b(mr\s*kipling|gu\b|mcvitie|fox'?s|warburtons?|greggs?|ginsters?)\b/,
  /\b(pitta|pita|naan|bagel|hot\s*cross\s*bun|bread\s*roll|bread\s*bun|bap\b|ciabatta\s*roll|focaccia\s*roll|tea\s*cake)\b/,
  /\b(biscuit|cookie|cracker|wafer|shortbread|hobnob|digestive|rich\s*tea|custard\s*cream|ginger\s*nut|jaffa|eccles|madeleine)\b/,
  /\b(brownie|blondie|rocky\s*road|eclair|profiterole|choux|bakewell|flapjack|wagon\s*wheel|mince\s*pie|scotch\s*egg)\b/,
  /\b(sausage\s*roll|pork\s*pie|cornish\s*pasty|pasty|steak\s*bake|cheese\s*straw)\b/,
  /\b(cake|cupcake|muffin|donut|doughnut|scone|croissant|brioche|crumpet|waffle|blondie)\b/,
  /\b(slice|tart|pie|pastry|finger\s*roll|danish|pain\s*au|panettone)\b/,
  /\b(sandwich|toastie|panini|sub\b|baguette\s*sandwich|wrap|burrito|taco|hot\s*dog)\b/,
  /\b(burger|cheeseburger|hamburger|chicken\s*burger|beef\s*burger|veggie\s*burger)\b/,
];

const MEAT_FISH_UNITS: RegExp[] = [
  /\b(medallion|rashers?|bacon\s*slice|streaky\s*bacon|back\s*bacon)\b/,
  /\b(bacon(?!\s*(bits|flavour|flavor|flavoured|seasoning|crisp|crumb|pieces)))\b/,
  /\b(nugget|goujon|fish\s*finger|fish\s*cake|fishcake|chicken\s*strip|chicken\s*kiev|kiev)\b/,
  /\b(samosa|spring\s*roll|dim\s*sum|gyoza|dumpling|onigiri|sushi\s*roll)\b/,
  /\b(pizza(?!\s*(base|dough|crust|mix)))\b/,
];

const DAIRY_POTS: RegExp[] = [
  /\b(yoghurt|yogurt|fromage\s*frais|mousse|custard\s*pot|rice\s*pudding|trifle|creme\s*caramel|petit\s*filous)\b/,
  /\b(yoghurt|yogurt).*\b(pot|tub)\b/,
  /\b(pot|tub)\b.*\b(yoghurt|yogurt)\b/,
];

const DRINKS_SINGLE: RegExp[] = [
  /\b(can|bottle|carton|juice\s*box|smoothie|milkshake|shake)\b/,
  /\b(lucozade|ribena|innocent|tropicana|frijj|yazoo|prime\s*hydration)\b/,
  /\b(energy\s*drink|red\s*bulll?|monster\s*energy)\b/,
];

const INSTANT_CUPS: RegExp[] = [
  /\b(pot\s*noodle|cup\s*noodle|cup\s*soup|instant\s*noodle|super\s*noodle|soup\s*pot)\b/,
];

const SWEETS: RegExp[] = [
  /\b(lollipop|toffee|fudge|chewing\s*gum|wine\s*gum|jelly\s*bean|haribo|dolly\s*mixture|bonbon|truffle|praline|mint\b|polo\b|skittle|starburst|refreshers?)\b/,
  /\b(sweet|candy|confection)\b/,
  /\bchocolate\b/,
];

const FROZEN_TREATS: RegExp[] = [
  /\b(magnum|cornetto|solero|calippo|fab|feast|drumstick|ice\s*cream\s*bar|ice\s*lolly|lolly)\b/,
];

const OTHER_UNITS: RegExp[] = [
  /\b(sachet|tube|pot|tub|egg\b|raisin.*snack|fruit\s*snack|nut\s*bar|trail\s*mix\s*bar)\b/,
  /\b(pork\s*scratching|jerky|biltong)\b/,
  /\b(vitamin\s*gumm|gummy\s*vitamin|supplement\s*gumm)\b/,
];

const ALL_PACKAGED_GROUPS = [
  BARS_CHOCOLATE,
  CRISPS_SNACKS,
  PROTEIN_SNACK_BRANDS,
  BAKERY_PASTRY,
  MEAT_FISH_UNITS,
  DAIRY_POTS,
  DRINKS_SINGLE,
  INSTANT_CUPS,
  SWEETS,
  FROZEN_TREATS,
  OTHER_UNITS,
];

export function isBulkPackagedExclusion(productName: string): boolean {
  return any(n(productName), BULK_EXCLUSIONS);
}

export function isPackagedUnitFoodName(productName: string): boolean {
  const name = n(productName);
  if (isBulkPackagedExclusion(productName)) return false;
  return ALL_PACKAGED_GROUPS.some((group) => any(name, group));
}

export function typicalPackagedPortionGrams(productName: string): number | null {
  const name = n(productName);
  if (/\b(crisps?|crisp\b|hoop|chip|popcorn|pretzel|nacho|grab\s+bag)\b/.test(name)) return 25;
  if (/\bprotein\s+bar\b/.test(name)) return 60;
  if (/\b(mars|snickers|twix|bounty|yorkie|chocolate|confection|cadbury)\b/.test(name)) return 51;
  if (/\b(bar|squares?)\b/.test(name)) return 45;
  if (/\b(biscuit|cookie|cracker|wafer)\b/.test(name)) return 35;
  if (/\bbakewell/.test(name)) return 47;
  if (/\b(jaffa|eccles|wagon|mince\s*pie)\b/.test(name)) return 40;
  if (/\b(cake|slice|tart|flapjack|pie|pastry|muffin|cupcake|brownie|scone|croissant)\b/.test(name)) return 40;
  if (/\b(sausage\s*roll|pork\s*pie|pasty|steak\s*bake|scotch\s*egg)\b/.test(name)) return 100;
  if (/\b(pitta|pita|naan|bagel|bread\s*roll|bread\s*bun|bap)\b/.test(name)) return 60;
  if (/\b(medallion|rashers?|bacon)\b/.test(name)) return 35;
  if (/\b(sandwich|wrap|burger|panini|toastie)\b/.test(name)) return 180;
  if (/\b(nugget|goujon|fish\s*finger|fish\s*cake)\b/.test(name)) return 30;
  if (/\b(pizza)\b/.test(name)) return 350;
  if (/\b(pot\s*noodle|cup\s*noodle|cup\s*soup)\b/.test(name)) return 75;
  if (/\b(yoghurt|yogurt|fromage\s*frais|mousse)\b/.test(name) && /\b(pot|tub)\b/.test(name)) return 150;
  if (/\b(yoghurt|yogurt)\b/.test(name)) return 125;
  if (/\b(magnum|cornetto|ice\s*cream)\b/.test(name)) return 90;
  if (/\b(can|bottle)\b/.test(name)) return 330;
  if (/\begg\b/.test(name)) return 50;
  return null;
}

export function guessItemLabel(productName: string): string {
  const name = n(productName);
  if (/\b(hoops?|crisps?|crisp\b|chip|popcorn|pretzel|nacho|snack\s+bag|grab\s+bag)\b/.test(name)) return "bag";
  if (/\bprotein\s+bar\b/.test(name)) return "bar";
  if (/\b(bar|squares?|mars|snickers|twix)\b/.test(name)) return "bar";
  if (/\b(bakewells?|cake|slice|tart|flapjack|pie|pastry|muffin|cupcake|brownie|scone|jaffa|eccles)\b/.test(name)) return "cake";
  if (/\b(biscuit|cookie|cracker|wafer|shortbread)\b/.test(name)) return "biscuit";
  if (/\b(sausage\s*roll|pork\s*pie|pasty|steak\s*bake|scotch\s*egg)\b/.test(name)) return "pastry";
  if (/\b(pitta|pita|naan|bagel|bread\s*roll|bread\s*bun|bap)\b/.test(name)) return "item";
  if (/\b(medallion|rashers?|bacon)\b/.test(name)) return "piece";
  if (/\b(sandwich|wrap|burger|panini|toastie|burrito|taco|hot\s*dog)\b/.test(name)) return "sandwich";
  if (/\b(nugget|goujon|fish\s*finger|fish\s*cake|samosa|spring\s*roll)\b/.test(name)) return "piece";
  if (/\b(pizza)\b/.test(name)) return "pizza";
  if (/\b(pot\s*noodle|cup\s*noodle|cup\s*soup)\b/.test(name)) return "pot";
  if (/\b(yoghurt|yogurt|fromage\s*frais|mousse)\b/.test(name)) return "pot";
  if (/\b(magnum|cornetto|lolly|ice\s*cream\s*bar)\b/.test(name)) return "lolly";
  if (/\bcan\b/.test(name)) return "can";
  if (/\bbottle\b/.test(name)) return "bottle";
  if (/\begg\b/.test(name)) return "egg";
  return "item";
}

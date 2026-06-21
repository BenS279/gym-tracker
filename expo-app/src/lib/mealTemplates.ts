import type { MealRow } from "./ingredientServings";
import type { Meal } from "./mealMacros";
import {
  getMealAlternatives,
  mealHasOptionContent,
  type MealAlternative,
} from "./mealVariants";

export interface MealTemplate {
  id: string;
  name: string;
  rows: MealRow[];
  alternatives?: MealAlternative[];
  alternative?: MealAlternative | null;
  savedAt: string;
}

function parseAlternative(raw: unknown): MealAlternative | null {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const alt = raw as Record<string, unknown>;
  const altName = String(alt.name ?? "").trim();
  const altRows: MealRow[] = [];
  if (Array.isArray(alt.rows)) {
    for (const r of alt.rows) {
      if (!r || typeof r !== "object" || Array.isArray(r)) continue;
      const mealRow = r as Record<string, unknown>;
      const ingredientId = Math.trunc(Number(mealRow.ingredientId ?? 0));
      const weightGrams = Number(mealRow.weightGrams ?? 0);
      if (ingredientId <= 0 || !Number.isFinite(weightGrams) || weightGrams <= 0) continue;
      altRows.push({ ingredientId, weightGrams });
    }
  }
  if (!altName || altRows.length === 0) return null;
  return { name: altName, rows: altRows };
}

function parseAlternatives(row: Record<string, unknown>): MealAlternative[] {
  const alternatives: MealAlternative[] = [];
  if (Array.isArray(row.alternatives)) {
    for (const item of row.alternatives) {
      const alt = parseAlternative(item);
      if (alt) alternatives.push(alt);
    }
  }
  if (alternatives.length === 0) {
    const legacy = parseAlternative(row.alternative);
    if (legacy) alternatives.push(legacy);
  }
  return alternatives;
}

function templateAlternatives(template: MealTemplate): MealAlternative[] {
  if (template.alternatives?.length) return template.alternatives;
  if (template.alternative) return [template.alternative];
  return [];
}

export function normalizeMealTemplates(raw: unknown): MealTemplate[] {
  if (!Array.isArray(raw)) return [];
  const out: MealTemplate[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const id = String(row.id ?? "").trim();
    const name = String(row.name ?? "").trim();
    if (!id || !name) continue;

    const rows: MealRow[] = [];
    if (Array.isArray(row.rows)) {
      for (const r of row.rows) {
        if (!r || typeof r !== "object" || Array.isArray(r)) continue;
        const mealRow = r as Record<string, unknown>;
        const ingredientId = Math.trunc(Number(mealRow.ingredientId ?? 0));
        const weightGrams = Number(mealRow.weightGrams ?? 0);
        if (ingredientId <= 0 || !Number.isFinite(weightGrams) || weightGrams <= 0) continue;
        rows.push({ ingredientId, weightGrams });
      }
    }

    const alternatives = parseAlternatives(row);
    if (rows.length === 0 && alternatives.length === 0) continue;

    out.push({
      id,
      name,
      rows,
      alternatives,
      alternative: alternatives[0] ?? null,
      savedAt: typeof row.savedAt === "string" ? row.savedAt : "",
    });
  }

  return out.sort((a, b) => (b.savedAt || "").localeCompare(a.savedAt || ""));
}

export function applyMealTemplate(slot: Meal, template: MealTemplate): Meal {
  const alternatives = templateAlternatives(template).map((alt) => ({
    name: alt.name,
    rows: alt.rows.map((r) => ({ ...r })),
  }));
  const next: Meal = {
    ...slot,
    name: template.name,
    rows: template.rows.map((r) => ({ ...r })),
    alternatives,
    alternative: alternatives[0] ?? null,
    activeOption: "primary",
    activeAlternativeIndex: null,
  };
  if (alternatives.length === 0) {
    delete next.alternative;
    delete next.alternatives;
  }
  return next;
}

export function templateRowCount(template: MealTemplate): number {
  const primary = template.rows.length;
  const alt = templateAlternatives(template).reduce((sum, alt) => sum + alt.rows.length, 0);
  return primary + alt;
}

export function templateSummary(template: MealTemplate): string {
  const parts: string[] = [];
  if (template.rows.length > 0) {
    parts.push(`${template.rows.length} ingredient${template.rows.length === 1 ? "" : "s"}`);
  }
  const alts = templateAlternatives(template);
  const altRows = alts.reduce((sum, alt) => sum + alt.rows.length, 0);
  if (altRows > 0) {
    const altLabel =
      alts.length === 1
        ? `+ alt (${altRows} ingredient${altRows === 1 ? "" : "s"})`
        : `+ ${alts.length} alts (${altRows} ingredient${altRows === 1 ? "" : "s"})`;
    parts.push(altLabel);
  }
  return parts.join(" · ") || "Empty";
}

export function mealHasTemplateContent(meal: Meal): boolean {
  return mealHasOptionContent(meal);
}

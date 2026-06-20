import type { MealRow } from "./ingredientServings";
import type { Meal } from "./mealMacros";
import type { MealAlternative } from "./mealVariants";

export interface MealTemplate {
  id: string;
  name: string;
  rows: MealRow[];
  alternative?: MealAlternative | null;
  savedAt: string;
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

    let alternative: MealAlternative | null = null;
    const altRaw = row.alternative;
    if (altRaw != null && typeof altRaw === "object" && !Array.isArray(altRaw)) {
      const alt = altRaw as Record<string, unknown>;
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
      if (altName && altRows.length > 0) {
        alternative = { name: altName, rows: altRows };
      }
    }

    if (rows.length === 0 && !alternative) continue;

    out.push({
      id,
      name,
      rows,
      alternative,
      savedAt: typeof row.savedAt === "string" ? row.savedAt : "",
    });
  }

  return out.sort((a, b) => (b.savedAt || "").localeCompare(a.savedAt || ""));
}

export function applyMealTemplate(slot: Meal, template: MealTemplate): Meal {
  const next: Meal = {
    ...slot,
    name: template.name,
    rows: template.rows.map((r) => ({ ...r })),
    activeOption: "primary",
  };
  if (template.alternative) {
    next.alternative = {
      name: template.alternative.name,
      rows: template.alternative.rows.map((r) => ({ ...r })),
    };
  } else {
    delete next.alternative;
  }
  return next;
}

export function templateSummary(template: MealTemplate): string {
  const parts: string[] = [];
  if (template.rows.length > 0) {
    parts.push(`${template.rows.length} ingredient${template.rows.length === 1 ? "" : "s"}`);
  }
  if (template.alternative?.rows.length) {
    parts.push(
      `+ alt (${template.alternative.rows.length} ingredient${template.alternative.rows.length === 1 ? "" : "s"})`
    );
  }
  return parts.join(" · ") || "Empty";
}

export function mealHasTemplateContent(meal: Meal): boolean {
  return (meal.rows?.length ?? 0) > 0 || (meal.alternative?.rows?.length ?? 0) > 0;
}

import type { MealPlanDay } from "./mealPlanDay";
import type { Meal } from "./mealMacros";
import { mealHasOptionContent, sanitizeMealForSave, getMealAlternatives } from "./mealVariants";

export type NutritionDayPlanKind = "training" | "rest" | "any";

export interface NutritionDayTemplate {
  id: string;
  name: string;
  planDay: NutritionDayPlanKind;
  meals: Meal[];
  savedAt: string;
}

function sanitizePlanDay(value: unknown): NutritionDayPlanKind {
  if (value === "training" || value === "rest" || value === "any") return value;
  return "any";
}

export function normalizeNutritionDayTemplates(raw: unknown): NutritionDayTemplate[] {
  if (!Array.isArray(raw)) return [];
  const out: NutritionDayTemplate[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const id = String(row.id ?? "").trim();
    const name = String(row.name ?? "").trim();
    if (!id || !name) continue;
    if (!Array.isArray(row.meals) || row.meals.length === 0) continue;

    const meals = row.meals
      .filter((meal) => meal && typeof meal === "object" && !Array.isArray(meal))
      .map((meal) => sanitizeMealForSave(meal as Meal));

    const hasContent = meals.some((meal) => mealHasOptionContent(meal));
    if (!hasContent) continue;

    out.push({
      id,
      name,
      planDay: sanitizePlanDay(row.planDay),
      meals,
      savedAt: typeof row.savedAt === "string" ? row.savedAt : "",
    });
  }
  return out.sort((a, b) => (b.savedAt || "").localeCompare(a.savedAt || ""));
}

export function dayTemplatePlanLabel(planDay: NutritionDayPlanKind): string {
  if (planDay === "training") return "Training day";
  if (planDay === "rest") return "Rest day";
  return "Any day";
}

export function dayTemplateSummary(template: NutritionDayTemplate): string {
  const count = template.meals.length;
  return `${count} meal${count === 1 ? "" : "s"} · ${dayTemplatePlanLabel(template.planDay)}`;
}

export function dayTemplateMatchesPlanDay(
  template: NutritionDayTemplate,
  planDay: MealPlanDay
): boolean {
  return template.planDay === "any" || template.planDay === planDay;
}

/** All day templates, with ones matching the current tab listed first. */
export function sortDayTemplatesForPicker(
  templates: NutritionDayTemplate[],
  planDay: MealPlanDay
): NutritionDayTemplate[] {
  return [...templates].sort((a, b) => {
    const aMatch = dayTemplateMatchesPlanDay(a, planDay) ? 0 : 1;
    const bMatch = dayTemplateMatchesPlanDay(b, planDay) ? 0 : 1;
    if (aMatch !== bMatch) return aMatch - bMatch;
    return (b.savedAt || "").localeCompare(a.savedAt || "");
  });
}

export function cloneMealsFromDayTemplate(template: NutritionDayTemplate): Meal[] {
  return template.meals.map((meal) =>
    sanitizeMealForSave({
      ...meal,
      rows: (meal.rows ?? []).map((row) => ({ ...row })),
      alternatives: getMealAlternatives(meal).map((alt) => ({
        name: alt.name,
        rows: alt.rows.map((row) => ({ ...row })),
      })),
    })
  );
}

export function dayHasTemplateContent(meals: Meal[]): boolean {
  return meals.some((meal) => mealHasOptionContent(meal));
}

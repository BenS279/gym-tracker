import { randomUUID } from "node:crypto";
import { query } from "../db.js";
import { ensureNutritionDayTemplatesSchema } from "../lib/ensure-nutrition-day-templates-schema.js";
import { nutritionDayTemplatesTableExists } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import { mealHasAnyIngredientRows } from "../lib/meal-options.js";
import { sanitizeMealsPayload } from "../lib/meal-plan-payload.js";
import { templateFingerprint } from "./meal-templates.js";
import type { Meal } from "./roadmap-sync.js";

export type NutritionDayPlanKind = "training" | "rest" | "any";

export interface NutritionDayTemplate {
  id: string;
  name: string;
  planDay: NutritionDayPlanKind;
  meals: Meal[];
  savedAt: string;
  fingerprint: string;
}

const MAX_DAY_TEMPLATES = 24;

function dayTemplateFingerprint(template: {
  name: string;
  planDay: NutritionDayPlanKind;
  meals: Meal[];
}): string {
  const mealParts = template.meals.map((meal) =>
    templateFingerprint({
      name: meal.name,
      rows: meal.rows ?? [],
      alternatives: meal.alternatives,
      alternative: meal.alternative ?? null,
    })
  );
  return `${String(template.name).trim().toLowerCase()}|${template.planDay}|${mealParts.join(";")}`;
}

function sanitizePlanDay(value: unknown): NutritionDayPlanKind {
  if (value === "training" || value === "rest" || value === "any") return value;
  return "any";
}

function sanitizeStoredDayTemplate(raw: unknown): NutritionDayTemplate | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const name = String(row.name ?? "").trim();
  if (!name) return null;

  let meals: Meal[] = [];
  try {
    meals = sanitizeMealsPayload(row.meals);
  } catch {
    return null;
  }

  const hasContent = meals.some((meal) => mealHasAnyIngredientRows(meal));
  if (!hasContent) return null;

  const planDay = sanitizePlanDay(row.planDay);
  const snapshot = { name, planDay, meals };
  const fingerprint =
    typeof row.fingerprint === "string" && row.fingerprint
      ? row.fingerprint
      : dayTemplateFingerprint(snapshot);
  const id =
    typeof row.id === "string" && row.id.trim() ? row.id.trim() : randomUUID();
  const savedAt =
    typeof row.savedAt === "string" && row.savedAt ? row.savedAt : new Date().toISOString();

  return { id, name, planDay, meals, savedAt, fingerprint };
}

export async function loadNutritionDayTemplates(userId: string): Promise<NutritionDayTemplate[]> {
  await ensureNutritionDayTemplatesSchema();
  if (!(await nutritionDayTemplatesTableExists())) return [];
  const res = await query<{ templates_json: unknown }>(
    "SELECT templates_json FROM nutrition_day_templates WHERE user_id = $1 LIMIT 1",
    [userId]
  );
  const raw = res.rows[0]?.templates_json;
  if (!Array.isArray(raw)) return [];

  const out: NutritionDayTemplate[] = [];
  for (const item of raw) {
    const t = sanitizeStoredDayTemplate(item);
    if (t) out.push(t);
  }
  return out.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

async function saveNutritionDayTemplates(
  userId: string,
  templates: NutritionDayTemplate[]
): Promise<void> {
  await ensureNutritionDayTemplatesSchema();
  if (!(await nutritionDayTemplatesTableExists())) {
    jsonError(
      503,
      "Nutrition day templates are not set up yet. Run database migrations or contact support."
    );
  }
  await query(
    `INSERT INTO nutrition_day_templates (user_id, templates_json, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       templates_json = EXCLUDED.templates_json,
       updated_at = NOW()`,
    [userId, JSON.stringify(templates)]
  );
}

export async function upsertNutritionDayTemplate(
  userId: string,
  body: Record<string, unknown>
): Promise<NutritionDayTemplate> {
  await ensureNutritionDayTemplatesSchema();
  if (!(await nutritionDayTemplatesTableExists())) {
    jsonError(
      503,
      "Nutrition day templates are not set up yet. Run database migrations or contact support."
    );
  }

  const name = String(body.name ?? "").trim();
  if (!name) {
    jsonError(400, "Template name is required.");
  }

  const meals = sanitizeMealsPayload(body.meals);
  const hasContent = meals.some((meal) => mealHasAnyIngredientRows(meal));
  if (!hasContent) {
    jsonError(400, "Add at least one ingredient before saving a day template.");
  }

  const planDay = sanitizePlanDay(body.planDay);
  const snapshot = { name: name.slice(0, 80), planDay, meals };
  const fingerprint = dayTemplateFingerprint(snapshot);
  const existing = await loadNutritionDayTemplates(userId);
  const templates = [...existing];
  const now = new Date().toISOString();
  const idx = templates.findIndex((t) => t.fingerprint === fingerprint);
  let saved: NutritionDayTemplate;

  if (idx >= 0) {
    const prev = templates[idx];
    templates.splice(idx, 1);
    saved = {
      ...prev,
      name: snapshot.name,
      planDay,
      meals,
      fingerprint,
      savedAt: now,
    };
    templates.unshift(saved);
  } else {
    saved = {
      id: randomUUID(),
      ...snapshot,
      fingerprint,
      savedAt: now,
    };
    templates.unshift(saved);
  }

  await saveNutritionDayTemplates(userId, templates.slice(0, MAX_DAY_TEMPLATES));
  return saved;
}

export async function clearNutritionDayTemplates(userId: string): Promise<void> {
  if (!(await nutritionDayTemplatesTableExists())) return;
  await query("DELETE FROM nutrition_day_templates WHERE user_id = $1", [userId]);
}

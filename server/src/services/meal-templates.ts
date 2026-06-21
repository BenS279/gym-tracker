import { randomUUID } from "node:crypto";
import { query } from "../db.js";
import { ensureMealTemplatesSchema } from "../lib/ensure-meal-templates-schema.js";
import { mealTemplatesTableExists } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import type { Meal, MealAlternative, MealRow } from "./roadmap-sync.js";

export interface MealTemplate {
  id: string;
  name: string;
  rows: MealRow[];
  alternative?: MealAlternative | null;
  savedAt: string;
  fingerprint: string;
}

const MAX_TEMPLATES = 48;

function rowsFingerprint(rows: MealRow[]): string {
  return [...rows]
    .map((r) => `${r.ingredientId}:${r.weightGrams}`)
    .sort()
    .join(",");
}

export function templateFingerprint(template: {
  name: string;
  rows: MealRow[];
  alternative?: MealAlternative | null;
}): string {
  const alt = template.alternative;
  const altPart = alt
    ? `${String(alt.name).trim().toLowerCase()}|${rowsFingerprint(alt.rows ?? [])}`
    : "";
  return `${String(template.name).trim().toLowerCase()}|${rowsFingerprint(template.rows ?? [])}|${altPart}`;
}

function mealHasTemplateContent(meal: Meal): boolean {
  return (meal.rows?.length ?? 0) > 0 || (meal.alternative?.rows?.length ?? 0) > 0;
}

function snapshotFromMeal(meal: Meal): Omit<MealTemplate, "id" | "savedAt" | "fingerprint"> {
  const name = String(meal.name ?? "").trim() || "Meal";
  const rows = (meal.rows ?? []).filter((r) => r.ingredientId > 0 && r.weightGrams > 0);
  let alternative: MealAlternative | null = null;
  if (meal.alternative) {
    const altRows = (meal.alternative.rows ?? []).filter(
      (r) => r.ingredientId > 0 && r.weightGrams > 0
    );
    alternative = {
      name: String(meal.alternative.name ?? "").trim() || `${name} (alt)`,
      rows: altRows,
    };
    if (altRows.length === 0) alternative = null;
  }
  return { name, rows, alternative };
}

function sanitizeStoredTemplate(raw: unknown): MealTemplate | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const name = String(row.name ?? "").trim();
  if (!name) return null;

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

  if (rows.length === 0 && !alternative) return null;

  const snapshot = { name, rows, alternative };
  const fingerprint =
    typeof row.fingerprint === "string" && row.fingerprint
      ? row.fingerprint
      : templateFingerprint(snapshot);

  const id =
    typeof row.id === "string" && row.id.trim() ? row.id.trim() : randomUUID();
  const savedAt =
    typeof row.savedAt === "string" && row.savedAt ? row.savedAt : new Date().toISOString();

  return { id, name, rows, alternative, savedAt, fingerprint };
}

export async function loadMealTemplates(userId: string): Promise<MealTemplate[]> {
  await ensureMealTemplatesSchema();
  if (!(await mealTemplatesTableExists())) return [];
  const res = await query<{ templates_json: unknown }>(
    "SELECT templates_json FROM meal_templates WHERE user_id = $1 LIMIT 1",
    [userId]
  );
  const raw = res.rows[0]?.templates_json;
  if (!Array.isArray(raw)) return [];

  const out: MealTemplate[] = [];
  for (const item of raw) {
    const t = sanitizeStoredTemplate(item);
    if (t) out.push(t);
  }

  return out.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

async function saveMealTemplates(userId: string, templates: MealTemplate[]): Promise<void> {
  await ensureMealTemplatesSchema();
  if (!(await mealTemplatesTableExists())) {
    jsonError(
      503,
      "Meal templates are not set up yet. Run database migrations or contact support."
    );
  }
  await query(
    `INSERT INTO meal_templates (user_id, templates_json, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       templates_json = EXCLUDED.templates_json,
       updated_at = NOW()`,
    [userId, JSON.stringify(templates)]
  );
}

/** Save or refresh a single meal template (coach library or client auto-save). */
export async function upsertMealTemplate(
  userId: string,
  meal: Meal,
  opts?: { name?: string }
): Promise<MealTemplate> {
  await ensureMealTemplatesSchema();
  if (!(await mealTemplatesTableExists())) {
    jsonError(
      503,
      "Meal templates are not set up yet. Run database migrations or contact support."
    );
  }
  if (!mealHasTemplateContent(meal)) {
    jsonError(400, "Add at least one ingredient before saving a template.");
  }

  const snapshot = snapshotFromMeal(meal);
  if (opts?.name?.trim()) {
    snapshot.name = opts.name.trim().slice(0, 80);
  }

  const fingerprint = templateFingerprint(snapshot);
  const existing = await loadMealTemplates(userId);
  const templates = [...existing];
  const now = new Date().toISOString();
  const idx = templates.findIndex((t) => t.fingerprint === fingerprint);
  let saved: MealTemplate;

  if (idx >= 0) {
    const prev = templates[idx];
    templates.splice(idx, 1);
    saved = {
      ...prev,
      name: snapshot.name,
      rows: snapshot.rows,
      alternative: snapshot.alternative ?? null,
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

  await saveMealTemplates(userId, templates.slice(0, MAX_TEMPLATES));
  return saved;
}

/** Upsert templates from meals that have at least one ingredient row. */
export async function mergeMealsIntoTemplates(userId: string, meals: Meal[]): Promise<void> {
  if (!(await mealTemplatesTableExists())) return;
  const snapshots = meals.filter(mealHasTemplateContent).map(snapshotFromMeal);
  if (snapshots.length === 0) return;

  const existing = await loadMealTemplates(userId);
  const templates = [...existing];
  const now = new Date().toISOString();

  for (const snapshot of snapshots) {
    const fingerprint = templateFingerprint(snapshot);
    const idx = templates.findIndex((t) => t.fingerprint === fingerprint);
    if (idx >= 0) {
      const prev = templates[idx];
      templates.splice(idx, 1);
      templates.unshift({
        ...prev,
        name: snapshot.name,
        rows: snapshot.rows,
        alternative: snapshot.alternative ?? null,
        fingerprint,
        savedAt: now,
      });
    } else {
      templates.unshift({
        id: randomUUID(),
        ...snapshot,
        fingerprint,
        savedAt: now,
      });
    }
  }

  await saveMealTemplates(userId, templates.slice(0, MAX_TEMPLATES));
}

export async function clearMealTemplates(userId: string): Promise<void> {
  await query("DELETE FROM meal_templates WHERE user_id = $1", [userId]);
}

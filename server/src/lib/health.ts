import fs from "node:fs";
import path from "node:path";
import { query } from "../db.js";
import { getSchemaHealth, schemaMigrationHint } from "./db-schema.js";
import { jwtSecretConfigured } from "./jwt-secret.js";
import { adminStaticStatus } from "./admin-static.js";
import { coachStaticStatus } from "./coach-static.js";
import { emailProviderDescription, emailProviderReady } from "./email-config.js";

const REQUIRED_TABLES = [
  "daily_log",
  "daily_nutrition_log",
  "body_measurements_log",
  "ped_bloodwork_log",
  "coach_resources",
  "coach_challenges",
  "coach_challenge_enrollments",
  "training_day_meals",
  "rest_day_meals",
  "meal_templates",
  "nutrition_day_templates",
  "ingredient_catalog",
  "supplements",
  "check_in_form",
  "cardio_targets",
  "app_theme",
  "coaching_roadmap",
  "exercise_catalog",
  "workout_programs",
  "workout_preferences",
  "users",
] as const;

/** Minimal public probe for load balancers — no schema or row counts. */
export async function publicHealthCheck(): Promise<{ ok: boolean }> {
  try {
    await query("SELECT 1");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/** Operator-only diagnostics (admin auth or HEALTH_CHECK_SECRET). */
export async function detailedHealthCheck(): Promise<Record<string, unknown>> {
  const checks: Record<string, unknown> = {
    node: true,
    database: false,
    tables: {} as Record<string, { exists: boolean; rows: number | null }>,
  };

  await query("SELECT 1");
  checks.database = true;

  for (const table of REQUIRED_TABLES) {
    const existsRes = await query<{ c: string }>(
      `SELECT COUNT(*) AS c FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = $1`,
      [table]
    );
    const exists = Number(existsRes.rows[0]?.c) > 0;
    let rows: number | null = null;
    if (exists) {
      const countRes = await query<{ c: string }>(`SELECT COUNT(*) AS c FROM ${table}`);
      rows = Number(countRes.rows[0]?.c);
    }
    (checks.tables as Record<string, { exists: boolean; rows: number | null }>)[table] =
      { exists, rows };
  }

  const schema = await getSchemaHealth();
  checks.schema = schema;
  const migrateHint = schemaMigrationHint(schema);
  if (migrateHint) {
    checks.migrate = migrateHint;
  }

  const adminStatic = adminStaticStatus();
  const coachStatic = coachStaticStatus();
  checks.jwt_secret = jwtSecretConfigured();
  checks.email = {
    ready: emailProviderReady(),
    provider: emailProviderDescription(),
  };

  checks.portals = {
    admin: {
      enabled: adminStatic.enabled,
      dist: adminStatic.distDir,
      indexExists: adminStatic.distDir
        ? fs.existsSync(path.join(adminStatic.distDir, "index.html"))
        : false,
    },
    coach: {
      enabled: coachStatic.enabled,
      dist: coachStatic.distDir,
      indexExists: coachStatic.distDir
        ? fs.existsSync(path.join(coachStatic.distDir, "index.html"))
        : false,
    },
  };

  return { ok: true, checks };
}

export function healthSecretAuthorized(header: string | undefined): boolean {
  const secret = process.env.HEALTH_CHECK_SECRET?.trim();
  if (!secret) return false;
  const bearer = header?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  return bearer === secret;
}

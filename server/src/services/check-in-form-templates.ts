import { query } from "../db.js";
import { jsonError } from "../lib/http.js";
import { DEFAULT_WEEKLY_CHECK_IN_DAY } from "../lib/weekly-check-in-constants.js";
import { fetchMemberCoachingStatus, getClientWeeklyCheckInDay, coachManagesMemberPlans } from "./coaching-access.js";
import {
  defaultCheckInFields,
  defaultWeeklyCheckInFields,
  getCheckInForm,
  sanitizeCheckInFields,
  sanitizeWeeklyCheckInFields,
} from "./check-in-form.js";

const TEMPLATE_ID = 1;

function decodeStoredFormFields(
  stored: unknown,
  sanitize: (body: Record<string, unknown>) => Array<Record<string, unknown>>,
  defaults: () => Array<Record<string, unknown>>
): Array<Record<string, unknown>> {
  if (!Array.isArray(stored) || stored.length === 0) {
    return defaults();
  }
  const decoded = sanitize({ fields: stored });
  return decoded.length > 0 ? decoded : defaults();
}

export interface CheckInFormTemplates {
  dailyFields: Array<Record<string, unknown>>;
  weeklyFields: Array<Record<string, unknown>>;
  weeklyCheckInDay: number;
  updatedAt: string | null;
}

async function templatesTableExists(): Promise<boolean> {
  const res = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = 'check_in_form_templates'`
  );
  return Number(res.rows[0]?.c) > 0;
}

async function loadTemplateRow(): Promise<{
  daily_fields_json: unknown;
  weekly_fields_json: unknown;
  weekly_check_in_day: number;
  updated_at: Date | null;
} | null> {
  if (!(await templatesTableExists())) return null;
  const res = await query<{
    daily_fields_json: unknown;
    weekly_fields_json: unknown;
    weekly_check_in_day: number;
    updated_at: Date;
  }>(
    `SELECT daily_fields_json, weekly_fields_json, weekly_check_in_day, updated_at
     FROM check_in_form_templates WHERE id = $1 LIMIT 1`,
    [TEMPLATE_ID]
  );
  return res.rows[0] ?? null;
}

export async function getSharedFormTemplates(): Promise<CheckInFormTemplates> {
  const row = await loadTemplateRow();
  if (!row) {
    return {
      dailyFields: defaultCheckInFields(),
      weeklyFields: defaultWeeklyCheckInFields(),
      weeklyCheckInDay: DEFAULT_WEEKLY_CHECK_IN_DAY,
      updatedAt: null,
    };
  }
  const dailyDecoded = decodeStoredFormFields(
    row.daily_fields_json,
    sanitizeCheckInFields,
    defaultCheckInFields
  );
  const weeklyDecoded = decodeStoredFormFields(
    row.weekly_fields_json,
    sanitizeWeeklyCheckInFields,
    defaultWeeklyCheckInFields
  );
  return {
    dailyFields: dailyDecoded,
    weeklyFields: weeklyDecoded,
    weeklyCheckInDay: Number(row.weekly_check_in_day) || DEFAULT_WEEKLY_CHECK_IN_DAY,
    updatedAt: row.updated_at?.toISOString() ?? null,
  };
}

export async function saveSharedDailyForm(body: Record<string, unknown>) {
  if (!(await templatesTableExists())) {
    jsonError(503, "Check-in templates are not set up yet. Run database migrations.");
  }
  const fields = sanitizeCheckInFields(body);
  await query(
    `INSERT INTO check_in_form_templates (id, daily_fields_json, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET
       daily_fields_json = EXCLUDED.daily_fields_json,
       updated_at = NOW()`,
    [TEMPLATE_ID, JSON.stringify(fields)]
  );
  return { fields };
}

export async function saveSharedWeeklyForm(body: Record<string, unknown>) {
  if (!(await templatesTableExists())) {
    jsonError(503, "Check-in templates are not set up yet. Run database migrations.");
  }
  const fields = sanitizeWeeklyCheckInFields(body);
  await query(
    `INSERT INTO check_in_form_templates (id, weekly_fields_json, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET
       weekly_fields_json = EXCLUDED.weekly_fields_json,
       updated_at = NOW()`,
    [TEMPLATE_ID, JSON.stringify(fields)]
  );
  return { fields };
}

export async function saveWeeklyCheckInDay(day: number) {
  if (!(await templatesTableExists())) {
    jsonError(503, "Check-in templates are not set up yet. Run database migrations.");
  }
  const d = Math.trunc(day);
  if (!Number.isFinite(d) || d < 0 || d > 6) {
    jsonError(400, "weeklyCheckInDay must be 0–6 (Sunday–Saturday).");
  }
  await query(
    `INSERT INTO check_in_form_templates (id, weekly_check_in_day, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (id) DO UPDATE SET
       weekly_check_in_day = EXCLUDED.weekly_check_in_day,
       updated_at = NOW()`,
    [TEMPLATE_ID, d]
  );
  return { weeklyCheckInDay: d };
}

/** Daily form for a member: coach-managed clients use shared template; others use personal row. */
export async function getDailyFormForUser(userId: string) {
  const coaching = await fetchMemberCoachingStatus(userId);
  if (coachManagesMemberPlans(coaching)) {
    const templates = await getSharedFormTemplates();
    return { fields: templates.dailyFields };
  }
  return getCheckInForm(userId);
}

export async function getWeeklyFormForUser(userId: string) {
  const templates = await getSharedFormTemplates();
  const weeklyCheckInDay = await getClientWeeklyCheckInDay(userId);
  return {
    fields: templates.weeklyFields,
    weeklyCheckInDay,
  };
}

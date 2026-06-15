import { query } from "../db.js";
import {
  COACH_EMAIL_PLACEHOLDERS,
  COACH_EMAIL_TEMPLATE_KEYS,
  COACH_EMAIL_TEMPLATE_LABELS,
  defaultCoachEmailSettings,
  defaultCoachEmailTemplates,
  renderCoachEmailTemplate,
  sanitizeCoachEmailSettings,
  type CoachEmailSettings,
  type CoachEmailTemplateKey,
} from "../lib/coach-email-templates.js";
import { coachEmailSettingsTableExists } from "../lib/db-schema.js";
import { getCoachClientAppConfig } from "./coach-client-app-config.js";
import { resolveCoachPortalBaseUrl } from "../lib/coach-portal-url.js";

export async function getCoachEmailSettings(coachId: string): Promise<CoachEmailSettings> {
  if (!(await coachEmailSettingsTableExists())) {
    return defaultCoachEmailSettings();
  }
  const res = await query<{ settings_json: unknown }>(
    `SELECT settings_json FROM coach_email_settings WHERE coach_id = $1 LIMIT 1`,
    [coachId]
  );
  const raw = res.rows[0]?.settings_json;
  if (!raw || typeof raw !== "object") {
    return defaultCoachEmailSettings();
  }
  return sanitizeCoachEmailSettings(raw);
}

export async function saveCoachEmailSettings(
  coachId: string,
  body: unknown
): Promise<CoachEmailSettings> {
  const settings = sanitizeCoachEmailSettings(body);
  if (!(await coachEmailSettingsTableExists())) {
    throw new Error(
      "Email customisation is not set up yet. Run: cd server && npm run db:migrate (039_coach_email_settings.sql)"
    );
  }
  await query(
    `INSERT INTO coach_email_settings (coach_id, settings_json)
     VALUES ($1, $2::jsonb)
     ON CONFLICT (coach_id) DO UPDATE SET
       settings_json = EXCLUDED.settings_json,
       updated_at = NOW()`,
    [coachId, JSON.stringify(settings)]
  );
  return settings;
}

async function coachAppName(coachId: string): Promise<string> {
  const config = await getCoachClientAppConfig(coachId);
  return config.branding.appName.trim() || "YourPT.app";
}

export async function renderCoachAutomatedEmail(
  coachId: string,
  key: CoachEmailTemplateKey,
  vars: Record<string, string>
): Promise<{ subject: string; text: string }> {
  const [settings, appName, portalUrl] = await Promise.all([
    getCoachEmailSettings(coachId),
    coachAppName(coachId),
    resolveCoachPortalBaseUrl(coachId),
  ]);
  return renderCoachEmailTemplate(key, settings, {
    appName,
    portalUrl,
    ...vars,
  });
}

export async function getCoachEmailSettingsPayload(coachId: string) {
  const [settings, portalUrl] = await Promise.all([
    getCoachEmailSettings(coachId),
    resolveCoachPortalBaseUrl(coachId),
  ]);
  return {
    settings,
    defaults: defaultCoachEmailSettings(),
    portalUrl,
    templates: COACH_EMAIL_TEMPLATE_KEYS.map((key) => ({
      key,
      label: COACH_EMAIL_TEMPLATE_LABELS[key].label,
      description: COACH_EMAIL_TEMPLATE_LABELS[key].description,
      placeholders: COACH_EMAIL_PLACEHOLDERS[key],
      default: defaultCoachEmailTemplates()[key],
      current: {
        subject:
          settings.templates[key]?.subject?.trim() ||
          defaultCoachEmailTemplates()[key].subject,
        body:
          settings.templates[key]?.body?.trim() || defaultCoachEmailTemplates()[key].body,
      },
    })),
  };
}

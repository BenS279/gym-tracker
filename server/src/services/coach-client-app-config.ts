import { query } from "../db.js";
import {
  defaultCoachClientAppConfig,
  sanitizeCoachClientAppConfig,
  type CoachClientAppConfig,
} from "../lib/client-app-config.js";
import { coachClientAppConfigTableExists } from "../lib/db-schema.js";
import { fetchMemberCoachingStatus } from "./coaching-access.js";

export async function getCoachClientAppConfig(
  coachId: string
): Promise<CoachClientAppConfig> {
  if (!(await coachClientAppConfigTableExists())) {
    return defaultCoachClientAppConfig();
  }
  const res = await query<{ config_json: unknown }>(
    `SELECT config_json FROM coach_client_app_config WHERE coach_id = $1 LIMIT 1`,
    [coachId]
  );
  const raw = res.rows[0]?.config_json;
  if (!raw || typeof raw !== "object") {
    return defaultCoachClientAppConfig();
  }
  return sanitizeCoachClientAppConfig(raw);
}

export async function saveCoachClientAppConfig(
  coachId: string,
  body: unknown
): Promise<CoachClientAppConfig> {
  const config = sanitizeCoachClientAppConfig(body);
  if (!(await coachClientAppConfigTableExists())) {
    throw new Error(
      "Client app customisation is not set up yet. Run: cd server && npm run db:migrate (023_coach_client_app_config.sql)"
    );
  }
  await query(
    `INSERT INTO coach_client_app_config (coach_id, config_json)
     VALUES ($1, $2::jsonb)
     ON CONFLICT (coach_id) DO UPDATE SET
       config_json = EXCLUDED.config_json,
       updated_at = NOW()`,
    [coachId, JSON.stringify(config)]
  );
  return config;
}

export async function getMemberClientAppConfig(
  memberId: string
): Promise<CoachClientAppConfig | null> {
  const coaching = await fetchMemberCoachingStatus(memberId);
  if (!coaching.isCoached || !coaching.coachId) {
    return null;
  }
  return getCoachClientAppConfig(coaching.coachId);
}

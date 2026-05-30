import { query } from "../db.js";

export type UserJsonTable =
  | "check_in_form"
  | "supplements"
  | "cardio_targets"
  | "app_theme"
  | "coaching_roadmap"
  | "training_day_meals"
  | "rest_day_meals";

const JSON_COLUMNS: Record<UserJsonTable, string> = {
  check_in_form: "fields_json",
  supplements: "supplements_json",
  cardio_targets: "targets_json",
  app_theme: "theme_json",
  coaching_roadmap: "roadmap_json",
  training_day_meals: "meals_json",
  rest_day_meals: "meals_json",
};

export async function upsertUserJson(
  table: UserJsonTable,
  userId: string,
  value: unknown
): Promise<void> {
  const column = JSON_COLUMNS[table];
  await query(
    `INSERT INTO ${table} (user_id, ${column}, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       ${column} = EXCLUDED.${column},
       updated_at = NOW()`,
    [userId, JSON.stringify(value)]
  );
}

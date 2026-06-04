export const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID ?? "default";
export const API_DEBUG = process.env.API_DEBUG === "true";

function migrationHintFromDbError(message: string): string | null {
  const m = message.toLowerCase();
  if (m.includes("approval_status") || m.includes("submitted_by_user_id")) {
    return "Database is missing exercise approval columns. Run: cd server && npm run db:migrate (013_exercise_catalog_shared.sql)";
  }
  if (m.includes("exercise_submissions")) {
    return "Database is missing exercise_submissions. Run: cd server && npm run db:migrate (013_exercise_catalog_shared.sql)";
  }
  if (m.includes("coaching_roadmap")) {
    return "Database is missing coaching_roadmap. Run migrations from postgres/migrations or postgres/init.";
  }
  if (m.includes("ingredient_catalog") && m.includes("user_id")) {
    return "Food catalog schema is out of date. Run: cd server && npm run db:migrate (011–012 ingredient approval).";
  }
  if (m.includes("ingredient_submissions") || m.includes("meal_templates")) {
    return "Database is missing meal/food tables. Run: cd server && npm run db:migrate";
  }
  return null;
}

export function dbErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    console.error("Database error:", err.message);
    const hint = migrationHintFromDbError(err.message);
    if (hint) return hint;
    if (API_DEBUG) return err.message;
  } else {
    console.error("Database error:", err);
  }
  return "A database error occurred.";
}

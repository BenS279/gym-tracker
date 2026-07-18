import { query } from "../db.js";

const cache = new Map<string, boolean>();

async function columnExists(table: string, column: string): Promise<boolean> {
  const key = `col:${table}.${column}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  const res = await query<{ ok: number }>(
    `SELECT 1 AS ok FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2
     LIMIT 1`,
    [table, column]
  );
  const exists = res.rows.length > 0;
  // Only cache positive results so a later db:migrate is picked up without redeploy.
  if (exists) cache.set(key, true);
  else cache.delete(key);
  return exists;
}

async function tableExists(table: string): Promise<boolean> {
  const key = `table:${table}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  const res = await query<{ ok: number }>(
    `SELECT 1 AS ok FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = $1
     LIMIT 1`,
    [table]
  );
  const exists = res.rows.length > 0;
  if (exists) cache.set(key, true);
  else cache.delete(key);
  return exists;
}

export async function usersHasMustResetPassword(): Promise<boolean> {
  return columnExists("users", "must_reset_password");
}

/** role/status/deleted_at/last_login_at from migration 009_admin.sql */
/** All profile columns from 009_admin.sql must exist before using real columns. */
export async function usersHasAdminProfileColumns(): Promise<boolean> {
  const [role, status, deletedAt] = await Promise.all([
    columnExists("users", "role"),
    columnExists("users", "status"),
    columnExists("users", "deleted_at"),
  ]);
  return role && status && deletedAt;
}

/** SELECT fragments for users profile columns — safe on partial pre-009 schemas. */
export async function userProfileSelectColumns(): Promise<string> {
  const [hasRole, hasStatus, hasDeletedAt] = await Promise.all([
    columnExists("users", "role"),
    columnExists("users", "status"),
    columnExists("users", "deleted_at"),
  ]);
  const parts: string[] = [];
  parts.push(hasRole ? "role" : "'user' AS role");
  parts.push(hasStatus ? "status" : "'active' AS status");
  parts.push(hasDeletedAt ? "deleted_at" : "NULL::timestamptz AS deleted_at");
  return parts.join(", ");
}

export async function getSchemaHealth(): Promise<Record<string, boolean>> {
  const [
    users_role,
    users_status,
    users_deleted_at,
    users_must_reset_password,
    users_last_login_at,
    users_email,
    login_events,
    admin_audit_log,
    ingredient_submissions,
    ingredient_catalog_approval_status,
    coach_clients,
    coach_client_app_config,
    coach_challenges,
    coach_resources,
    body_measurements_log,
  ] = await Promise.all([
    columnExists("users", "role"),
    columnExists("users", "status"),
    columnExists("users", "deleted_at"),
    columnExists("users", "must_reset_password"),
    columnExists("users", "last_login_at"),
    columnExists("users", "email"),
    tableExists("login_events"),
    tableExists("admin_audit_log"),
    tableExists("ingredient_submissions"),
    columnExists("ingredient_catalog", "approval_status"),
    tableExists("coach_clients"),
    coachClientAppConfigTableExists(),
    coachChallengesTableExists(),
    coachResourcesTableExists(),
    bodyMeasurementsTableExists(),
  ]);
  return {
    users_role,
    users_status,
    users_deleted_at,
    users_must_reset_password,
    users_last_login_at,
    users_email,
    login_events,
    admin_audit_log,
    ingredient_submissions,
    ingredient_catalog_approval_status,
    coach_clients,
    coach_client_app_config,
    coach_challenges,
    coach_resources,
    body_measurements_log,
  };
}

export function schemaMigrationHint(schema: Record<string, boolean>): string | null {
  const needs009 =
    !schema.users_role ||
    !schema.users_status ||
    !schema.users_deleted_at ||
    !schema.users_last_login_at ||
    !schema.login_events ||
    !schema.admin_audit_log;
  const needs010 = !schema.users_must_reset_password;
  const needs011 = !schema.ingredient_submissions;
  const needs012 = !schema.ingredient_catalog_approval_status;
  const needs015 = !schema.coach_clients;
  const needs023 = !schema.coach_client_app_config;
  const needs036 =
    !schema.coach_challenges || !schema.coach_resources || !schema.body_measurements_log;
  if (needs036) {
    return "Run: cd server && npm run db:migrate (036_client_module_features.sql)";
  }
  if (needs023) {
    return "Run: cd server && npm run db:migrate (023_coach_client_app_config.sql)";
  }
  if (needs015) {
    return "Run: cd server && npm run db:migrate (015_coach_clients.sql)";
  }
  if (needs011 || needs012) {
    return "Run: cd server && npm run db:migrate (011_ingredient_submissions.sql, 012_catalog_approval_status.sql)";
  }
  if (needs009 && needs010) {
    return "Run: cd server && npm run db:migrate";
  }
  if (needs009 && needs010) return "Run: cd server && npm run db:migrate (009_admin.sql, 010_user_password_coach_role.sql)";
  if (needs009) return "Run: cd server && npm run db:migrate (009_admin.sql)";
  if (needs010) return "Run: cd server && npm run db:migrate (010_user_password_coach_role.sql)";
  return null;
}

export function exerciseSchemaMigrationHint(
  hasApproval: boolean,
  hasSubmissions: boolean
): string | null {
  if (!hasApproval || !hasSubmissions) {
    return "Run: cd server && npm run db:migrate (013_exercise_catalog_shared.sql)";
  }
  return null;
}

export async function usersHasLastLoginAt(): Promise<boolean> {
  return columnExists("users", "last_login_at");
}

export async function usersHasLastActiveAt(): Promise<boolean> {
  return columnExists("users", "last_active_at");
}

export async function usersHasEmail(): Promise<boolean> {
  return columnExists("users", "email");
}

export async function usersHasAvatarDataUrl(): Promise<boolean> {
  return columnExists("users", "avatar_data_url");
}

export async function coachMessagesTableExists(): Promise<boolean> {
  return tableExists("coach_messages");
}

export async function userNotificationsTableExists(): Promise<boolean> {
  return tableExists("user_notifications");
}

export async function webPushSubscriptionsTableExists(): Promise<boolean> {
  return tableExists("web_push_subscriptions");
}

export async function usersHasCoachCode(): Promise<boolean> {
  return columnExists("users", "coach_code");
}

export async function coachSubscriptionsTableExists(): Promise<boolean> {
  return tableExists("coach_subscriptions");
}

export async function coachSubscriptionsHasStripeColumns(): Promise<boolean> {
  const [customer, subscription] = await Promise.all([
    columnExists("coach_subscriptions", "stripe_customer_id"),
    columnExists("coach_subscriptions", "stripe_subscription_id"),
  ]);
  return customer && subscription;
}

export async function coachSubscriptionsHasRenewsAtColumn(): Promise<boolean> {
  return columnExists("coach_subscriptions", "subscription_renews_at");
}

export async function coachSubscriptionsHasCancelAtPeriodEndColumn(): Promise<boolean> {
  return columnExists("coach_subscriptions", "cancel_at_period_end");
}

export async function passwordResetTokensTableExists(): Promise<boolean> {
  return tableExists("password_reset_tokens");
}

export async function loginEventsTableExists(): Promise<boolean> {
  return tableExists("login_events");
}

export async function loginEventsHasFailureReasonColumn(): Promise<boolean> {
  return columnExists("login_events", "failure_reason");
}

export async function refreshTokensTableExists(): Promise<boolean> {
  return tableExists("refresh_tokens");
}

export async function coachClientAppConfigTableExists(): Promise<boolean> {
  return tableExists("coach_client_app_config");
}

export async function coachEmailSettingsTableExists(): Promise<boolean> {
  return tableExists("coach_email_settings");
}

export async function coachPortalsTableExists(): Promise<boolean> {
  return tableExists("coach_portals");
}

export async function coachClientsTableExists(): Promise<boolean> {
  return tableExists("coach_clients");
}

export async function coachClientLinkRequestsTableExists(): Promise<boolean> {
  return tableExists("coach_client_link_requests");
}

export async function coachChallengesTableExists(): Promise<boolean> {
  return tableExists("coach_challenges");
}

export async function coachResourcesTableExists(): Promise<boolean> {
  return tableExists("coach_resources");
}

export async function bodyMeasurementsTableExists(): Promise<boolean> {
  return tableExists("body_measurements_log");
}

export async function pedBloodworkTableExists(): Promise<boolean> {
  return tableExists("ped_bloodwork_log");
}

export async function pedBloodworkHasEntryIds(): Promise<boolean> {
  return columnExists("ped_bloodwork_log", "id");
}

export async function exerciseCatalogHasApprovalColumns(): Promise<boolean> {
  const [approval, submittedBy] = await Promise.all([
    columnExists("exercise_catalog", "approval_status"),
    columnExists("exercise_catalog", "submitted_by_user_id"),
  ]);
  return approval && submittedBy;
}

export async function ingredientCatalogHasApprovalColumns(): Promise<boolean> {
  const [approval, submittedBy] = await Promise.all([
    columnExists("ingredient_catalog", "approval_status"),
    columnExists("ingredient_catalog", "submitted_by_user_id"),
  ]);
  return approval && submittedBy;
}

export async function ingredientSubmissionsTableExists(): Promise<boolean> {
  return tableExists("ingredient_submissions");
}

export async function weeklyCheckInHasCoachReviewedColumn(): Promise<boolean> {
  return columnExists("weekly_check_in", "coach_reviewed_at");
}

export async function exerciseSubmissionsTableExists(): Promise<boolean> {
  return tableExists("exercise_submissions");
}

export async function coachingRoadmapTableExists(): Promise<boolean> {
  return tableExists("coaching_roadmap");
}

export async function mealTemplatesTableExists(): Promise<boolean> {
  return tableExists("meal_templates");
}

export async function nutritionDayTemplatesTableExists(): Promise<boolean> {
  return tableExists("nutrition_day_templates");
}

/** Clears cached schema checks (for tests). */
export function clearDbSchemaCache(): void {
  cache.clear();
}

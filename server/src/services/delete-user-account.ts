import { getPool } from "../db.js";

/** Permanently remove a user and all user-scoped data. */
export async function hardDeleteUserAccount(userId: string): Promise<void> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    await client.query("DELETE FROM workout_sessions WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM workout_programs WHERE user_id = $1", [userId]);
    await client.query(
      `DELETE FROM exercise_catalog
       WHERE submitted_by_user_id = $1 AND approval_status <> 'approved'`,
      [userId]
    );
    await client.query("DELETE FROM exercise_submissions WHERE submitted_by_user_id = $1", [userId]);
    await client.query("DELETE FROM exercise_catalog WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM workout_preferences WHERE user_id = $1", [userId]);

    await client.query("DELETE FROM daily_log WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM daily_nutrition_log WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM body_measurements_log WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM ped_bloodwork_log WHERE user_id = $1", [userId]);
    await client.query(
      "DELETE FROM coach_challenge_enrollments WHERE client_id = $1",
      [userId]
    );
    await client.query("DELETE FROM training_day_meals WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM rest_day_meals WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM meal_templates WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM nutrition_day_templates WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM supplements WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM check_in_form WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM weekly_check_in WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM cardio_targets WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM app_theme WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM coaching_roadmap WHERE user_id = $1", [userId]);
    await client.query(
      "DELETE FROM coach_clients WHERE client_id = $1 OR coach_id = $1",
      [userId]
    );

    await client.query("UPDATE login_events SET user_id = NULL WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM users WHERE id = $1", [userId]);

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

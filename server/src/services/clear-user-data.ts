import { getPool, query } from "../db.js";
import { mondayOnOrBefore } from "../lib/dates.js";
import { clearMealTemplates } from "./meal-templates.js";
import { mealsHaveContent } from "../lib/meal-plan-content.js";
import { stripRoadmapMealSnapshots } from "./roadmap-snapshots.js";
export interface ClearUserDataOptions {
  dailyCheckIns?: boolean;
  nutritionPlans?: boolean;
  workoutPlans?: boolean;
}

export interface ClearUserDataResult {
  cleared: {
    dailyCheckIns: boolean;
    nutritionPlans: boolean;
    workoutPlans: boolean;
  };
}

function defaultRoadmapJson() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    startDate: mondayOnOrBefore(today),
    weekCount: 52,
    weeks: {},
  };
}

function defaultTrainingMealsJson() {
  return Array.from({ length: 5 }, (_, idx) => ({
    name: `Meal ${idx + 1}`,
    rows: [],
  }));
}

export async function clearUserData(
  userId: string,
  options: ClearUserDataOptions
): Promise<ClearUserDataResult> {
  const dailyCheckIns = options.dailyCheckIns === true;
  const nutritionPlans = options.nutritionPlans === true;
  const workoutPlans = options.workoutPlans === true;

  if (!dailyCheckIns && !nutritionPlans && !workoutPlans) {
    throw new Error("Select at least one category to clear.");
  }

  const client = await getPool().connect();
  const cleared = {
    dailyCheckIns: false,
    nutritionPlans: false,
    workoutPlans: false,
  };

  try {
    await client.query("BEGIN");

    if (dailyCheckIns) {
      await client.query("DELETE FROM daily_log WHERE user_id = $1", [userId]);
      await client.query(
        `INSERT INTO coaching_roadmap (user_id, roadmap_json, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           roadmap_json = EXCLUDED.roadmap_json,
           updated_at = NOW()`,
        [userId, JSON.stringify(defaultRoadmapJson())]
      );
      cleared.dailyCheckIns = true;
    }

    if (nutritionPlans) {
      const emptyMeals = JSON.stringify(defaultTrainingMealsJson());
      await client.query(
        `INSERT INTO training_day_meals (user_id, meals_json, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           meals_json = EXCLUDED.meals_json,
           updated_at = NOW()`,
        [userId, emptyMeals]
      );
      await client.query(
        `INSERT INTO rest_day_meals (user_id, meals_json, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           meals_json = EXCLUDED.meals_json,
           updated_at = NOW()`,
        [userId, emptyMeals]
      );
      await client.query(
        `INSERT INTO supplements (user_id, supplements_json, updated_at)
         VALUES ($1, '[]'::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           supplements_json = EXCLUDED.supplements_json,
           updated_at = NOW()`,
        [userId]
      );
      await stripRoadmapMealSnapshots(userId, client);
      await clearMealTemplates(userId);
      await client.query("DELETE FROM daily_nutrition_log WHERE user_id = $1", [userId]);
      cleared.nutritionPlans = true;
    }

    if (workoutPlans) {
      await client.query("DELETE FROM workout_sessions WHERE user_id = $1", [userId]);
      await client.query("DELETE FROM workout_programs WHERE user_id = $1", [userId]);
      await client.query(
        `UPDATE workout_preferences
         SET active_program_id = NULL, updated_at = NOW()
         WHERE user_id = $1`,
        [userId]
      );
      cleared.workoutPlans = true;
    }

    await client.query("COMMIT");
    return { cleared };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/** Count rows that would be affected (for UI hints). */
export async function clearUserDataPreview(userId: string): Promise<{
  dailyCheckInCount: number;
  hasNutritionPlan: boolean;
  hasSupplements: boolean;
  workoutProgramCount: number;
  workoutSessionCount: number;
}> {
  const [logRes, trainingMealsRes, restMealsRes, suppRes, progRes, sessRes] = await Promise.all([
    query<{ c: string }>(
      "SELECT COUNT(*)::text AS c FROM daily_log WHERE user_id = $1",
      [userId]
    ),
    query<{ meals_json: unknown }>(
      "SELECT meals_json FROM training_day_meals WHERE user_id = $1 LIMIT 1",
      [userId]
    ),
    query<{ meals_json: unknown }>(
      "SELECT meals_json FROM rest_day_meals WHERE user_id = $1 LIMIT 1",
      [userId]
    ),
    query<{ supplements_json: unknown }>(
      "SELECT supplements_json FROM supplements WHERE user_id = $1 LIMIT 1",
      [userId]
    ),
    query<{ c: string }>(
      "SELECT COUNT(*)::text AS c FROM workout_programs WHERE user_id = $1",
      [userId]
    ),
    query<{ c: string }>(
      "SELECT COUNT(*)::text AS c FROM workout_sessions WHERE user_id = $1",
      [userId]
    ),
  ]);

  const hasNutritionPlan =
    mealsHaveContent(trainingMealsRes.rows[0]?.meals_json) ||
    mealsHaveContent(restMealsRes.rows[0]?.meals_json);

  const supp = suppRes.rows[0]?.supplements_json;
  const hasSupplements = Array.isArray(supp) && supp.length > 0;

  return {
    dailyCheckInCount: Number(logRes.rows[0]?.c) || 0,
    hasNutritionPlan,
    hasSupplements,
    workoutProgramCount: Number(progRes.rows[0]?.c) || 0,
    workoutSessionCount: Number(sessRes.rows[0]?.c) || 0,
  };
}

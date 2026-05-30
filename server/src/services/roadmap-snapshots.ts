import type { PoolClient } from "pg";

import { query } from "../db.js";

import { mealsHaveContent } from "../lib/meal-plan-content.js";



export { mealsHaveContent as trainingMealsHaveContent };



export function stripMealSnapshotsFromRoadmapJson(

  raw: unknown

): { roadmap: Record<string, unknown>; changed: boolean } | null {

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;



  const roadmap = { ...(raw as Record<string, unknown>) };

  const weeks = roadmap.weeks;

  if (!weeks || typeof weeks !== "object" || Array.isArray(weeks)) {

    return { roadmap, changed: false };

  }



  const nextWeeks: Record<string, Record<string, unknown>> = {};

  let changed = false;



  for (const [weekStart, week] of Object.entries(weeks as Record<string, unknown>)) {

    if (!week || typeof week !== "object" || Array.isArray(week)) {

      nextWeeks[weekStart] = week as Record<string, unknown>;

      continue;

    }

    const entry = { ...(week as Record<string, unknown>) };

    if (entry.mealSnapshot != null) {

      delete entry.mealSnapshot;

      changed = true;

    }

    nextWeeks[weekStart] = entry;

  }



  if (!changed) return { roadmap, changed: false };

  return { roadmap: { ...roadmap, weeks: nextWeeks }, changed: true };

}



async function persistRoadmap(

  userId: string,

  roadmap: Record<string, unknown>,

  client?: PoolClient

): Promise<void> {

  const sql = `INSERT INTO coaching_roadmap (user_id, roadmap_json, updated_at)

     VALUES ($1, $2::jsonb, NOW())

     ON CONFLICT (user_id) DO UPDATE SET

       roadmap_json = EXCLUDED.roadmap_json,

       updated_at = NOW()`;

  const params = [userId, JSON.stringify(roadmap)];

  if (client) {

    await client.query(sql, params);

  } else {

    await query(sql, params);

  }

}



/** Remove meal macro snapshots from all roadmap weeks and save. */

export async function stripRoadmapMealSnapshots(

  userId: string,

  client?: PoolClient

): Promise<boolean> {

  const res = client

    ? await client.query<{ roadmap_json: unknown }>(

        "SELECT roadmap_json FROM coaching_roadmap WHERE user_id = $1 LIMIT 1",

        [userId]

      )

    : await query<{ roadmap_json: unknown }>(

        "SELECT roadmap_json FROM coaching_roadmap WHERE user_id = $1 LIMIT 1",

        [userId]

      );

  const raw = res.rows[0]?.roadmap_json;

  const stripped = stripMealSnapshotsFromRoadmapJson(raw);

  if (!stripped?.changed) return false;



  await persistRoadmap(userId, stripped.roadmap, client);

  return true;

}



async function loadMealsJson(

  table: "training_day_meals" | "rest_day_meals",

  userId: string

): Promise<unknown> {

  const res = await query<{ meals_json: unknown }>(

    `SELECT meals_json FROM ${table} WHERE user_id = $1 LIMIT 1`,

    [userId]

  );

  return res.rows[0]?.meals_json;

}



/** If the user has no training or rest meal plan, drop stale meal snapshots from the roadmap. */

export async function reconcileRoadmapMealSnapshots(

  userId: string,

  roadmapJson: unknown

): Promise<Record<string, unknown>> {

  const [trainingMeals, restMeals] = await Promise.all([

    loadMealsJson("training_day_meals", userId),

    loadMealsJson("rest_day_meals", userId),

  ]);



  if (mealsHaveContent(trainingMeals) || mealsHaveContent(restMeals)) {

    return roadmapJson as Record<string, unknown>;

  }



  const stripped = stripMealSnapshotsFromRoadmapJson(roadmapJson);

  if (!stripped?.changed) {

    return roadmapJson as Record<string, unknown>;

  }



  await persistRoadmap(userId, stripped.roadmap);

  return stripped.roadmap;

}


import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { jsonError, parseJsonBody } from "../lib/http.js";
import {
  clearUserData,
  clearUserDataPreview,
  type ClearUserDataOptions,
} from "../services/clear-user-data.js";

export const clearDataRoutes = new Hono();

clearDataRoutes.get("/preview", async (c) => {
  try {
    const userId = getAuthUserId(c);
    const preview = await clearUserDataPreview(userId);
    return c.json({ preview });
  } catch (err) {
    return c.json({ error: "Could not load data summary.", detail: dbErrorMessage(err) }, 500);
  }
});

clearDataRoutes.post("/", async (c) => {
  try {
    const body = await parseJsonBody(c);
    const options: ClearUserDataOptions = {
      dailyCheckIns: body.dailyCheckIns === true,
      nutritionPlans: body.nutritionPlans === true,
      workoutPlans: body.workoutPlans === true,
    };

    if (!options.dailyCheckIns && !options.nutritionPlans && !options.workoutPlans) {
      return c.json({ error: "Select at least one category to clear." }, 400);
    }

    const confirm = body.confirm === true || body.confirm === "true";
    if (!confirm) {
      jsonError(400, 'Set confirm to true to permanently delete selected data.');
    }

    const userId = getAuthUserId(c);
    const result = await clearUserData(userId, options);
    return c.json(result);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") {
      throw err;
    }
    if (err instanceof Error && err.message.includes("Select at least one")) {
      return c.json({ error: err.message }, 400);
    }
    return c.json({ error: "Could not clear data.", detail: dbErrorMessage(err) }, 500);
  }
});

clearDataRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

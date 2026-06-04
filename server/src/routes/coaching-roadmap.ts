import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { parseJsonBody } from "../lib/http.js";
import {
  getRoadmapForUser,
  saveRoadmapForUser,
} from "../services/coaching-roadmap-crud.js";
import { requireMemberPlanEdit } from "../lib/member-plan-edit.js";

export const coachingRoadmapRoutes = new Hono();

coachingRoadmapRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const payload = await getRoadmapForUser(userId);
    return c.json(payload);
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachingRoadmapRoutes.post("/", async (c) => {
  try {
    const userId = await requireMemberPlanEdit(c);
    const body = await parseJsonBody(c);
    const payload = await saveRoadmapForUser(userId, body);
    return c.json(payload);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachingRoadmapRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

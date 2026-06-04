import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthRole, getAuthUserId } from "../middleware/auth.js";
import { getDevDateHeader, jsonError, parseJsonBody } from "../lib/http.js";
import { requireMemberPlanEdit } from "../lib/member-plan-edit.js";
import {
  deleteProgram,
  getProgramsPayload,
  postProgramForUser,
} from "../services/workout-program-crud.js";

export const workoutProgramsRoutes = new Hono();

workoutProgramsRoutes.get("/", async (c) => {
  try {
    const userId = getAuthUserId(c);
    const id = Math.trunc(Number(c.req.query("id") || 0));
    const dayId = Math.trunc(Number(c.req.query("dayId") || 0));
    const payload = await getProgramsPayload(userId, {
      programId: id > 0 ? id : undefined,
      dayId: dayId > 0 ? dayId : undefined,
    });
    return c.json(payload);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutProgramsRoutes.post("/", async (c) => {
  try {
    const userId = await requireMemberPlanEdit(c);
    const body = await parseJsonBody(c);
    const payload = await postProgramForUser(userId, body, {
      // Match coach portal: validate against this member's catalog access, not coach/admin bypass.
      bypassCatalogChecks: false,
      devDateHeader: getDevDateHeader(c),
    });
    return c.json(payload);
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutProgramsRoutes.delete("/", async (c) => {
  try {
    const userId = await requireMemberPlanEdit(c);
    const id = Math.trunc(Number(c.req.query("id") || 0));
    if (id <= 0) jsonError(400, "Program id is required.");
    await deleteProgram(userId, id);
    return c.json({ ok: true, id });
  } catch (err) {
    if (err instanceof Error && err.name === "HTTPException") throw err;
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

workoutProgramsRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

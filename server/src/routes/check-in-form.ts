import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { requireMemberCheckInFormEdit } from "../lib/member-check-in-form-edit.js";
import { parseJsonBody, rethrowHttpException } from "../lib/http.js";
import { getCheckInForm, saveCheckInForm } from "../services/check-in-form.js";

export const checkInFormRoutes = new Hono();

checkInFormRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    return c.json(await getCheckInForm(userId));
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

checkInFormRoutes.post("/", async (c) => {
  try {
    const userId = await requireMemberCheckInFormEdit(c);
    const body = await parseJsonBody(c);
    return c.json(await saveCheckInForm(userId, body));
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

checkInFormRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import { authMiddleware, getAuthUserId } from "../middleware/auth.js";
import { fetchMemberCoachingStatus } from "../services/coaching-access.js";
import {
  listClientThreadMessages,
  markCoachThreadRead,
  sendCoachThreadMessage,
} from "../services/coach-messages.js";

export const messagesRoutes = new Hono();

messagesRoutes.use("*", authMiddleware);

messagesRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const data = await listClientThreadMessages(userId);
    await markCoachThreadRead({
      coachId: data.coachId,
      clientId: userId,
      readerId: userId,
      isAdmin: false,
    });
    return c.json(data);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

messagesRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const coaching = await fetchMemberCoachingStatus(userId);
    if (!coaching.isCoached || !coaching.coachId) {
      jsonError(403, "Link to a coach to use messaging.");
    }
    const body = await parseJsonBody(c);
    const message = await sendCoachThreadMessage({
      coachId: coaching.coachId,
      clientId: userId,
      senderId: userId,
      body: String(body.body ?? ""),
      isAdmin: false,
    });
    return c.json({ message }, 201);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

messagesRoutes.patch("/read", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const coaching = await fetchMemberCoachingStatus(userId);
    if (!coaching.isCoached || !coaching.coachId) {
      jsonError(403, "Link to a coach to use messaging.");
    }
    const result = await markCoachThreadRead({
      coachId: coaching.coachId,
      clientId: userId,
      readerId: userId,
      isAdmin: false,
    });
    return c.json(result);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

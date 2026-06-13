import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import {
  coachPortalAuthMiddleware,
  getCoachRole,
  getCoachUserId,
} from "../../middleware/coach-auth.js";
import {
  formatRelativeTime,
  listCoachConversations,
  listThreadMessages,
  markCoachThreadRead,
  sendCoachThreadMessage,
} from "../../services/coach-messages.js";

export const coachMessagesRoutes = new Hono();

coachMessagesRoutes.use("*", coachPortalAuthMiddleware);

coachMessagesRoutes.get("/conversations", async (c) => {
  const coachId = getCoachUserId(c);
  const isAdmin = getCoachRole(c) === "admin";
  try {
    const conversations = await listCoachConversations(coachId, isAdmin);
    return c.json({
      conversations: conversations.map((row) => ({
        ...row,
        timeLabel: formatRelativeTime(row.lastMessageAt),
      })),
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachMessagesRoutes.get("/:clientId", async (c) => {
  const coachId = getCoachUserId(c);
  const clientId = c.req.param("clientId");
  const isAdmin = getCoachRole(c) === "admin";
  try {
    const data = await listThreadMessages(coachId, clientId, coachId, isAdmin);
    await markCoachThreadRead({
      coachId,
      clientId,
      readerId: coachId,
      isAdmin,
    });
    return c.json(data);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachMessagesRoutes.post("/:clientId", async (c) => {
  const coachId = getCoachUserId(c);
  const clientId = c.req.param("clientId");
  const isAdmin = getCoachRole(c) === "admin";
  try {
    const body = await parseJsonBody(c);
    const message = await sendCoachThreadMessage({
      coachId,
      clientId,
      senderId: coachId,
      body: String(body.body ?? ""),
      isAdmin,
    });
    return c.json({ message }, 201);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachMessagesRoutes.patch("/:clientId/read", async (c) => {
  const coachId = getCoachUserId(c);
  const clientId = c.req.param("clientId");
  const isAdmin = getCoachRole(c) === "admin";
  try {
    const result = await markCoachThreadRead({
      coachId,
      clientId,
      readerId: coachId,
      isAdmin,
    });
    return c.json(result);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

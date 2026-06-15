import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { coachPortalRootDomain } from "../../lib/coach-portal-host.js";
import { parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { coachPortalAuthMiddleware, getCoachRole, getCoachUserId } from "../../middleware/coach-auth.js";
import {
  checkCoachPortalAvailability,
  deleteCoachPortal,
  getCoachPortal,
  saveCoachPortal,
} from "../../services/coach-portals.js";

export const coachPortalRoutes = new Hono();

coachPortalRoutes.use("*", coachPortalAuthMiddleware);

coachPortalRoutes.get("/", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    const portal = await getCoachPortal(coachId);
    return c.json({
      portal,
      rootDomain: coachPortalRootDomain(),
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachPortalRoutes.get("/check", async (c) => {
  const coachId = getCoachUserId(c);
  const slug = c.req.query("slug") ?? "";
  try {
    const result = await checkCoachPortalAvailability(slug, coachId);
    return c.json(result);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachPortalRoutes.put("/", async (c) => {
  const coachId = getCoachUserId(c);
  if (getCoachRole(c) === "admin") {
    return c.json(
      {
        error:
          "Open a coach’s dashboard from the admin site to manage that coach’s portal.",
      },
      403
    );
  }
  try {
    const body = await parseJsonBody(c);
    const subdomain = String(body.subdomain ?? "").trim();
    if (!subdomain) {
      return c.json({ error: "Subdomain is required." }, 400);
    }
    const portal = await saveCoachPortal(coachId, subdomain);
    return c.json({ portal, rootDomain: coachPortalRootDomain() });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

coachPortalRoutes.delete("/", async (c) => {
  const coachId = getCoachUserId(c);
  try {
    await deleteCoachPortal(coachId);
    return c.json({ ok: true });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

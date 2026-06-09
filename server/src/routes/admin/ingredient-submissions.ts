import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody } from "../../lib/http.js";
import { getAdminId } from "../../middleware/admin-auth.js";
import { recordAdminAudit } from "../../services/admin-audit.js";
import { ensureIngredientFoodSchema } from "../../lib/ensure-catalog-approval-schema.js";
import {
  approveSubmission,
  isUniqueViolation,
  listSubmissionsForAdmin,
  rejectSubmission,
} from "../../services/ingredient-submissions.js";

export const adminIngredientSubmissionsRoutes = new Hono();

adminIngredientSubmissionsRoutes.use("*", async (_c, next) => {
  await ensureIngredientFoodSchema();
  await next();
});

adminIngredientSubmissionsRoutes.get("/", async (c) => {
  try {
    const status = String(c.req.query("status") || "pending").trim();
    const submissions = await listSubmissionsForAdmin(status);
    return c.json({ submissions });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminIngredientSubmissionsRoutes.post("/:id/approve", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = Math.trunc(Number(c.req.param("id")));
    if (id <= 0) return c.json({ error: "Invalid submission id." }, 400);
    const result = await approveSubmission(id, adminId);
    await recordAdminAudit(adminId, "food.submission.approve", {
      targetType: "ingredient_submission",
      targetId: String(id),
      metadata: {
        name: result.submission.name,
        catalogId: result.ingredient.id,
      },
    });
    return c.json(result);
  } catch (err) {
    if (isUniqueViolation(err)) {
      return c.json({ error: "That food name already exists in the database." }, 409);
    }
    return c.json(
      { error: err instanceof Error ? err.message : "Could not approve submission." },
      400
    );
  }
});

adminIngredientSubmissionsRoutes.post("/:id/reject", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = Math.trunc(Number(c.req.param("id")));
    if (id <= 0) return c.json({ error: "Invalid submission id." }, 400);
    let reason: string | undefined;
    try {
      const body = await parseJsonBody(c);
      reason = body.reason != null ? String(body.reason) : undefined;
    } catch {
      reason = undefined;
    }
    const submission = await rejectSubmission(id, adminId, reason);
    await recordAdminAudit(adminId, "food.submission.reject", {
      targetType: "ingredient_submission",
      targetId: String(id),
      metadata: { name: submission.name, reason: reason ?? null },
    });
    return c.json({ submission });
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : "Could not reject submission." },
      400
    );
  }
});

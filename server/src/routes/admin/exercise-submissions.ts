import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { parseJsonBody } from "../../lib/http.js";
import { getAdminId } from "../../middleware/admin-auth.js";
import { recordAdminAudit } from "../../services/admin-audit.js";
import {
  approveExerciseSubmission,
  isUniqueViolation,
  listExerciseSubmissionsForAdmin,
  rejectExerciseSubmission,
} from "../../services/exercise-submissions.js";

export const adminExerciseSubmissionsRoutes = new Hono();

adminExerciseSubmissionsRoutes.get("/", async (c) => {
  try {
    const status = String(c.req.query("status") || "pending").trim();
    const submissions = await listExerciseSubmissionsForAdmin(status);
    return c.json({ submissions });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminExerciseSubmissionsRoutes.post("/:id/approve", async (c) => {
  const adminId = getAdminId(c);
  try {
    const id = Math.trunc(Number(c.req.param("id")));
    if (id <= 0) return c.json({ error: "Invalid submission id." }, 400);
    const result = await approveExerciseSubmission(id, adminId);
    await recordAdminAudit(adminId, "exercise.submission.approve", {
      targetType: "exercise_submission",
      targetId: String(id),
      metadata: {
        name: result.submission.name,
        catalogId: result.exercise.id,
      },
    });
    return c.json(result);
  } catch (err) {
    if (isUniqueViolation(err)) {
      return c.json({ error: "That exercise name already exists in the database." }, 409);
    }
    return c.json(
      { error: err instanceof Error ? err.message : "Could not approve submission." },
      400
    );
  }
});

adminExerciseSubmissionsRoutes.post("/:id/reject", async (c) => {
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
    const submission = await rejectExerciseSubmission(id, adminId, reason);
    await recordAdminAudit(adminId, "exercise.submission.reject", {
      targetType: "exercise_submission",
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

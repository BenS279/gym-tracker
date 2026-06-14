import { Hono } from "hono";
import { routeErrorMessage } from "../../config.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import { getAdminId } from "../../middleware/admin-auth.js";
import { recordAdminAudit } from "../../services/admin-audit.js";
import {
  collectLoadTestMetrics,
  getLoadTestStatus,
  isLoadTestEnabled,
  setLoadTestClients,
  setLoadTestMaxClientsLimit,
  startLoadTest,
  stopLoadTest,
} from "../../services/admin-load-test.js";

export const adminLoadTestRoutes = new Hono();

function requireEnabled(c: { json: (body: unknown, status?: number) => Response }) {
  if (!isLoadTestEnabled()) {
    return c.json(
      {
        error:
          "Load testing is disabled on this server. Set LOAD_TEST_ENABLED=true in the server environment (never enable in production).",
        enabled: false,
      },
      403
    );
  }
  return null;
}

adminLoadTestRoutes.get("/metrics", async (c) => {
  try {
    const blocked = requireEnabled(c);
    if (blocked) return blocked;

    const payload = await collectLoadTestMetrics();
    return c.json(payload);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

adminLoadTestRoutes.get("/status", async (c) => {
  const blocked = requireEnabled(c);
  if (blocked) return blocked;
  return c.json(getLoadTestStatus());
});

adminLoadTestRoutes.post("/start", async (c) => {
  try {
    const blocked = requireEnabled(c);
    if (blocked) return blocked;

    const body = await parseJsonBody(c);
    const clients = Number(body.clients);
    if (!Number.isFinite(clients) || clients < 1) {
      jsonError(400, "clients must be a positive number.");
    }

    const status = startLoadTest(clients);
    await recordAdminAudit(getAdminId(c), "load_test.start", {
      metadata: { clients: status.targetClients },
    });
    return c.json(status);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

adminLoadTestRoutes.post("/stop", async (c) => {
  try {
    const blocked = requireEnabled(c);
    if (blocked) return blocked;

    const status = stopLoadTest();
    await recordAdminAudit(getAdminId(c), "load_test.stop");
    return c.json(status);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

adminLoadTestRoutes.patch("/clients", async (c) => {
  try {
    const blocked = requireEnabled(c);
    if (blocked) return blocked;

    const body = await parseJsonBody(c);
    const clients = Number(body.clients);
    if (!Number.isFinite(clients) || clients < 1) {
      jsonError(400, "clients must be a positive number.");
    }

    const status = setLoadTestClients(clients);
    await recordAdminAudit(getAdminId(c), "load_test.clients", {
      metadata: { clients: status.targetClients },
    });
    return c.json(status);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

adminLoadTestRoutes.patch("/max-clients", async (c) => {
  try {
    const blocked = requireEnabled(c);
    if (blocked) return blocked;

    const body = await parseJsonBody(c);
    const maxClients = Number(body.maxClients);
    if (!Number.isFinite(maxClients) || maxClients < 1) {
      jsonError(400, "maxClients must be a positive number.");
    }

    const status = setLoadTestMaxClientsLimit(maxClients);
    await recordAdminAudit(getAdminId(c), "load_test.max_clients", {
      metadata: { maxClients: status.maxClients },
    });
    return c.json(status);
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: routeErrorMessage(err) }, 500);
  }
});

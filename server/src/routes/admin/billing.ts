import { Hono } from "hono";
import { dbErrorMessage } from "../../config.js";
import { query } from "../../db.js";
import { getAppPublicUrl } from "../../lib/app-url.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../../lib/http.js";
import {
  getStripeConfig,
  isBillingOperational,
  isCheckoutEnabled,
  isGlobalCoachBillingEnabled,
  isStripeConfigured,
  refreshBillingSettingsCache,
  stripeConfigDescription,
} from "../../lib/stripe-config.js";
import { getAdminId } from "../../middleware/admin-auth.js";
import { recordAdminAudit } from "../../services/admin-audit.js";
import {
  getBillingSettings,
  updateBillingSettings,
} from "../../services/app-settings.js";
import { coachSubscriptionsTableExists, usersHasAdminProfileColumns } from "../../lib/db-schema.js";

export const adminBillingRoutes = new Hono();

adminBillingRoutes.get("/settings", async (c) => {
  try {
    const settings = await getBillingSettings();
    const stripe = getStripeConfig();
    return c.json({
      settings,
      stripe: {
        configured: isStripeConfigured(stripe),
        description: stripeConfigDescription(stripe),
        hasSecretKey: Boolean(stripe.secretKey),
        hasWebhookSecret: Boolean(stripe.webhookSecret),
        hasPriceId: Boolean(stripe.priceId),
        webhookUrl: `${getAppPublicUrl()}/api/webhooks/stripe`,
      },
      effective: {
        globalBillingEnabled: isGlobalCoachBillingEnabled(),
        checkoutEnabled: isCheckoutEnabled(),
        billingOperational: isBillingOperational(stripe),
        envKillSwitch: process.env.COACH_BILLING_ENABLED === "false",
      },
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminBillingRoutes.patch("/settings", async (c) => {
  const adminId = getAdminId(c);
  try {
    const body = await parseJsonBody(c);
    const input: {
      globalEnabled?: boolean;
      checkoutEnabled?: boolean;
      defaultTrialDays?: number;
    } = {};

    if (body.globalEnabled !== undefined) {
      input.globalEnabled = body.globalEnabled === true;
    }
    if (body.checkoutEnabled !== undefined) {
      input.checkoutEnabled = body.checkoutEnabled === true;
    }
    if (body.defaultTrialDays !== undefined) {
      const days = Number(body.defaultTrialDays);
      if (!Number.isFinite(days) || days < 0 || days > 365) {
        jsonError(400, "defaultTrialDays must be between 0 and 365.");
      }
      input.defaultTrialDays = Math.round(days);
    }

    const settings = await updateBillingSettings(input);
    await refreshBillingSettingsCache();

    await recordAdminAudit(adminId, "billing.settings", {
      targetType: "billing",
      metadata: input,
    });

    return c.json({
      settings,
      effective: {
        globalBillingEnabled: isGlobalCoachBillingEnabled(),
        checkoutEnabled: isCheckoutEnabled(),
        billingOperational: isBillingOperational(),
      },
    });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

adminBillingRoutes.get("/overview", async (c) => {
  try {
    if (!(await coachSubscriptionsTableExists())) {
      return c.json({
        coaches: { total: 0, byStatus: {} as Record<string, number> },
        stripeLinked: { customers: 0, subscriptions: 0 },
      });
    }

    const hasDeleted = await usersHasAdminProfileColumns();
    const deletedClause = hasDeleted ? "AND u.deleted_at IS NULL" : "";

    const [coachCount, statusRows, stripeRows] = await Promise.all([
      query<{ c: string }>(
        `SELECT COUNT(*)::text AS c FROM users WHERE role = 'coach'${hasDeleted ? " AND deleted_at IS NULL" : ""}`
      ),
      query<{ status: string; c: string }>(
        `SELECT cs.status, COUNT(*)::text AS c
         FROM coach_subscriptions cs
         JOIN users u ON u.id = cs.coach_id
         WHERE TRUE ${deletedClause}
         GROUP BY cs.status`
      ),
      query<{ customers: string; subscriptions: string }>(
        `SELECT
           COUNT(*) FILTER (WHERE stripe_customer_id IS NOT NULL)::text AS customers,
           COUNT(*) FILTER (WHERE stripe_subscription_id IS NOT NULL)::text AS subscriptions
         FROM coach_subscriptions`
      ),
    ]);

    const byStatus: Record<string, number> = {};
    for (const row of statusRows.rows) {
      byStatus[row.status] = Number(row.c) || 0;
    }

    return c.json({
      coaches: {
        total: Number(coachCount.rows[0]?.c) || 0,
        byStatus,
      },
      stripeLinked: {
        customers: Number(stripeRows.rows[0]?.customers) || 0,
        subscriptions: Number(stripeRows.rows[0]?.subscriptions) || 0,
      },
    });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

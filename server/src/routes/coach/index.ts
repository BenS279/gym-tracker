import { Hono } from "hono";
import { coachClientsRoutes } from "./clients.js";
import { coachDashboardRoutes } from "./dashboard.js";
import { coachCheckInsRoutes } from "./check-ins.js";
import { coachFormsRoutes } from "./forms.js";
import { coachWeeklyCheckInsRoutes } from "./weekly-check-ins.js";
import { coachClientAppRoutes } from "./client-app.js";
import { coachEmailsRoutes } from "./emails.js";
import { coachPortalRoutes } from "./portal.js";
import { coachBillingRoutes } from "./billing.js";
import { coachMessagesRoutes } from "./messages.js";
import { coachModuleFeaturesRoutes } from "./module-features.js";
import { coachMealTemplatesRoutes } from "./coach-meal-templates.js";

export const coachRoutes = new Hono();

coachRoutes.route("/dashboard", coachDashboardRoutes);
coachRoutes.route("/billing", coachBillingRoutes);
coachRoutes.route("/messages", coachMessagesRoutes);
coachRoutes.route("/module-features", coachModuleFeaturesRoutes);
coachRoutes.route("/check-ins", coachCheckInsRoutes);
coachRoutes.route("/weekly-check-ins", coachWeeklyCheckInsRoutes);
coachRoutes.route("/forms", coachFormsRoutes);
coachRoutes.route("/client-app", coachClientAppRoutes);
coachRoutes.route("/emails", coachEmailsRoutes);
coachRoutes.route("/portal", coachPortalRoutes);
coachRoutes.route("/", coachMealTemplatesRoutes);
coachRoutes.route("/clients", coachClientsRoutes);

coachRoutes.all("*", (c) => c.json({ error: "Not found." }, 404));

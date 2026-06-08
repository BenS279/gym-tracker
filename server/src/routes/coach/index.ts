import { Hono } from "hono";
import { coachClientsRoutes } from "./clients.js";
import { coachDashboardRoutes } from "./dashboard.js";
import { coachCheckInsRoutes } from "./check-ins.js";

export const coachRoutes = new Hono();

coachRoutes.route("/dashboard", coachDashboardRoutes);
coachRoutes.route("/check-ins", coachCheckInsRoutes);
coachRoutes.route("/clients", coachClientsRoutes);

coachRoutes.all("*", (c) => c.json({ error: "Not found." }, 404));

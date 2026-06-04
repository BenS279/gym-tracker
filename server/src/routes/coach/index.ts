import { Hono } from "hono";
import { coachClientsRoutes } from "./clients.js";

export const coachRoutes = new Hono();

coachRoutes.route("/clients", coachClientsRoutes);

coachRoutes.all("*", (c) => c.json({ error: "Not found." }, 404));

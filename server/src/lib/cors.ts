import { cors } from "hono/cors";
import { resolveCorsOrigin } from "./allowed-origins.js";

export const appCors = cors({
  origin: (origin) => resolveCorsOrigin(origin) ?? "",
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization", "X-Dev-Date", "X-Coach-Portal-Slug"],
  exposeHeaders: ["Content-Type"],
  credentials: true,
  maxAge: 86400,
});

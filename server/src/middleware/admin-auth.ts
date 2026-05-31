import { createMiddleware } from "hono/factory";
import type { Context } from "hono";
import { verifyAuthToken } from "../lib/jwt.js";
import {
  fetchUserAuthState,
  userAuthStateAllowsLogin,
} from "../lib/user-auth-state.js";

declare module "hono" {
  interface ContextVariableMap {
    adminId: string;
    adminUsername: string;
  }
}

export function getAdminId(c: Context): string {
  const id = c.get("adminId");
  if (!id) {
    throw new Error("Admin context missing.");
  }
  return id;
}

export const adminAuthMiddleware = createMiddleware(async (c, next) => {
  const header = c.req.header("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    return c.json({ error: "Unauthorized." }, 401);
  }

  try {
    const payload = await verifyAuthToken(match[1]);
    const state = await fetchUserAuthState(payload.sub);
    if (!state || !userAuthStateAllowsLogin(state) || state.role !== "admin") {
      return c.json({ error: "Admin access required." }, 403);
    }
    c.set("adminId", state.id);
    c.set("adminUsername", state.username);
    await next();
  } catch {
    return c.json({ error: "Unauthorized." }, 401);
  }
});

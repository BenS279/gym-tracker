import { createMiddleware } from "hono/factory";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { verifyAuthToken } from "../lib/jwt.js";

declare module "hono" {
  interface ContextVariableMap {
    userId: string;
    username: string;
    displayName: string;
  }
}

export function getAuthUserId(c: Context): string {
  const userId = c.get("userId");
  if (!userId) {
    throw new HTTPException(401, { message: "Unauthorized." });
  }
  return userId;
}

export const authMiddleware = createMiddleware(async (c, next) => {
  const header = c.req.header("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    return c.json({ error: "Unauthorized." }, 401);
  }

  try {
    const payload = await verifyAuthToken(match[1]);
    c.set("userId", payload.sub);
    c.set("username", payload.username);
    c.set("displayName", payload.displayName);
    await next();
  } catch {
    return c.json({ error: "Unauthorized." }, 401);
  }
});

import { HTTPException } from "hono/http-exception";
import type { Context } from "hono";

import { MAX_REQUEST_BODY_BYTES } from "../middleware/security.js";
import { assertSafeJsonPayload } from "./input-security.js";

export async function parseJsonBody(c: Context): Promise<Record<string, unknown>> {
  try {
    const raw = await c.req.text();
    if (raw.length > MAX_REQUEST_BODY_BYTES) {
      throw new HTTPException(413, { message: "Request body too large." });
    }
    if (!raw.trim()) {
      return {};
    }
    const decoded = JSON.parse(raw) as unknown;
    if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) {
      throw new HTTPException(400, { message: "Invalid JSON body." });
    }
    assertSafeJsonPayload(decoded);
    return decoded as Record<string, unknown>;
  } catch (err) {
    if (err instanceof HTTPException) {
      throw err;
    }
    throw new HTTPException(400, { message: "Invalid JSON body." });
  }
}

export function jsonError(
  status: 400 | 403 | 404 | 405 | 409 | 500 | 503,
  error: string,
  extra?: Record<string, unknown>
): never {
  throw new HTTPException(status, {
    res: Response.json({ error, ...extra }, { status }),
  });
}

/** Hono HTTPException uses name "Error" — do not compare err.name to "HTTPException". */
export function rethrowHttpException(err: unknown): void {
  if (err instanceof HTTPException) {
    throw err;
  }
}

export function getDevDateHeader(c: Context): string | undefined {
  if (process.env.NODE_ENV === "production") {
    return undefined;
  }
  return c.req.header("X-Dev-Date");
}

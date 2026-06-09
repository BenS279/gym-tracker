import { createMiddleware } from "hono/factory";

export const MAX_REQUEST_BODY_BYTES = 3 * 1024 * 1024;

export const securityHeadersMiddleware = createMiddleware(async (c, next) => {
  await next();
  const headers = c.res.headers;
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()"
  );
  if (process.env.NODE_ENV === "production") {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
});

export const bodyLimitMiddleware = createMiddleware(async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    await next();
    return;
  }
  const len = c.req.header("content-length");
  if (len) {
    const bytes = Number(len);
    if (Number.isFinite(bytes) && bytes > MAX_REQUEST_BODY_BYTES) {
      return c.json({ error: "Request body too large." }, 413);
    }
  }
  await next();
});

import { cors } from "hono/cors";

export const appCors = cors({
  origin: (origin) => {
    if (origin && /^https?:\/\//i.test(origin)) {
      return origin;
    }
    return "*";
  },
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization", "X-Dev-Date"],
  maxAge: 86400,
});

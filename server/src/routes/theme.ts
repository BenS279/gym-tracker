import { Hono } from "hono";
import { dbErrorMessage } from "../config.js";
import { getAuthUserId } from "../middleware/auth.js";
import { query } from "../db.js";
import { jsonError, parseJsonBody, rethrowHttpException } from "../lib/http.js";
import { upsertUserJson } from "../lib/upsert.js";

function defaultTheme() {
  return {
    mode: "light" as const,
    backgroundColor: "",
    buttonColor: "",
    titleColor: "",
    buttonTextColor: "",
  };
}

function normalizeHex(value: unknown): string {
  if (value == null) return "";
  const trimmed = String(value).trim();
  if (!trimmed) return "";
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toLowerCase()}`;
  return "";
}

function sanitizeTheme(body: Record<string, unknown>) {
  const mode = body.mode === "light" ? "light" : "dark";
  const backgroundRaw = body.backgroundColor != null ? String(body.backgroundColor).trim() : "";
  const buttonRaw = body.buttonColor != null ? String(body.buttonColor).trim() : "";
  const titleRaw = body.titleColor != null ? String(body.titleColor).trim() : "";
  const buttonTextRaw =
    body.buttonTextColor != null ? String(body.buttonTextColor).trim() : "";
  const backgroundColor = normalizeHex(backgroundRaw);
  const buttonColor = normalizeHex(buttonRaw);
  const titleColor = normalizeHex(titleRaw);
  const buttonTextColor = normalizeHex(buttonTextRaw);

  if (backgroundRaw !== "" && backgroundColor === "") {
    jsonError(400, "backgroundColor must be a valid hex colour (e.g. #0b0f19).");
  }
  if (buttonRaw !== "" && buttonColor === "") {
    jsonError(400, "buttonColor must be a valid hex colour (e.g. #3b82f6).");
  }
  if (titleRaw !== "" && titleColor === "") {
    jsonError(400, "titleColor must be a valid hex colour (e.g. #0b1020).");
  }
  if (buttonTextRaw !== "" && buttonTextColor === "") {
    jsonError(400, "buttonTextColor must be a valid hex colour (e.g. #ffffff).");
  }

  return { mode, backgroundColor, buttonColor, titleColor, buttonTextColor };
}

export const themeRoutes = new Hono();

themeRoutes.get("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const res = await query<{ theme_json: unknown }>(
      "SELECT theme_json FROM app_theme WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    const decoded = res.rows[0]?.theme_json;
    if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) {
      return c.json({ theme: defaultTheme() });
    }
    return c.json({ theme: sanitizeTheme(decoded as Record<string, unknown>) });
  } catch (err) {
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

themeRoutes.post("/", async (c) => {
  const userId = getAuthUserId(c);
  try {
    const body = await parseJsonBody(c);
    const theme = sanitizeTheme(body);
    await upsertUserJson("app_theme", userId, theme);
    return c.json({ theme });
  } catch (err) {
    rethrowHttpException(err);
    return c.json({ error: dbErrorMessage(err) }, 500);
  }
});

themeRoutes.all("/", (c) => c.json({ error: "Method not allowed." }, 405));

import { setCookie, deleteCookie } from "hono/cookie";
import type { Context } from "hono";
import { query } from "../db.js";
import { createAuthToken, ACCESS_TOKEN_TTL_SECONDS } from "./jwt.js";
import {
  generateRefreshTokenValue,
  readRefreshTokenFromRequest,
  REFRESH_COOKIE_NAME,
  revokeRefreshTokenValue,
  storeRefreshToken,
  consumeRefreshToken,
} from "./refresh-tokens.js";

const REFRESH_MAX_AGE_SEC = 30 * 24 * 60 * 60;

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "Lax" as const,
    path: "/",
    maxAge: REFRESH_MAX_AGE_SEC,
  };
}

export interface SessionPayload {
  token: string;
  expiresIn: number;
  /** Returned for native clients; web portals rely on httpOnly cookie. */
  refreshToken?: string;
}

export async function issueAuthSession(
  c: Context,
  user: { id: string; username: string; displayName: string },
  opts: { includeRefreshInBody?: boolean } = {}
): Promise<SessionPayload> {
  const accessToken = await createAuthToken(user);
  const refreshValue = generateRefreshTokenValue();
  await storeRefreshToken(c, user.id, refreshValue);

  setCookie(c, REFRESH_COOKIE_NAME, refreshValue, refreshCookieOptions());

  return {
    token: accessToken,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshToken: opts.includeRefreshInBody ? refreshValue : undefined,
  };
}

export async function refreshAuthSession(
  c: Context,
  body?: Record<string, unknown>
): Promise<SessionPayload | null> {
  const existing = readRefreshTokenFromRequest(c, body);
  if (!existing) return null;

  const consumed = await consumeRefreshToken(existing);
  if (!consumed) return null;

  const res = await query<{
    id: string;
    username: string;
    display_name: string;
  }>(
    `SELECT id, username, display_name FROM users WHERE id = $1 LIMIT 1`,
    [consumed.userId]
  );
  const user = res.rows[0];
  if (!user) return null;

  const includeBody = Boolean(body?.refreshToken);
  return issueAuthSession(
    c,
    {
      id: user.id,
      username: user.username,
      displayName: user.display_name,
    },
    { includeRefreshInBody: includeBody }
  );
}

export async function clearAuthSession(c: Context, body?: Record<string, unknown>): Promise<void> {
  const existing = readRefreshTokenFromRequest(c, body);
  if (existing) {
    await revokeRefreshTokenValue(existing);
  }
  deleteCookie(c, REFRESH_COOKIE_NAME, { path: "/" });
}

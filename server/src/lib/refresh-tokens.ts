import { createHash, randomBytes } from "node:crypto";
import type { Context } from "hono";
import { query } from "../db.js";
import { refreshTokensTableExists } from "./db-schema.js";

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const REFRESH_COOKIE_NAME = "yourpt_refresh";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function requestMeta(c: Context): { ip: string | null; userAgent: string | null } {
  const ip =
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    c.req.header("x-real-ip") ||
    null;
  return { ip, userAgent: c.req.header("user-agent") ?? null };
}

export function generateRefreshTokenValue(): string {
  return randomBytes(32).toString("base64url");
}

export async function storeRefreshToken(
  c: Context,
  userId: string,
  tokenValue: string
): Promise<void> {
  if (!(await refreshTokensTableExists())) return;

  const { ip, userAgent } = requestMeta(c);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip_address)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, hashToken(tokenValue), expiresAt.toISOString(), userAgent, ip]
  );
}

export async function consumeRefreshToken(
  tokenValue: string
): Promise<{ userId: string } | null> {
  if (!(await refreshTokensTableExists())) return null;

  const tokenHash = hashToken(tokenValue);
  const res = await query<{ user_id: string; id: string }>(
    `SELECT id, user_id FROM refresh_tokens
     WHERE token_hash = $1
       AND revoked_at IS NULL
       AND expires_at > NOW()
     LIMIT 1`,
    [tokenHash]
  );
  const row = res.rows[0];
  if (!row) return null;

  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1`,
    [row.id]
  );

  return { userId: row.user_id };
}

export async function revokeRefreshTokenValue(tokenValue: string): Promise<void> {
  if (!(await refreshTokensTableExists())) return;
  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [hashToken(tokenValue)]
  );
}

export async function revokeAllRefreshTokensForUser(userId: string): Promise<void> {
  if (!(await refreshTokensTableExists())) return;
  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW()
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}

export function readRefreshTokenFromRequest(
  c: Context,
  body?: Record<string, unknown>
): string | null {
  const fromCookie = c.req.header("Cookie")?.match(
    new RegExp(`${REFRESH_COOKIE_NAME}=([^;]+)`)
  )?.[1];
  if (fromCookie) {
    try {
      return decodeURIComponent(fromCookie.trim());
    } catch {
      return fromCookie.trim();
    }
  }
  const fromBody = body?.refreshToken;
  if (typeof fromBody === "string" && fromBody.trim()) {
    return fromBody.trim();
  }
  return null;
}

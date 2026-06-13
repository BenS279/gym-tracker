import crypto from "node:crypto";
import { query } from "../db.js";
import { passwordResetTokensTableExists } from "./db-schema.js";

const TOKEN_BYTES = 32;
const DEFAULT_TOKEN_TTL_MS = 60 * 60 * 1000;

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generatePasswordResetToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString("base64url");
}

export async function createPasswordResetToken(
  userId: string,
  ttlMs: number = DEFAULT_TOKEN_TTL_MS
): Promise<string> {
  if (!(await passwordResetTokensTableExists())) {
    throw new Error("Password reset is not set up yet. Run database migrations.");
  }

  const token = generatePasswordResetToken();
  const tokenHash = hashToken(token);
  const id = crypto.randomBytes(16).toString("hex");
  const expiresAt = new Date(Date.now() + ttlMs);

  await query(`UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL`, [
    userId,
  ]);

  await query(
    `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [id, userId, tokenHash, expiresAt]
  );

  return token;
}

export async function consumePasswordResetToken(
  token: string
): Promise<{ userId: string } | null> {
  if (!(await passwordResetTokensTableExists())) {
    return null;
  }

  const tokenHash = hashToken(token.trim());
  const res = await query<{ user_id: string }>(
    `UPDATE password_reset_tokens
     SET used_at = NOW()
     WHERE token_hash = $1
       AND used_at IS NULL
       AND expires_at > NOW()
     RETURNING user_id`,
    [tokenHash]
  );
  const row = res.rows[0];
  if (!row) return null;
  return { userId: row.user_id };
}

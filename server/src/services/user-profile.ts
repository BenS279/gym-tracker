import { query } from "../db.js";
import { usersHasAvatarDataUrl, usersHasEmail } from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import { validatePhotoDataUrl } from "../lib/photo-validation.js";
import {
  normalizeEmail,
  validateEmail,
} from "../lib/user-account.js";

export interface UpdateUserProfileInput {
  displayName?: string;
  email?: string;
  avatarDataUrl?: string | null;
}

function validateDisplayName(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) {
    jsonError(400, "Display name is required.");
  }
  if (trimmed.length > 120) {
    jsonError(400, "Display name must be at most 120 characters.");
  }
  return trimmed;
}

function parseAvatar(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  try {
    return validatePhotoDataUrl(value);
  } catch (e) {
    jsonError(400, e instanceof Error ? e.message : "Invalid profile photo.");
  }
}

export async function updateUserProfile(
  userId: string,
  input: UpdateUserProfileInput
): Promise<{ displayName: string; email: string | null; avatarDataUrl: string | null }> {
  const updates: string[] = [];
  const params: unknown[] = [userId];

  if (input.displayName !== undefined) {
    const displayName = validateDisplayName(String(input.displayName));
    params.push(displayName);
    updates.push(`display_name = $${params.length}`);
  }

  if (input.email !== undefined) {
    if (!(await usersHasEmail())) {
      jsonError(503, "Email is not set up yet. Run database migrations.");
    }
    const normalized = normalizeEmail(String(input.email));
    try {
      validateEmail(normalized);
    } catch (e) {
      jsonError(400, e instanceof Error ? e.message : "Invalid email.");
    }
    const taken = await query<{ id: string }>(
      `SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2 LIMIT 1`,
      [normalized, userId]
    );
    if (taken.rows[0]) {
      jsonError(409, "That email is already registered.");
    }
    params.push(normalized);
    updates.push(`email = $${params.length}`);
  }

  if (input.avatarDataUrl !== undefined) {
    if (!(await usersHasAvatarDataUrl())) {
      jsonError(503, "Profile photos are not set up yet. Run database migrations.");
    }
    const avatar = parseAvatar(input.avatarDataUrl);
    params.push(avatar);
    updates.push(`avatar_data_url = $${params.length}`);
  }

  if (updates.length === 0) {
    jsonError(400, "No profile fields to update.");
  }

  updates.push("updated_at = NOW()");

  const hasAvatar = await usersHasAvatarDataUrl();
  const returning = hasAvatar
    ? "display_name, email, avatar_data_url"
    : "display_name, email";

  const res = await query<{
    display_name: string;
    email: string | null;
    avatar_data_url?: string | null;
  }>(
    `UPDATE users SET ${updates.join(", ")} WHERE id = $1
     RETURNING ${returning}`,
    params
  );
  const row = res.rows[0];
  if (!row) {
    jsonError(404, "User not found.");
  }
  return {
    displayName: row.display_name,
    email: row.email,
    avatarDataUrl: hasAvatar ? (row.avatar_data_url ?? null) : null,
  };
}

export async function fetchUserEmail(userId: string): Promise<string | null> {
  if (!(await usersHasEmail())) return null;
  const res = await query<{ email: string | null }>(
    `SELECT email FROM users WHERE id = $1 LIMIT 1`,
    [userId]
  );
  return res.rows[0]?.email ?? null;
}

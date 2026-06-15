import crypto from "node:crypto";
import { query } from "../db.js";
import { usersHasCoachCode } from "./db-schema.js";

function randomSuffix(length = 4): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}

function prefixFromDisplayName(displayName: string): string {
  const letters = displayName
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (letters.length === 0) return "COACH";
  if (letters.length === 1) return letters[0]!.slice(0, 8);
  return `${letters[0]!.slice(0, 6)}${letters[letters.length - 1]!.slice(0, 2)}`.slice(0, 10);
}

export async function generateUniqueCoachCode(displayName: string): Promise<string> {
  if (!(await usersHasCoachCode())) {
    throw new Error("Coach codes are not set up yet. Run database migrations.");
  }

  const prefix = prefixFromDisplayName(displayName);
  for (let attempt = 0; attempt < 12; attempt++) {
    const code = `${prefix}-${randomSuffix()}`;
    const res = await query<{ ok: number }>(
      `SELECT 1 AS ok FROM users WHERE UPPER(coach_code) = $1 LIMIT 1`,
      [code.toUpperCase()]
    );
    if (!res.rows[0]) return code;
  }
  return `${prefix}-${randomSuffix(6)}`;
}

export async function findCoachIdByCode(coachCode: string): Promise<string | null> {
  if (!(await usersHasCoachCode())) return null;
  const normalized = coachCode.trim().toUpperCase();
  if (!normalized) return null;

  const res = await query<{ id: string }>(
    `SELECT id FROM users
     WHERE UPPER(coach_code) = $1
       AND role = 'coach'
       AND status = 'active'
       AND deleted_at IS NULL
     LIMIT 1`,
    [normalized]
  );
  return res.rows[0]?.id ?? null;
}

/** Legacy coaches may lack a referral code — create one when needed for portal sign-up. */
export async function ensureCoachReferralCode(coachId: string): Promise<string | null> {
  if (!(await usersHasCoachCode())) return null;

  const res = await query<{ coach_code: string | null; display_name: string; role: string }>(
    `SELECT coach_code, display_name, role FROM users WHERE id = $1 LIMIT 1`,
    [coachId]
  );
  const row = res.rows[0];
  if (!row || row.role !== "coach") return null;
  if (row.coach_code?.trim()) return row.coach_code.trim();

  const code = await generateUniqueCoachCode(row.display_name);
  await query(`UPDATE users SET coach_code = $2, updated_at = NOW() WHERE id = $1`, [
    coachId,
    code,
  ]);
  return code;
}

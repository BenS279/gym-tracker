import { query } from "../db.js";
import {
  coachClientsTableExists,
  usersHasCoachCode,
  usersHasEmail,
  usersHasMustResetPassword,
} from "../lib/db-schema.js";
import { jsonError } from "../lib/http.js";
import { validateDisplayName } from "../lib/input-security.js";
import { hashPassword } from "../lib/password.js";
import {
  findCoachIdByCode,
  generateUniqueCoachCode,
  ensureCoachReferralCode,
} from "../lib/coach-code.js";
import { linkMemberToPortalCoach } from "./portal-coach-link.js";
import {
  normalizeEmail,
  normalizeUsername,
  slugUserId,
  validateEmail,
  validatePassword,
  validateUsername,
  type UserRole,
} from "../lib/user-account.js";

export type RegisterRole = "user" | "coach";

export interface RegisterUserInput {
  role: RegisterRole;
  username: string;
  email: string;
  password: string;
  displayName?: string;
  coachCode?: string;
  portalCoachId?: string | null;
  acceptTerms: boolean;
}

export interface RegisterUserResult {
  userId: string;
  username: string;
  displayName: string;
  role: UserRole;
  coachCode: string | null;
}

export async function registerUser(input: RegisterUserInput): Promise<RegisterUserResult> {
  if (!input.acceptTerms) {
    jsonError(400, "You must accept the Terms of Service and Privacy Policy.");
  }

  const role = input.role;
  if (role !== "user" && role !== "coach") {
    jsonError(400, "Role must be user or coach.");
  }

  const username = normalizeUsername(input.username);
  const email = normalizeEmail(input.email);
  let displayName: string;
  try {
    displayName = validateDisplayName((input.displayName ?? username).trim() || username);
  } catch (e) {
    jsonError(400, e instanceof Error ? e.message : "Invalid display name.");
  }
  const coachCodeInput = String(input.coachCode ?? "").trim();

  try {
    validateUsername(username);
    validateEmail(email);
    validatePassword(input.password);
  } catch (e) {
    jsonError(400, e instanceof Error ? e.message : "Invalid input.");
  }

  if (role === "coach" && coachCodeInput) {
    jsonError(400, "Coach code is only for client accounts.");
  }

  const hasEmail = await usersHasEmail();
  if (!hasEmail) {
    jsonError(503, "Registration is not set up yet. Run database migrations.");
  }

  const userId = slugUserId(username);
  const existing = await query<{ id: string }>(
    `SELECT id FROM users WHERE username = $1 OR id = $2 LIMIT 1`,
    [username, userId]
  );
  if (existing.rows[0]) {
    jsonError(409, "That username is already taken.");
  }

  const emailTaken = await query<{ id: string }>(
    `SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`,
    [email]
  );
  if (emailTaken.rows[0]) {
    jsonError(409, "That email is already registered.");
  }

  let linkedCoachId: string | null = null;
  if (role === "user" && coachCodeInput) {
    linkedCoachId = await findCoachIdByCode(coachCodeInput);
    if (!linkedCoachId) {
      jsonError(400, "Coach code not found. Leave blank to sign up without a coach.");
    }
    if (!(await coachClientsTableExists())) {
      jsonError(503, "Coaching is not set up yet. Run database migrations.");
    }
  } else if (role === "user" && input.portalCoachId?.trim()) {
    linkedCoachId = input.portalCoachId.trim();
    const coachRow = await query<{ id: string; role: string }>(
      `SELECT id, role FROM users
       WHERE id = $1 AND role = 'coach' AND status = 'active' AND deleted_at IS NULL
       LIMIT 1`,
      [linkedCoachId]
    );
    if (!coachRow.rows[0]) {
      linkedCoachId = null;
    } else if (!(await coachClientsTableExists())) {
      jsonError(503, "Coaching is not set up yet. Run database migrations.");
    } else {
      await ensureCoachReferralCode(linkedCoachId);
    }
  }

  const passwordHash = hashPassword(input.password);
  let assignedCoachCode: string | null = null;

  if (role === "coach") {
    if (!(await usersHasCoachCode())) {
      jsonError(503, "Coach registration is not set up yet. Run database migrations.");
    }
    assignedCoachCode = await generateUniqueCoachCode(displayName);
  }

  const hasMustReset = await usersHasMustResetPassword();

  if (hasMustReset) {
    await query(
      `INSERT INTO users (id, username, display_name, password_hash, email, role, status, must_reset_password, coach_code)
       VALUES ($1, $2, $3, $4, $5, $6, 'active', FALSE, $7)`,
      [userId, username, displayName, passwordHash, email, role, assignedCoachCode]
    );
  } else {
    await query(
      `INSERT INTO users (id, username, display_name, password_hash, email, role, status, coach_code)
       VALUES ($1, $2, $3, $4, $5, $6, 'active', $7)`,
      [userId, username, displayName, passwordHash, email, role, assignedCoachCode]
    );
  }

  if (linkedCoachId) {
    await linkMemberToPortalCoach(userId, linkedCoachId);
  }

  if (role === "coach") {
    const { ensureCoachSubscription } = await import("./coach-subscription.js");
    await ensureCoachSubscription(userId);
  }

  return {
    userId,
    username,
    displayName,
    role,
    coachCode: assignedCoachCode,
  };
}

export async function fetchUserIdByEmail(email: string): Promise<string | null> {
  if (!(await usersHasEmail())) return null;
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  const res = await query<{ id: string }>(
    `SELECT id FROM users
     WHERE LOWER(email) = $1
       AND deleted_at IS NULL
       AND status = 'active'
     LIMIT 1`,
    [normalized]
  );
  return res.rows[0]?.id ?? null;
}

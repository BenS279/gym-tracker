import { query } from "../db.js";
import {
  usersHasAdminProfileColumns,
  usersHasMustResetPassword,
} from "./db-schema.js";
import type { UserRole, UserStatus } from "./user-account.js";
import { canUserLogin } from "./user-account.js";

export interface UserAuthState {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  deletedAt: string | null;
  mustResetPassword: boolean;
}

export interface UserCredentialsRow {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  role: UserRole;
  status: UserStatus;
  deleted_at: Date | null;
  must_reset_password: boolean;
}

interface UserAuthRow {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  status: UserStatus;
  deleted_at: Date | null;
  must_reset_password: boolean;
}

async function mustResetPasswordSelect(): Promise<string> {
  return (await usersHasMustResetPassword())
    ? "must_reset_password"
    : "FALSE AS must_reset_password";
}

async function userProfileSelectColumns(): Promise<string> {
  if (await usersHasAdminProfileColumns()) {
    return "role, status, deleted_at";
  }
  return "'user' AS role, 'active' AS status, NULL::timestamptz AS deleted_at";
}

export async function fetchUserCredentialsByUsername(
  username: string
): Promise<UserCredentialsRow | null> {
  const profileCols = await userProfileSelectColumns();
  const resetCol = await mustResetPasswordSelect();
  const res = await query<UserCredentialsRow>(
    `SELECT id, username, display_name, password_hash, ${profileCols}, ${resetCol}
     FROM users WHERE username = $1 LIMIT 1`,
    [username]
  );
  return res.rows[0] ?? null;
}

export async function fetchUserAuthState(userId: string): Promise<UserAuthState | null> {
  const profileCols = await userProfileSelectColumns();
  const resetCol = await mustResetPasswordSelect();
  const res = await query<UserAuthRow>(
    `SELECT id, username, display_name, ${profileCols}, ${resetCol}
     FROM users WHERE id = $1 LIMIT 1`,
    [userId]
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    status: row.status,
    deletedAt: row.deleted_at ? row.deleted_at.toISOString() : null,
    mustResetPassword: row.must_reset_password,
  };
}

export function userAuthStateAllowsLogin(state: UserAuthState): boolean {
  return canUserLogin(state.status, state.deletedAt);
}

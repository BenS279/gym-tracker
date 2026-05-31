import { query } from "../db.js";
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

interface UserAuthRow {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  status: UserStatus;
  deleted_at: Date | null;
  must_reset_password: boolean;
}

export async function fetchUserAuthState(userId: string): Promise<UserAuthState | null> {
  const res = await query<UserAuthRow>(
    `SELECT id, username, display_name, role, status, deleted_at, must_reset_password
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

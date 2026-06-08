import { query } from "../db.js";
import { usersHasLastActiveAt } from "../lib/db-schema.js";

/** Min gap between DB writes per user (heartbeats + API calls share this). */
const THROTTLE_MINUTES = 2;

/** Record app usage; at most one DB write per user every THROTTLE_MINUTES. */
export async function touchUserActive(userId: string): Promise<void> {
  if (!(await usersHasLastActiveAt())) return;

  await query(
    `UPDATE users SET last_active_at = NOW()
     WHERE id = $1
       AND (
         last_active_at IS NULL
         OR last_active_at < NOW() - INTERVAL '1 minute' * $2
       )`,
    [userId, THROTTLE_MINUTES]
  );
}

export function touchUserActiveFireAndForget(userId: string): void {
  void touchUserActive(userId).catch((err) => {
    console.error("last_active_at update failed:", err);
  });
}

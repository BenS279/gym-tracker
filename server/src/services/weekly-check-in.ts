import { query } from "../db.js";
import { mondayOnOrBefore } from "../lib/dates.js";
import { jsonError } from "../lib/http.js";
import {
  coachClientsTableExists,
  weeklyCheckInHasCoachReviewedColumn,
} from "../lib/db-schema.js";
import { assertCoachCanAccessClient } from "./coaching-access.js";
import { validatePhotoDataUrl } from "../lib/photo-validation.js";

const CUSTOM_KEY = /^custom_[a-z0-9]{6,16}$/;
const PHOTO_KEYS = new Set(["photosFront", "photosSide", "photosBack"]);

async function hasCoachReviewedColumn(): Promise<boolean> {
  return weeklyCheckInHasCoachReviewedColumn();
}

export interface WeeklyCheckInEntry {
  weekStart: string;
  values: Record<string, unknown>;
  photos: Record<string, string | null>;
  submittedAt: string | null;
  coachReviewedAt: string | null;
}

function normalizePhotos(raw: unknown): Record<string, string | null> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { photosFront: null, photosSide: null, photosBack: null };
  }
  const obj = raw as Record<string, unknown>;
  const out: Record<string, string | null> = {};
  for (const key of PHOTO_KEYS) {
    const v = obj[key];
    out[key] = validatePhotoDataUrl(v);
  }
  return out;
}

function normalizeValues(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (PHOTO_KEYS.has(key)) continue;
    if (key.startsWith("custom_") && CUSTOM_KEY.test(key)) {
      out[key] = value;
      continue;
    }
    if (
      [
        "avgWeight",
        "weeklyEnergy",
        "wins",
        "challenges",
        "waist",
      ].includes(key)
    ) {
      out[key] = value;
    }
  }
  return out;
}

function rowToEntry(row: {
  week_start: string;
  values_json: unknown;
  photos_json: unknown;
  submitted_at: Date | null;
  coach_reviewed_at?: Date | null;
}): WeeklyCheckInEntry {
  const values = normalizeValues(row.values_json);
  const photos = normalizePhotos(row.photos_json);
  return {
    weekStart: String(row.week_start).slice(0, 10),
    values: { ...values, ...photos },
    photos,
    submittedAt: row.submitted_at?.toISOString() ?? null,
    coachReviewedAt: row.coach_reviewed_at?.toISOString() ?? null,
  };
}

const SELECT_ENTRY = `week_start::text, values_json, photos_json, submitted_at`;

async function selectEntrySql(): Promise<string> {
  const hasReviewed = await hasCoachReviewedColumn();
  return hasReviewed ? `${SELECT_ENTRY}, coach_reviewed_at` : `${SELECT_ENTRY}, NULL::timestamptz AS coach_reviewed_at`;
}

export function resolveWeekStart(weekParam: string | undefined, todayIso: string): string {
  const raw = (weekParam ?? "").trim();
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return mondayOnOrBefore(raw);
  }
  return mondayOnOrBefore(todayIso);
}

export async function getWeeklyCheckIn(
  userId: string,
  weekStart: string
): Promise<{ entry: WeeklyCheckInEntry | null }> {
  const cols = await selectEntrySql();
  const res = await query<{
    week_start: string;
    values_json: unknown;
    photos_json: unknown;
    submitted_at: Date | null;
    coach_reviewed_at: Date | null;
  }>(
    `SELECT ${cols}
     FROM weekly_check_in
     WHERE user_id = $1 AND week_start = $2::date
     LIMIT 1`,
    [userId, weekStart]
  );
  const row = res.rows[0];
  if (!row) return { entry: null };
  return { entry: rowToEntry(row) };
}

export async function listWeeklyCheckInsForUser(
  userId: string,
  limit = 52
): Promise<WeeklyCheckInEntry[]> {
  const cols = await selectEntrySql();
  const res = await query<{
    week_start: string;
    values_json: unknown;
    photos_json: unknown;
    submitted_at: Date | null;
    coach_reviewed_at: Date | null;
  }>(
    `SELECT ${cols}
     FROM weekly_check_in
     WHERE user_id = $1
     ORDER BY week_start DESC
     LIMIT $2`,
    [userId, limit]
  );
  return res.rows.map(rowToEntry);
}

export async function saveWeeklyCheckIn(
  userId: string,
  weekStart: string,
  body: Record<string, unknown>
) {
  const values = normalizeValues(body.values ?? body);
  const photosInput = body.photos ?? body;
  const photos = normalizePhotos(photosInput);
  for (const key of PHOTO_KEYS) {
    if (key in (body as Record<string, unknown>)) {
      const v = (body as Record<string, unknown>)[key];
      photos[key] = validatePhotoDataUrl(v);
    }
  }

  const isSubmit = body.submit === true || body.submitted === true;

  await query(
    `INSERT INTO weekly_check_in (user_id, week_start, values_json, photos_json, submitted_at)
     VALUES ($1, $2::date, $3::jsonb, $4::jsonb, CASE WHEN $5 THEN NOW() ELSE NULL END)
     ON CONFLICT (user_id, week_start) DO UPDATE SET
       values_json = EXCLUDED.values_json,
       photos_json = EXCLUDED.photos_json,
       submitted_at = CASE
         WHEN $5 THEN NOW()
         ELSE weekly_check_in.submitted_at
       END`,
    [userId, weekStart, JSON.stringify(values), JSON.stringify(photos), isSubmit]
  );

  const saved = await getWeeklyCheckIn(userId, weekStart);
  return saved;
}

export async function markWeeklyCheckInReviewed(
  coachId: string,
  clientId: string,
  isAdmin: boolean,
  weekStart: string
): Promise<WeeklyCheckInEntry> {
  if (!(await coachClientsTableExists())) {
    jsonError(503, "Coaching is not set up yet. Run database migrations.");
  }
  await assertCoachCanAccessClient(coachId, clientId, isAdmin);

  const week = resolveWeekStart(weekStart, new Date().toISOString().slice(0, 10));
  if (!(await hasCoachReviewedColumn())) {
    jsonError(503, "Weekly check-in review is not set up yet. Run database migrations.");
  }

  const res = await query<{ week_start: string }>(
    `UPDATE weekly_check_in
     SET coach_reviewed_at = NOW()
     WHERE user_id = $1 AND week_start = $2::date AND submitted_at IS NOT NULL
     RETURNING week_start::text`,
    [clientId, week]
  );
  if (!res.rows[0]) {
    jsonError(404, "Submitted weekly check-in not found for that week.");
  }

  const saved = await getWeeklyCheckIn(clientId, week);
  if (!saved.entry) {
    jsonError(404, "Could not load reviewed check-in.");
  }
  return saved.entry;
}

export async function listClientWeeklyCheckIns(
  coachId: string,
  clientId: string,
  isAdmin: boolean,
  opts: { limit?: number } = {}
): Promise<WeeklyCheckInEntry[]> {
  if (!(await coachClientsTableExists())) return [];

  await assertCoachCanAccessClient(coachId, clientId, isAdmin);

  const limit = Math.min(52, Math.max(1, opts.limit ?? 26));
  const cols = await selectEntrySql();
  const res = await query<{
    week_start: string;
    values_json: unknown;
    photos_json: unknown;
    submitted_at: Date | null;
    coach_reviewed_at: Date | null;
  }>(
    `SELECT ${cols}
     FROM weekly_check_in
     WHERE user_id = $1
     ORDER BY week_start DESC
     LIMIT $2`,
    [clientId, limit]
  );
  return res.rows.map(rowToEntry);
}

export async function listCoachWeeklyCheckIns(
  coachId: string,
  isAdmin: boolean,
  opts: { limit?: number; weeks?: number; unreviewedOnly?: boolean }
): Promise<
  Array<
    WeeklyCheckInEntry & {
      clientId: string;
      displayName: string;
      username: string;
    }
  >
> {
  if (!(await coachClientsTableExists())) return [];

  const limit = Math.min(200, Math.max(1, opts.limit ?? 80));
  const weeks = Math.max(1, opts.weeks ?? 12);
  const coachClause = isAdmin ? "" : "AND cc.coach_id = $1";
  const params: unknown[] = isAdmin ? [weeks, limit] : [coachId, weeks, limit];
  const hasReviewed = await hasCoachReviewedColumn();
  const unreviewedClause =
    opts.unreviewedOnly && hasReviewed ? "AND w.coach_reviewed_at IS NULL" : "";
  const reviewedCol = hasReviewed
    ? "w.coach_reviewed_at"
    : "NULL::timestamptz AS coach_reviewed_at";

  const res = await query<{
    week_start: string;
    values_json: unknown;
    photos_json: unknown;
    submitted_at: Date | null;
    coach_reviewed_at: Date | null;
    client_id: string;
    display_name: string;
    username: string;
  }>(
    `SELECT w.week_start::text, w.values_json, w.photos_json, w.submitted_at,
            ${reviewedCol},
            u.id AS client_id, u.display_name, u.username
     FROM weekly_check_in w
     JOIN users u ON u.id = w.user_id
     JOIN coach_clients cc ON cc.client_id = w.user_id AND cc.status = 'active'
     WHERE w.submitted_at IS NOT NULL
       AND w.week_start >= CURRENT_DATE - ($${isAdmin ? 1 : 2}::int * INTERVAL '7 days')
       ${unreviewedClause}
       ${coachClause}
     ORDER BY w.submitted_at DESC, w.week_start DESC
     LIMIT $${isAdmin ? 2 : 3}`,
    params
  );

  return res.rows.map((row) => ({
    ...rowToEntry(row),
    clientId: row.client_id,
    displayName: row.display_name,
    username: row.username,
  }));
}

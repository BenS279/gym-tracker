import { query } from "../db.js";
import { mondayOnOrBefore } from "../lib/dates.js";
import { jsonError } from "../lib/http.js";
import { coachClientsTableExists } from "../lib/db-schema.js";
import { createUserNotification } from "./user-notifications.js";

const REMINDER_TZ = process.env.CHECK_IN_REMINDER_TZ ?? "Europe/London";

export interface CheckInReminderSettings {
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;
  weeklyReminderEnabled: boolean;
  weeklyReminderTime: string;
  weeklyCheckInDay: number;
}

let reminderColumnsExist: boolean | null = null;

async function reminderSettingsAvailable(): Promise<boolean> {
  if (reminderColumnsExist != null) return reminderColumnsExist;
  if (!(await coachClientsTableExists())) {
    reminderColumnsExist = false;
    return false;
  }
  const res = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'coach_clients'
       AND column_name = 'daily_check_in_reminder_enabled'`
  );
  reminderColumnsExist = Number(res.rows[0]?.c) > 0;
  return reminderColumnsExist;
}

function parseTimeToMinutes(raw: string): number | null {
  const match = String(raw).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

function formatTimeFromDb(value: unknown): string {
  if (value == null) return "09:00";
  const raw = String(value);
  const match = raw.match(/(\d{1,2}):(\d{2})/);
  if (!match) return "09:00";
  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
}

function zonedNowParts(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekday = weekdayMap[get("weekday")] ?? 0;
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  const y = get("year");
  const mo = get("month");
  const d = get("day");
  return {
    weekday,
    minutes: hour * 60 + minute,
    dateIso: `${y}-${mo}-${d}`,
  };
}

function timeInReminderWindow(nowMinutes: number, targetMinutes: number, windowMinutes = 15): boolean {
  return nowMinutes >= targetMinutes && nowMinutes < targetMinutes + windowMinutes;
}

/** 0 = Sunday … 6 = Saturday. Avoid `|| default` — Sunday is 0. */
function normalizeWeeklyCheckInDay(value: unknown, defaultDay = 1): number {
  if (value == null || value === "") return defaultDay;
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n) || n < 0 || n > 6) return defaultDay;
  return n;
}

const reminderUserThrottle = new Map<string, number>();
const REMINDER_USER_THROTTLE_MS = 2 * 60 * 1000;

function shouldRunReminderCheckForUser(userId: string, nowMs: number): boolean {
  const last = reminderUserThrottle.get(userId) ?? 0;
  if (nowMs - last < REMINDER_USER_THROTTLE_MS) return false;
  reminderUserThrottle.set(userId, nowMs);
  return true;
}

export async function getClientCheckInReminderSettings(
  clientId: string
): Promise<CheckInReminderSettings> {
  if (!(await reminderSettingsAvailable())) {
    return {
      dailyReminderEnabled: false,
      dailyReminderTime: "09:00",
      weeklyReminderEnabled: false,
      weeklyReminderTime: "10:00",
      weeklyCheckInDay: 1,
    };
  }

  const res = await query<{
    daily_check_in_reminder_enabled: boolean;
    daily_check_in_reminder_time: string;
    weekly_check_in_reminder_enabled: boolean;
    weekly_check_in_reminder_time: string;
    weekly_check_in_day: number;
  }>(
    `SELECT daily_check_in_reminder_enabled, daily_check_in_reminder_time::text,
            weekly_check_in_reminder_enabled, weekly_check_in_reminder_time::text,
            weekly_check_in_day
     FROM coach_clients
     WHERE client_id = $1 AND status = 'active'
     LIMIT 1`,
    [clientId]
  );
  const row = res.rows[0];
  if (!row) {
    jsonError(404, "Active coach–client link not found.");
  }
  return {
    dailyReminderEnabled: Boolean(row.daily_check_in_reminder_enabled),
    dailyReminderTime: formatTimeFromDb(row.daily_check_in_reminder_time),
    weeklyReminderEnabled: Boolean(row.weekly_check_in_reminder_enabled),
    weeklyReminderTime: formatTimeFromDb(row.weekly_check_in_reminder_time),
    weeklyCheckInDay: normalizeWeeklyCheckInDay(row.weekly_check_in_day),
  };
}

export async function saveClientCheckInReminderSettings(
  coachId: string,
  clientId: string,
  isAdmin: boolean,
  body: Record<string, unknown>
): Promise<CheckInReminderSettings> {
  if (!(await reminderSettingsAvailable())) {
    jsonError(503, "Check-in reminders are not set up yet. Run database migrations.");
  }

  const { assertCoachCanAccessClient } = await import("./coaching-access.js");
  await assertCoachCanAccessClient(coachId, clientId, isAdmin);

  const dailyEnabled = Boolean(body.dailyReminderEnabled);
  const weeklyEnabled = Boolean(body.weeklyReminderEnabled);
  const dailyTime = parseTimeToMinutes(String(body.dailyReminderTime ?? "09:00"));
  const weeklyTime = parseTimeToMinutes(String(body.weeklyReminderTime ?? "10:00"));
  if (dailyTime == null || weeklyTime == null) {
    jsonError(400, "Reminder times must be HH:MM (24-hour).");
  }

  let weeklyDay: number | null = null;
  if (body.weeklyCheckInDay != null) {
    weeklyDay = Math.trunc(Number(body.weeklyCheckInDay));
    if (!Number.isFinite(weeklyDay) || weeklyDay < 0 || weeklyDay > 6) {
      jsonError(400, "weeklyCheckInDay must be 0–6 (Sunday–Saturday).");
    }
  }

  const dailySql = `${String(Math.floor(dailyTime / 60)).padStart(2, "0")}:${String(dailyTime % 60).padStart(2, "0")}:00`;
  const weeklySql = `${String(Math.floor(weeklyTime / 60)).padStart(2, "0")}:${String(weeklyTime % 60).padStart(2, "0")}:00`;

  const res = await query(
    weeklyDay != null
      ? `UPDATE coach_clients
         SET daily_check_in_reminder_enabled = $3,
             daily_check_in_reminder_time = $4::time,
             weekly_check_in_reminder_enabled = $5,
             weekly_check_in_reminder_time = $6::time,
             weekly_check_in_day = $7
         WHERE client_id = $1 AND coach_id = $2 AND status = 'active'
         RETURNING client_id`
      : `UPDATE coach_clients
         SET daily_check_in_reminder_enabled = $3,
             daily_check_in_reminder_time = $4::time,
             weekly_check_in_reminder_enabled = $5,
             weekly_check_in_reminder_time = $6::time
         WHERE client_id = $1 AND coach_id = $2 AND status = 'active'
         RETURNING client_id`,
    weeklyDay != null
      ? [clientId, coachId, dailyEnabled, dailySql, weeklyEnabled, weeklySql, weeklyDay]
      : [clientId, coachId, dailyEnabled, dailySql, weeklyEnabled, weeklySql]
  );
  if (!res.rowCount) {
    jsonError(404, "Active coach–client link not found.");
  }
  return getClientCheckInReminderSettings(clientId);
}

async function reminderAlreadySent(
  clientId: string,
  type: "daily" | "weekly",
  key: string
): Promise<boolean> {
  const res = await query<{ id: string }>(
    `SELECT id FROM check_in_reminder_sent
     WHERE client_id = $1 AND reminder_type = $2 AND reminder_key = $3::date
     LIMIT 1`,
    [clientId, type, key]
  );
  return Boolean(res.rows[0]);
}

async function markReminderSent(
  clientId: string,
  type: "daily" | "weekly",
  key: string
): Promise<void> {
  await query(
    `INSERT INTO check_in_reminder_sent (client_id, reminder_type, reminder_key)
     VALUES ($1, $2, $3::date)
     ON CONFLICT (client_id, reminder_type, reminder_key) DO NOTHING`,
    [clientId, type, key]
  );
}

async function hasDailyCheckInForDate(clientId: string, dateIso: string): Promise<boolean> {
  const res = await query<{
    submitted_at: Date | null;
    weight_kg: string | null;
    steps: number | null;
    cardio_calories: string | null;
    trained_today: boolean | null;
    daily_energy: number | null;
    offplan_meal: string | null;
    notes: string | null;
    custom_fields_json: unknown;
  }>(
    `SELECT submitted_at, weight_kg, steps, cardio_calories, trained_today,
            daily_energy, offplan_meal, notes, custom_fields_json
     FROM daily_log WHERE user_id = $1 AND date = $2::date LIMIT 1`,
    [clientId, dateIso]
  );
  const row = res.rows[0];
  if (!row) return false;
  if (row.submitted_at) return true;
  if (row.weight_kg != null || row.steps != null || row.cardio_calories != null) return true;
  if (row.trained_today != null || row.daily_energy != null) return true;
  if (row.offplan_meal || row.notes) return true;
  const custom = row.custom_fields_json;
  if (custom && typeof custom === "object" && !Array.isArray(custom)) {
    return Object.values(custom as Record<string, unknown>).some(
      (v) => v != null && v !== ""
    );
  }
  return false;
}

async function hasWeeklyCheckInForWeek(clientId: string, weekStart: string): Promise<boolean> {
  const res = await query<{ submitted_at: Date | null }>(
    `SELECT submitted_at FROM weekly_check_in
     WHERE user_id = $1 AND week_start = $2::date LIMIT 1`,
    [clientId, weekStart]
  );
  return Boolean(res.rows[0]?.submitted_at);
}

async function sendDailyReminder(clientId: string, dateIso: string): Promise<void> {
  await createUserNotification({
    userId: clientId,
    type: "daily_check_in_reminder",
    title: "Daily check-in",
    body: "Take a moment to log today's check-in and keep your streak going.",
    linkPath: "/check-in",
  });
  await markReminderSent(clientId, "daily", dateIso);
}

async function sendWeeklyReminder(clientId: string, weekStart: string): Promise<void> {
  await createUserNotification({
    userId: clientId,
    type: "weekly_check_in_reminder",
    title: "Weekly check-in",
    body: "Your weekly check-in is ready — log your progress and photos when you can.",
    linkPath: "/weekly-check-in",
  });
  await markReminderSent(clientId, "weekly", weekStart);
}

async function processReminderRow(
  row: {
    client_id: string;
    daily_check_in_reminder_enabled: boolean;
    daily_check_in_reminder_time: string;
    weekly_check_in_reminder_enabled: boolean;
    weekly_check_in_reminder_time: string;
    weekly_check_in_day: number;
  },
  zoned: ReturnType<typeof zonedNowParts>,
  weekStart: string,
  options: { useDayWindow: boolean }
): Promise<number> {
  let sent = 0;
  const clientId = row.client_id;
  const timeOk = (target: number) =>
    options.useDayWindow
      ? zoned.minutes >= target
      : timeInReminderWindow(zoned.minutes, target);

  if (row.daily_check_in_reminder_enabled) {
    const target = parseTimeToMinutes(formatTimeFromDb(row.daily_check_in_reminder_time));
    if (
      target != null &&
      timeOk(target) &&
      !(await reminderAlreadySent(clientId, "daily", zoned.dateIso)) &&
      !(await hasDailyCheckInForDate(clientId, zoned.dateIso))
    ) {
      await sendDailyReminder(clientId, zoned.dateIso);
      sent += 1;
    }
  }

  if (row.weekly_check_in_reminder_enabled) {
    const weeklyDay = normalizeWeeklyCheckInDay(row.weekly_check_in_day);
    const target = parseTimeToMinutes(formatTimeFromDb(row.weekly_check_in_reminder_time));
    if (
      zoned.weekday === weeklyDay &&
      target != null &&
      timeOk(target) &&
      !(await reminderAlreadySent(clientId, "weekly", weekStart)) &&
      !(await hasWeeklyCheckInForWeek(clientId, weekStart))
    ) {
      await sendWeeklyReminder(clientId, weekStart);
      sent += 1;
    }
  }

  return sent;
}

export async function processCheckInRemindersForUser(
  clientId: string,
  now = new Date()
): Promise<{ sent: number }> {
  if (!(await reminderSettingsAvailable())) {
    return { sent: 0 };
  }

  const zoned = zonedNowParts(now, REMINDER_TZ);
  const weekStart = mondayOnOrBefore(zoned.dateIso);

  const res = await query<{
    client_id: string;
    daily_check_in_reminder_enabled: boolean;
    daily_check_in_reminder_time: string;
    weekly_check_in_reminder_enabled: boolean;
    weekly_check_in_reminder_time: string;
    weekly_check_in_day: number;
  }>(
    `SELECT client_id, daily_check_in_reminder_enabled, daily_check_in_reminder_time::text,
            weekly_check_in_reminder_enabled, weekly_check_in_reminder_time::text,
            weekly_check_in_day
     FROM coach_clients
     WHERE client_id = $1
       AND status = 'active'
       AND (daily_check_in_reminder_enabled = TRUE OR weekly_check_in_reminder_enabled = TRUE)
     LIMIT 1`,
    [clientId]
  );

  const row = res.rows[0];
  if (!row) return { sent: 0 };

  const sent = await processReminderRow(row, zoned, weekStart, { useDayWindow: true });
  return { sent };
}

export function processCheckInRemindersForUserFireAndForget(clientId: string): void {
  if (!shouldRunReminderCheckForUser(clientId, Date.now())) return;
  void processCheckInRemindersForUser(clientId).catch((err) => {
    console.error("check-in reminder processing failed:", err);
  });
}

export async function processCheckInReminders(now = new Date()): Promise<{ sent: number }> {
  if (!(await reminderSettingsAvailable())) {
    return { sent: 0 };
  }

  const zoned = zonedNowParts(now, REMINDER_TZ);
  const weekStart = mondayOnOrBefore(zoned.dateIso);

  const res = await query<{
    client_id: string;
    daily_check_in_reminder_enabled: boolean;
    daily_check_in_reminder_time: string;
    weekly_check_in_reminder_enabled: boolean;
    weekly_check_in_reminder_time: string;
    weekly_check_in_day: number;
  }>(
    `SELECT client_id, daily_check_in_reminder_enabled, daily_check_in_reminder_time::text,
            weekly_check_in_reminder_enabled, weekly_check_in_reminder_time::text,
            weekly_check_in_day
     FROM coach_clients
     WHERE status = 'active'
       AND (daily_check_in_reminder_enabled = TRUE OR weekly_check_in_reminder_enabled = TRUE)`
  );

  let sent = 0;

  for (const row of res.rows) {
    sent += await processReminderRow(row, zoned, weekStart, { useDayWindow: false });
  }

  return { sent };
}

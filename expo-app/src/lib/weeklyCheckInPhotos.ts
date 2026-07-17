import { apiFetch } from "../api/client";

export const PHOTO_SLOT_KEYS = ["photosFront", "photosSide", "photosBack"] as const;
export type PhotoSlotKey = (typeof PHOTO_SLOT_KEYS)[number];

export const PHOTO_SLOT_LABELS: Record<PhotoSlotKey, string> = {
  photosFront: "Front",
  photosSide: "Side",
  photosBack: "Back",
};

export interface WeeklyCheckInPhotoEntry {
  weekStart: string;
  submittedAt: string | null;
  photos: Partial<Record<PhotoSlotKey, string | null>>;
}

function sanitizePhoto(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  if (
    !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(trimmed) ||
    trimmed.length > 700_000
  ) {
    return null;
  }
  return trimmed;
}

function normalizeEntry(raw: Record<string, unknown>): WeeklyCheckInPhotoEntry {
  const photosRaw =
    raw.photos && typeof raw.photos === "object" && !Array.isArray(raw.photos)
      ? (raw.photos as Record<string, unknown>)
      : {};
  const values =
    raw.values && typeof raw.values === "object" && !Array.isArray(raw.values)
      ? (raw.values as Record<string, unknown>)
      : {};

  const photos: Partial<Record<PhotoSlotKey, string | null>> = {};
  for (const key of PHOTO_SLOT_KEYS) {
    photos[key] =
      sanitizePhoto(photosRaw[key]) ??
      sanitizePhoto(values[key]) ??
      null;
  }

  return {
    weekStart: String(raw.weekStart ?? "").slice(0, 10),
    submittedAt: raw.submittedAt != null ? String(raw.submittedAt) : null,
    photos,
  };
}

export function entryHasPhotos(entry: WeeklyCheckInPhotoEntry): boolean {
  return PHOTO_SLOT_KEYS.some((key) => Boolean(entry.photos[key]));
}

export function formatWeekLabel(weekStart: string): string {
  const d = new Date(`${weekStart}T12:00:00`);
  if (Number.isNaN(d.getTime())) return weekStart;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export async function fetchWeeklyCheckInPhotos(): Promise<WeeklyCheckInPhotoEntry[]> {
  const data = await apiFetch<{ entries: Array<Record<string, unknown>> }>(
    "/weekly-check-in.php?list=1"
  );
  return (data.entries ?? [])
    .map(normalizeEntry)
    .filter((entry) => entry.submittedAt && entryHasPhotos(entry))
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart));
}

export function photoForEntry(
  entry: WeeklyCheckInPhotoEntry | null | undefined,
  slot: PhotoSlotKey
): string | null {
  if (!entry) return null;
  return entry.photos[slot] ?? null;
}

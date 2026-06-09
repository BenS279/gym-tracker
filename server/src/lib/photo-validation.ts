const ALLOWED_PREFIXES = [
  "data:image/jpeg;base64,",
  "data:image/png;base64,",
  "data:image/webp;base64,",
] as const;

/** ~500 KB decoded image; base64 expands ~4/3. */
export const MAX_PHOTO_DATA_URL_CHARS = 700_000;

const BASE64_TAIL = /^[A-Za-z0-9+/]+=*$/;

export function validatePhotoDataUrl(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") {
    throw new Error("Photos must be JPEG, PNG, or WebP images.");
  }

  const trimmed = value.trim();
  if (!trimmed) return null;

  const prefix = ALLOWED_PREFIXES.find((p) => trimmed.startsWith(p));
  if (!prefix) {
    throw new Error("Photos must be JPEG, PNG, or WebP images.");
  }

  if (trimmed.length > MAX_PHOTO_DATA_URL_CHARS) {
    throw new Error("Each progress photo must be under 500 KB.");
  }

  const payload = trimmed.slice(prefix.length);
  if (!payload || payload.length % 4 !== 0 || !BASE64_TAIL.test(payload)) {
    throw new Error("Invalid photo data.");
  }

  return trimmed;
}

/** Safe for rendering in <img src> — returns null if not an allowed data URL. */
export function sanitizePhotoSrc(value: string | null | undefined): string | null {
  if (!value || typeof value !== "string") return null;
  try {
    return validatePhotoDataUrl(value);
  } catch {
    return null;
  }
}

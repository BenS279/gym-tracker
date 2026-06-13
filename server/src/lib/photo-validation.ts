const ALLOWED_PREFIXES = [
  { mime: "image/jpeg", prefix: "data:image/jpeg;base64," },
  { mime: "image/png", prefix: "data:image/png;base64," },
  { mime: "image/webp", prefix: "data:image/webp;base64," },
] as const;

/** ~500 KB decoded image; base64 expands ~4/3. */
export const MAX_PHOTO_DATA_URL_CHARS = 700_000;

/** Profile avatars and logos use a smaller cap. */
export const MAX_AVATAR_DATA_URL_CHARS = 120_000;

const BASE64_TAIL = /^[A-Za-z0-9+/]+=*$/;

type AllowedMime = (typeof ALLOWED_PREFIXES)[number]["mime"];

function decodeBase64Prefix(dataUrl: string, prefixLen: number): Buffer {
  const payload = dataUrl.slice(prefixLen);
  return Buffer.from(payload.slice(0, 24), "base64");
}

function magicMatchesMime(bytes: Buffer, mime: AllowedMime): boolean {
  if (bytes.length < 4) return false;
  if (mime === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (mime === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP"
    );
  }
  return false;
}

export function validatePhotoDataUrl(
  value: unknown,
  maxChars: number = MAX_PHOTO_DATA_URL_CHARS
): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") {
    throw new Error("Photos must be JPEG, PNG, or WebP images.");
  }

  const trimmed = value.trim();
  if (!trimmed) return null;

  const match = ALLOWED_PREFIXES.find((p) => trimmed.startsWith(p.prefix));
  if (!match) {
    throw new Error("Photos must be JPEG, PNG, or WebP images.");
  }

  if (trimmed.length > maxChars) {
    throw new Error("Image file is too large.");
  }

  const payload = trimmed.slice(match.prefix.length);
  if (!payload || payload.length % 4 !== 0 || !BASE64_TAIL.test(payload)) {
    throw new Error("Invalid photo data.");
  }

  let bytes: Buffer;
  try {
    bytes = decodeBase64Prefix(trimmed, match.prefix.length);
  } catch {
    throw new Error("Invalid photo data.");
  }

  if (!magicMatchesMime(bytes, match.mime)) {
    throw new Error("Image content does not match its declared type.");
  }

  return trimmed;
}

export function validateAvatarDataUrl(value: unknown): string | null {
  return validatePhotoDataUrl(value, MAX_AVATAR_DATA_URL_CHARS);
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

export function sanitizeAvatarSrc(value: string | null | undefined): string | null {
  if (!value || typeof value !== "string") return null;
  try {
    return validateAvatarDataUrl(value);
  } catch {
    return null;
  }
}

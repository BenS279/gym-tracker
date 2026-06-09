export function normalizeHex(value: unknown): string {
  if (value == null) return "";
  const trimmed = String(value).trim();
  if (trimmed === "") return "";
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toLowerCase()}`;
  return "";
}

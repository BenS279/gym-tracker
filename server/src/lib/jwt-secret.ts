/** Runtime check — empty JWT_SECRET breaks login at token signing (shows as "database error" today). */
export function jwtSecretConfigured(): boolean {
  return Boolean(process.env.JWT_SECRET?.trim());
}

export function assertJwtSecretConfigured(): void {
  if (jwtSecretConfigured()) return;
  throw new Error(
    "JWT_SECRET is not set. Add it in App Platform → Web Service → Environment Variables (Encrypt)."
  );
}

export function jwtMisconfigurationMessage(err: unknown): string | null {
  if (!(err instanceof Error)) return null;
  const m = err.message;
  if (m.includes("Zero-length key") || /jwt|secret|key/i.test(m)) {
    return "Server misconfiguration: JWT_SECRET is missing or invalid. Set it in the Web Service environment variables, then redeploy.";
  }
  return null;
}

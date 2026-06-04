import { sign, verify } from "hono/jwt";
import { assertJwtSecretConfigured } from "./jwt-secret.js";

const DEV_FALLBACK = "gym-tracker-dev-secret-change-in-production";

function resolveJwtSecret(): string {
  const fromEnv = process.env.JWT_SECRET?.trim();
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === "production") {
    assertJwtSecretConfigured();
  }
  return DEV_FALLBACK;
}

const JWT_SECRET = resolveJwtSecret();
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface AuthTokenPayload {
  sub: string;
  username: string;
  displayName: string;
}

export async function createAuthToken(user: {
  id: string;
  username: string;
  displayName: string;
}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return sign(
    {
      sub: user.id,
      username: user.username,
      displayName: user.displayName,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    },
    JWT_SECRET
  );
}

export async function verifyAuthToken(token: string): Promise<AuthTokenPayload> {
  const payload = await verify(token, JWT_SECRET, "HS256");
  if (
    !payload ||
    typeof payload !== "object" ||
    typeof payload.sub !== "string" ||
    typeof payload.username !== "string" ||
    typeof payload.displayName !== "string"
  ) {
    throw new Error("Invalid token payload.");
  }
  return {
    sub: payload.sub,
    username: payload.username,
    displayName: payload.displayName,
  };
}

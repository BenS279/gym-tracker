import { sign, verify } from "hono/jwt";
import { assertJwtSecretConfigured } from "./jwt-secret.js";

function resolveJwtSecret(): string {
  const fromEnv = process.env.JWT_SECRET?.trim();
  if (fromEnv) return fromEnv;

  if (
    process.env.NODE_ENV !== "production" &&
    process.env.ALLOW_INSECURE_JWT === "true"
  ) {
    return "local-dev-only-do-not-use-in-production";
  }

  assertJwtSecretConfigured();
  throw new Error("JWT_SECRET is required.");
}

const JWT_SECRET = resolveJwtSecret();

/** Short-lived access token — refresh via httpOnly cookie or refresh token body. */
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60; // 1 hour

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
      typ: "access",
      iat: now,
      exp: now + ACCESS_TOKEN_TTL_SECONDS,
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

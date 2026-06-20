type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_IP = 30;
const MAX_PER_USERNAME = 8;

function pruneExpired(now: number): void {
  if (buckets.size < 5000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

function hit(key: string, max: number, now = Date.now()): boolean {
  pruneExpired(now);
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  existing.count += 1;
  return existing.count <= max;
}

export function checkSignupRateLimit(
  ip: string | null
): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  if (ip) {
    const ipKey = `signup:ip:${ip}`;
    if (!hit(ipKey, 5, now)) {
      return { allowed: false, retryAfterSec: 900 };
    }
  }
  return { allowed: true };
}

export function checkForgotPasswordRateLimit(
  ip: string | null,
  email: string
): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const emailKey = `forgot:email:${email.toLowerCase()}`;
  if (!hit(emailKey, 3, now)) {
    return { allowed: false, retryAfterSec: 900 };
  }
  if (ip) {
    const ipKey = `forgot:ip:${ip}`;
    if (!hit(ipKey, 10, now)) {
      return { allowed: false, retryAfterSec: 900 };
    }
  }
  return { allowed: true };
}

export function checkLoginRateLimit(
  ip: string | null,
  username: string
): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const userKey = `login:user:${username.toLowerCase()}`;
  if (!hit(userKey, MAX_PER_USERNAME, now)) {
    return { allowed: false, retryAfterSec: 900 };
  }
  if (ip) {
    const ipKey = `login:ip:${ip}`;
    if (!hit(ipKey, MAX_PER_IP, now)) {
      return { allowed: false, retryAfterSec: 900 };
    }
  }
  return { allowed: true };
}

function loginBucketLocked(key: string, max: number, now = Date.now()): number | null {
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now || bucket.count <= max) {
    return null;
  }
  return Math.ceil((bucket.resetAt - now) / 1000);
}

export function getLoginRateLimitStatus(
  username: string
): { locked: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const userKey = `login:user:${username.toLowerCase()}`;
  const retryAfterSec = loginBucketLocked(userKey, MAX_PER_USERNAME, now);
  if (retryAfterSec != null) {
    return { locked: true, retryAfterSec };
  }
  return { locked: false };
}

export function clearLoginRateLimit(
  username: string,
  ips: string[] = []
): { clearedUsername: boolean; clearedIps: number } {
  const userKey = `login:user:${username.toLowerCase()}`;
  const clearedUsername = buckets.delete(userKey);
  let clearedIps = 0;
  for (const ip of ips) {
    const trimmed = ip.trim();
    if (!trimmed) continue;
    if (buckets.delete(`login:ip:${trimmed}`)) {
      clearedIps += 1;
    }
  }
  return { clearedUsername, clearedIps };
}

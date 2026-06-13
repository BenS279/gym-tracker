#!/usr/bin/env node
/**
 * DigitalOcean static sites only support a single root catchall (index.html).
 * Deep client routes like /admin/food therefore receive the member app and show
 * "Unmatched Route". Copy each SPA's index.html under every known route path so
 * the static host serves the correct shell before falling back to root.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const expoApp = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Path segments under /admin/ and /coach/ (no leading slash, no dynamic params). */
const ADMIN_ROUTE_DIRS = ["login", "billing", "legal/privacy", "legal/terms", "users", "food", "exercises", "system"];
const COACH_ROUTE_DIRS = [
  "login",
  "signup",
  "forgot-password",
  "recover-password",
  "clients",
  "check-ins",
  "weekly-check-ins",
  "messaging",
  "app",
  "forms",
  "settings",
  "legal/privacy",
  "legal/terms",
];

function writeFallbacks(baseDir, routeDirs, label) {
  const indexPath = path.join(baseDir, "index.html");
  if (!fs.existsSync(indexPath)) {
    console.error(`spa-fallback: ${label} missing ${indexPath}`);
    process.exit(1);
  }
  const html = fs.readFileSync(indexPath, "utf8");
  let count = 0;
  for (const route of routeDirs) {
    const dir = path.join(baseDir, route);
    fs.mkdirSync(dir, { recursive: true });
    const target = path.join(dir, "index.html");
    if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== html) {
      fs.writeFileSync(target, html);
      count += 1;
    }
  }
  console.log(`spa-fallback: ${label} — ${count} route index.html file(s) at ${baseDir}`);
}

const adminDir = path.join(expoApp, "dist", "admin");
const coachDir = path.join(expoApp, "dist", "coach");

if (fs.existsSync(adminDir)) {
  writeFallbacks(adminDir, ADMIN_ROUTE_DIRS, "admin");
}
if (fs.existsSync(coachDir)) {
  writeFallbacks(coachDir, COACH_ROUTE_DIRS, "coach");
}

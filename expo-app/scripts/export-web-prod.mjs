#!/usr/bin/env node
/**
 * Production export: bundle admin → expo public → expo export → copy admin to dist.
 * Self-contained for DigitalOcean static site (source_dir: /expo-app).
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const expoApp = path.resolve(__dirname, "..");

const apiBase =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? "https://gym.sleeps.dev/api";

execSync("node scripts/copy-admin.mjs", { cwd: expoApp, stdio: "inherit" });

console.log(`Exporting Expo web (EXPO_PUBLIC_API_BASE_URL=${apiBase})...`);
execSync("npx expo export -p web", {
  cwd: expoApp,
  stdio: "inherit",
  env: {
    ...process.env,
    EXPO_PUBLIC_API_BASE_URL: apiBase,
  },
});

execSync("node scripts/copy-admin.mjs --skip-build --dist-only", {
  cwd: expoApp,
  stdio: "inherit",
});

execSync("node scripts/verify-dist-admin.mjs", { cwd: expoApp, stdio: "inherit" });

console.log("Production export ready at expo-app/dist/");

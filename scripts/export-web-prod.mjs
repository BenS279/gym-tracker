#!/usr/bin/env node
/**
 * Bundle admin into expo public, then export member web for production.
 */
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const expoApp = path.join(root, "expo-app");

const apiBase =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? "https://gym.sleeps.dev/api";

execSync("node scripts/copy-admin-to-expo-public.mjs", {
  cwd: root,
  stdio: "inherit",
});

console.log(`Exporting Expo web (EXPO_PUBLIC_API_BASE_URL=${apiBase})...`);
execSync("npx expo export -p web", {
  cwd: expoApp,
  stdio: "inherit",
  env: {
    ...process.env,
    EXPO_PUBLIC_API_BASE_URL: apiBase,
  },
});

// Expo static export generates dist/admin/index.html from app/admin — replace with admin SPA.
execSync("node scripts/copy-admin-to-expo-public.mjs --skip-build --dist-only", {
  cwd: root,
  stdio: "inherit",
});

console.log("Production export ready at expo-app/dist/");

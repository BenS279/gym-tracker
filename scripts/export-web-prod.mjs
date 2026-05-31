#!/usr/bin/env node
/**
 * Bundle admin into expo public, then export member web for production.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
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

// Expo static export may still emit a member route — replace with admin SPA when present.
execSync("node scripts/copy-admin-to-expo-public.mjs --skip-build --dist-only", {
  cwd: root,
  stdio: "inherit",
});

const adminIndex = path.join(expoApp, "dist", "admin", "index.html");
const rootIndex = path.join(expoApp, "dist", "index.html");
const adminHtml = fs.readFileSync(adminIndex, "utf8");
const rootHtml = fs.readFileSync(rootIndex, "utf8");
if (!adminHtml.includes("Gym Tracker Admin")) {
  console.error("dist/admin/index.html is not the admin SPA — export failed");
  process.exit(1);
}
if (adminHtml.includes("__EXPO_ROUTER_HYDRATE__")) {
  console.error("dist/admin/index.html is the Expo member app — admin copy failed");
  process.exit(1);
}
if (adminHtml === rootHtml) {
  console.error(
    "dist/admin/index.html is identical to dist/index.html — admin bundle missing"
  );
  process.exit(1);
}
const adminAssets = path.join(expoApp, "dist", "admin", "assets");
if (!fs.existsSync(adminAssets) || !fs.readdirSync(adminAssets).some((f) => f.endsWith(".js"))) {
  console.error("dist/admin/assets/*.js missing — admin bundle incomplete");
  process.exit(1);
}

console.log("Production export ready at expo-app/dist/");

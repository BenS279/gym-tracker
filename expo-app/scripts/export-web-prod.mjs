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
execSync("node scripts/copy-coach.mjs", { cwd: expoApp, stdio: "inherit" });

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

execSync("node scripts/copy-coach.mjs --skip-build --dist-only", {
  cwd: expoApp,
  stdio: "inherit",
});

const adminIndex = path.join(expoApp, "dist", "admin", "index.html");
const rootIndex = path.join(expoApp, "dist", "index.html");
if (!fs.existsSync(adminIndex)) {
  console.error("dist/admin/index.html missing — admin bundle failed");
  process.exit(1);
}
const adminHtml = fs.readFileSync(adminIndex, "utf8");
const rootHtml = fs.existsSync(rootIndex) ? fs.readFileSync(rootIndex, "utf8") : "";
if (!adminHtml.includes("Gym Tracker Admin")) {
  console.error('dist/admin/index.html is not the admin SPA (missing "Gym Tracker Admin")');
  process.exit(1);
}
if (adminHtml.includes("__EXPO_ROUTER_HYDRATE__")) {
  console.error("dist/admin/index.html is the Expo member app — admin copy failed");
  process.exit(1);
}
if (rootHtml && adminHtml === rootHtml) {
  console.error("dist/admin/index.html is identical to dist/index.html");
  process.exit(1);
}
const adminAssets = path.join(expoApp, "dist", "admin", "assets");
if (!fs.existsSync(adminAssets) || !fs.readdirSync(adminAssets).some((f) => f.endsWith(".js"))) {
  console.error("dist/admin/assets/*.js missing");
  process.exit(1);
}
console.log(
  `Admin bundle OK — admin ${fs.statSync(adminIndex).size}B, member ${rootHtml ? fs.statSync(rootIndex).size : 0}B`
);

const coachIndex = path.join(expoApp, "dist", "coach", "index.html");
if (!fs.existsSync(coachIndex)) {
  console.error("dist/coach/index.html missing — coach bundle failed");
  process.exit(1);
}
const coachHtml = fs.readFileSync(coachIndex, "utf8");
if (!coachHtml.includes("Gym Tracker Coach")) {
  console.error('dist/coach/index.html is not the coach SPA (missing "Gym Tracker Coach")');
  process.exit(1);
}
console.log(`Coach bundle OK — coach ${fs.statSync(coachIndex).size}B`);

execSync("node scripts/spa-fallback-indexes.mjs", { cwd: expoApp, stdio: "inherit" });

console.log("Production export ready at expo-app/dist/");

#!/usr/bin/env node
/**
 * Fail the DO static-site build if dist/admin/ is missing or is the member app.
 * Run from expo-app/ after export:web:prod.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const expoApp = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const adminIndex = path.join(expoApp, "dist", "admin", "index.html");
const rootIndex = path.join(expoApp, "dist", "index.html");

function fail(msg) {
  console.error(`verify-dist-admin: ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(adminIndex)) {
  fail("dist/admin/index.html missing — run npm run export:web:prod, not export:web");
}

const adminHtml = fs.readFileSync(adminIndex, "utf8");
const rootHtml = fs.existsSync(rootIndex) ? fs.readFileSync(rootIndex, "utf8") : "";

if (!adminHtml.includes("Gym Tracker Admin")) {
  fail('dist/admin/index.html is not the admin SPA (missing "Gym Tracker Admin")');
}
if (adminHtml.includes("__EXPO_ROUTER_HYDRATE__")) {
  fail("dist/admin/index.html is the Expo member app — admin copy failed");
}
if (rootHtml && adminHtml === rootHtml) {
  fail("dist/admin/index.html is identical to dist/index.html");
}

const adminAssets = path.join(expoApp, "dist", "admin", "assets");
if (!fs.existsSync(adminAssets) || !fs.readdirSync(adminAssets).some((f) => f.endsWith(".js"))) {
  fail("dist/admin/assets/*.js missing");
}

const adminSize = fs.statSync(adminIndex).size;
const rootSize = rootHtml ? fs.statSync(rootIndex).size : 0;
console.log(
  `verify-dist-admin: OK — admin ${adminSize}B, member ${rootSize}B, title "Gym Tracker Admin"`
);

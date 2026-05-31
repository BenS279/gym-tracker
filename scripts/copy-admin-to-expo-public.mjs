#!/usr/bin/env node
/**
 * Production admin build → expo-app/public/admin/ and/or expo-app/dist/admin/.
 *
 * Usage:
 *   node scripts/copy-admin-to-expo-public.mjs              # build + copy to public/
 *   node scripts/copy-admin-to-expo-public.mjs --dist-only  # build + copy to dist/ only
 *   node scripts/copy-admin-to-expo-public.mjs --skip-build --dist-only
 *
 * export:web:prod copies to public before expo export, then --skip-build --dist-only after
 * export so dist/admin/ is always the admin SPA (safety net if a member route appears).
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const adminWeb = path.join(root, "admin-web");
const adminDist = path.join(adminWeb, "dist");

const skipBuild = process.argv.includes("--skip-build");
const distOnly = process.argv.includes("--dist-only");
const copyPublic = !distOnly;
const copyDist = process.argv.includes("--dist") || distOnly;

if (!copyPublic && !copyDist) {
  console.error("Nothing to copy — use default (public) or --dist-only");
  process.exit(1);
}

if (!skipBuild) {
  console.log("Building admin-web (VITE_ADMIN_API_BASE=/api/admin)...");
  execSync("npm run build:prod", { cwd: adminWeb, stdio: "inherit" });
}

const indexHtml = path.join(adminDist, "index.html");
if (!fs.existsSync(indexHtml)) {
  console.error("admin-web/dist/index.html missing — run build first");
  process.exit(1);
}

function copyTo(relTarget) {
  const target = path.join(root, relTarget);
  console.log(`Copying admin-web/dist → ${relTarget}/...`);
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.cpSync(adminDist, target, { recursive: true });
}

if (copyPublic) {
  copyTo("expo-app/public/admin");
}

if (copyDist) {
  copyTo("expo-app/dist/admin");
}

console.log("Admin copy complete.");

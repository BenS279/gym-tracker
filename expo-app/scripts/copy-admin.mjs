#!/usr/bin/env node
/**
 * Build admin-web and copy into expo-app public/ and/or dist/.
 * Self-contained for DigitalOcean (source_dir: /expo-app).
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const expoApp = path.resolve(__dirname, "..");
const root = path.resolve(expoApp, "..");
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

if (!fs.existsSync(adminWeb)) {
  console.error(`admin-web not found at ${adminWeb} — DO build needs repo root, not expo-app only`);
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

function copyTo(targetDir) {
  console.log(`Copying admin-web/dist → ${path.relative(root, targetDir)}/...`);
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(targetDir), { recursive: true });
  fs.cpSync(adminDist, targetDir, { recursive: true });
}

if (copyPublic) {
  copyTo(path.join(expoApp, "public", "admin"));
}

if (copyDist) {
  copyTo(path.join(expoApp, "dist", "admin"));
}

console.log("Admin copy complete.");

#!/usr/bin/env node
/**
 * Production coach build → expo-app/public/coach/ and/or expo-app/dist/coach/.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const coachWeb = path.join(root, "coach-web");
const coachDist = path.join(coachWeb, "dist");

const skipBuild = process.argv.includes("--skip-build");
const distOnly = process.argv.includes("--dist-only");
const copyPublic = !distOnly;
const copyDist = process.argv.includes("--dist") || distOnly;

if (!copyPublic && !copyDist) {
  console.error("Nothing to copy — use default (public) or --dist-only");
  process.exit(1);
}

if (!skipBuild) {
  console.log("Building coach-web...");
  execSync("npm run build:prod", { cwd: coachWeb, stdio: "inherit" });
}

const indexHtml = path.join(coachDist, "index.html");
if (!fs.existsSync(indexHtml)) {
  console.error("coach-web/dist/index.html missing — run build first");
  process.exit(1);
}

function copyTo(relTarget) {
  const target = path.join(root, relTarget);
  console.log(`Copying coach-web/dist → ${relTarget}/...`);
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.cpSync(coachDist, target, { recursive: true });
}

if (copyPublic) {
  copyTo("expo-app/public/coach");
}

if (copyDist) {
  copyTo("expo-app/dist/coach");
}

console.log("Coach copy complete.");

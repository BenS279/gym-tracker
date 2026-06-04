#!/usr/bin/env node
/**
 * Build coach-web and copy into expo-app public/ and/or dist/.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const expoApp = path.resolve(__dirname, "..");
const root = path.resolve(expoApp, "..");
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

if (!fs.existsSync(coachWeb)) {
  console.error(`coach-web not found at ${coachWeb}`);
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

function copyTo(targetDir) {
  console.log(`Copying coach-web/dist → ${path.relative(root, targetDir)}/...`);
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(targetDir), { recursive: true });
  fs.cpSync(coachDist, targetDir, { recursive: true });
}

if (copyPublic) {
  copyTo(path.join(expoApp, "public", "coach"));
}

if (copyDist) {
  copyTo(path.join(expoApp, "dist", "coach"));
}

console.log("Coach copy complete.");

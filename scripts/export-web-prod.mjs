#!/usr/bin/env node
/** Delegates to expo-app/scripts/export-web-prod.mjs (single source of truth). */
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const expoApp = path.join(root, "expo-app");

execSync("node scripts/export-web-prod.mjs", {
  cwd: expoApp,
  stdio: "inherit",
  env: process.env,
});

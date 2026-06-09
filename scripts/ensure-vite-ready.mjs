#!/usr/bin/env node
/**
 * DigitalOcean build commands sometimes skip `npm ci` in admin-web/coach-web.
 * Install deps before Vite build when vite is missing from node_modules.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export function ensureViteReady(projectRoot, label) {
  const viteBin = path.join(projectRoot, "node_modules", "vite", "bin", "vite.js");

  if (!fs.existsSync(viteBin)) {
    console.log(`[${label}] vite missing — running npm ci…`);
    execSync("npm ci", { cwd: projectRoot, stdio: "inherit" });
  }

  if (!fs.existsSync(viteBin)) {
    console.error(`${label}: vite not found after npm ci — check package-lock.json`);
    process.exit(1);
  }

  return viteBin;
}

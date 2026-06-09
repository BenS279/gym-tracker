#!/usr/bin/env node
/**
 * DigitalOcean build commands sometimes skip `npm ci` in admin-web/coach-web.
 * Install deps before Vite build when vite is missing from node_modules.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** DO sets NODE_ENV=production during build, which omits devDependencies (vite). */
function npmCiWithDevDeps(projectRoot) {
  execSync("npm ci --include=dev", {
    cwd: projectRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: "development",
      npm_config_production: "false",
    },
  });
}

export function ensureViteReady(projectRoot, label) {
  const viteBin = path.join(projectRoot, "node_modules", "vite", "bin", "vite.js");

  if (!fs.existsSync(viteBin)) {
    console.log(`[${label}] vite missing — running npm ci --include=dev…`);
    npmCiWithDevDeps(projectRoot);
  }

  if (!fs.existsSync(viteBin)) {
    console.error(`${label}: vite not found after npm ci — check package-lock.json`);
    process.exit(1);
  }

  return viteBin;
}

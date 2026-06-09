#!/usr/bin/env node
/**
 * npm ci on Linux often omits Rollup's platform binaries (npm/cli#4828).
 * Install the matching @rollup/rollup-linux-x64-* package before Vite build.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export function ensureRollupNative(projectRoot) {
  if (process.platform !== "linux" || process.arch !== "x64") return;

  const rollupPkgPath = path.join(projectRoot, "node_modules", "rollup", "package.json");
  if (!fs.existsSync(rollupPkgPath)) return;

  const { version } = JSON.parse(fs.readFileSync(rollupPkgPath, "utf8"));
  const libc = detectLibc();
  const nativePkg = `@rollup/rollup-linux-x64-${libc}`;
  const nativeDir = path.join(projectRoot, "node_modules", nativePkg);

  if (fs.existsSync(nativeDir)) return;

  console.log(`[ensure-rollup-native] Installing ${nativePkg}@${version}…`);
  execSync(`npm install --no-save ${nativePkg}@${version}`, {
    cwd: projectRoot,
    stdio: "inherit",
  });
}

function detectLibc() {
  try {
    const glibc = process.report?.getReport()?.header?.glibcVersionRuntime;
    if (glibc) return "gnu";
  } catch {
    // ignore
  }
  if (fs.existsSync("/etc/alpine-release")) return "musl";
  return "gnu";
}

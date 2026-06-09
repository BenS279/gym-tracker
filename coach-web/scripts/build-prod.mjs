import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureRollupNative } from "../../scripts/ensure-rollup-native.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const viteBin = path.join(root, "node_modules", "vite", "bin", "vite.js");

if (!fs.existsSync(viteBin)) {
  console.error("coach-web: run npm ci first (vite not found in node_modules)");
  process.exit(1);
}

ensureRollupNative(root);

execSync(`node "${viteBin}" build`, {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    VITE_COACH_API_BASE: "/api/coach",
  },
});

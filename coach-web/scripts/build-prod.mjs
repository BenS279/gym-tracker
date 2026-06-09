import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureRollupNative } from "../../scripts/ensure-rollup-native.mjs";
import { ensureViteReady } from "../../scripts/ensure-vite-ready.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const viteBin = ensureViteReady(root, "coach-web");

ensureRollupNative(root);

execSync(`node "${viteBin}" build`, {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    VITE_COACH_API_BASE: "/api/coach",
  },
});
